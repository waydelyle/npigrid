import "server-only";

export const CANONICAL_ORIGIN = "https://npigrid.com";

export interface GuardCheckOptions {
  isProduction?: boolean;
  vercelUrl?: string;
}

export interface GuardResult {
  ok: boolean;
  status: number;
  error?: string;
  retryAfterSeconds?: number;
}

const LOCAL_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function isProductionEnvironment(): boolean {
  return (
    process.env.VERCEL_ENV === "production" ||
    process.env.NPIGRID_STRICT_ORIGIN === "true"
  );
}

export function isAllowedOrigin(
  origin: string,
  options?: GuardCheckOptions
): boolean {
  const isProd = options?.isProduction ?? isProductionEnvironment();
  if (origin === CANONICAL_ORIGIN) return true;

  if (isProd) {
    // Strictly block localhost, preview hosts, and all third-party origins in production
    return false;
  }

  const vercelUrl = options?.vercelUrl ?? process.env.VERCEL_URL;
  if (vercelUrl && origin === `https://${vercelUrl}`) {
    return true;
  }

  return LOCAL_ORIGIN_RE.test(origin);
}

export function verifyOriginAndFetchSite(
  headers: Headers,
  options?: GuardCheckOptions
): GuardResult {
  const secFetchSite = headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin") {
    return {
      ok: false,
      status: 403,
      error: "Cross-site requests are not permitted.",
    };
  }

  const origin = headers.get("origin")?.trim();
  if (origin) {
    if (!isAllowedOrigin(origin, options)) {
      return {
        ok: false,
        status: 403,
        error: "Origin not permitted.",
      };
    }
    return { ok: true, status: 200 };
  }

  // If Origin is omitted (e.g., same-origin GET), require Sec-Fetch-Site: same-origin
  // or a matching same-origin Referer header.
  if (secFetchSite === "same-origin") {
    return { ok: true, status: 200 };
  }

  const referer = headers.get("referer")?.trim();
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (isAllowedOrigin(refOrigin, options)) {
        return { ok: true, status: 200 };
      }
    } catch {
      // Fall through to 403
    }
  }

  return {
    ok: false,
    status: 403,
    error: "Missing or disallowed request origin.",
  };
}

export function verifyJsonContentType(headers: Headers): GuardResult {
  const contentType = headers.get("content-type")?.trim();
  if (!contentType) {
    return {
      ok: false,
      status: 415,
      error: "Content-Type must be application/json.",
    };
  }

  const mediaType = contentType.split(";")[0]?.trim().toLowerCase();
  if (mediaType !== "application/json") {
    return {
      ok: false,
      status: 415,
      error: "Unsupported Media Type. Expected application/json.",
    };
  }

  return { ok: true, status: 200 };
}

// Per-IP sliding window + daily global cap (in-memory per serverless instance)
const WINDOW_MS = 60_000;
const MAX_PER_IP_PER_WINDOW = 30;
const MAX_DAILY_GLOBAL = 5_000;
const MAX_TRACKED_IPS = 2_000;

interface IpBucket {
  timestamps: number[];
}

const ipBuckets = new Map<string, IpBucket>();
let dailyCounter = { day: "", count: 0 };

function getUtcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function extractClientIp(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "unknown";
}

export function checkRateLimit(
  clientIp: string,
  nowMs = Date.now()
): GuardResult {
  const day = getUtcDayKey(nowMs);
  if (dailyCounter.day !== day) {
    dailyCounter = { day, count: 0 };
  }

  if (dailyCounter.count >= MAX_DAILY_GLOBAL) {
    return {
      ok: false,
      status: 429,
      error: "Daily lookup quota reached. Please retry tomorrow.",
      retryAfterSeconds: 3600,
    };
  }

  // Opportunistic map size cap to prevent unbounded memory growth
  if (ipBuckets.size > MAX_TRACKED_IPS) {
    const cutoff = nowMs - WINDOW_MS;
    for (const [ip, bucket] of ipBuckets.entries()) {
      const fresh = bucket.timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        ipBuckets.delete(ip);
      } else {
        bucket.timestamps = fresh;
      }
    }
  }

  const cutoff = nowMs - WINDOW_MS;
  const bucket = ipBuckets.get(clientIp) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= MAX_PER_IP_PER_WINDOW) {
    const oldest = bucket.timestamps[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + WINDOW_MS - nowMs) / 1000)
    );
    ipBuckets.set(clientIp, bucket);
    return {
      ok: false,
      status: 429,
      error: "Too many NPI lookup requests. Please wait a moment and try again.",
      retryAfterSeconds,
    };
  }

  bucket.timestamps.push(nowMs);
  ipBuckets.set(clientIp, bucket);
  dailyCounter.count += 1;

  return { ok: true, status: 200 };
}

export function _resetRateLimiterForTests(): void {
  ipBuckets.clear();
  dailyCounter = { day: "", count: 0 };
}
