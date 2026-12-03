import "server-only";

export const CANONICAL_ORIGIN = "https://npigrid.com";

export interface GuardCheckOptions {
  isProduction?: boolean;
  vercelEnv?: string;
  vercelUrl?: string;
}

export interface GuardResult {
  ok: boolean;
  status: number;
  error?: string;
  retryAfterSeconds?: number;
}

const LOCAL_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const VERCEL_PREVIEW_ORIGIN_RE = /^https:\/\/npigrid(?:-[a-z0-9-]+)?\.vercel\.app$/;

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

  const vercelEnv = options?.vercelEnv ?? process.env.VERCEL_ENV;
  const vercelUrl = options?.vercelUrl ?? process.env.VERCEL_URL;
  if (vercelUrl && origin === `https://${vercelUrl}`) {
    return true;
  }
  if (vercelEnv === "preview" && VERCEL_PREVIEW_ORIGIN_RE.test(origin)) {
    return true;
  }

  return LOCAL_ORIGIN_RE.test(origin);
}

/**
 * Browser-enforced cross-site request guard (Origin / Sec-Fetch-Site / Referer).
 * Note: prevents cross-site browser CSRF/abuses; script-level rate abuse is
 * mitigated by per-IP sliding window + per-IP daily + global daily quotas.
 */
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

// Per-IP sliding window + per-IP daily cap + shared daily ceiling (per server instance)
const WINDOW_MS = 60_000;
const MAX_PER_IP_PER_WINDOW = 30;
const MAX_PER_IP_DAILY = 300;
const MAX_DAILY_GLOBAL = 5_000;
const MAX_TRACKED_IPS = 2_000;

interface IpBucket {
  timestamps: number[];
  day: string;
  dailyCount: number;
}

const ipBuckets = new Map<string, IpBucket>();
let dailyCounter = { day: "", count: 0 };

function getUtcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function secondsUntilUtcMidnight(nowMs: number): number {
  const now = new Date(nowMs);
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  );
  return Math.max(1, Math.ceil((nextMidnight - nowMs) / 1000));
}

export function extractClientIp(headers: Headers): string {
  // Prefer Vercel's trusted edge header before generic proxy headers
  const vercelForwarded = headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const first = vercelForwarded.split(",")[0]?.trim();
    if (first) return first;
  }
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

  // Opportunistic map pruning to bound memory usage
  if (ipBuckets.size > MAX_TRACKED_IPS) {
    const cutoff = nowMs - WINDOW_MS;
    for (const [ip, bucket] of ipBuckets.entries()) {
      const fresh = bucket.timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0 && bucket.day !== day) {
        ipBuckets.delete(ip);
      } else {
        bucket.timestamps = fresh;
      }
    }
  }

  const cutoff = nowMs - WINDOW_MS;
  const bucket = ipBuckets.get(clientIp) ?? {
    timestamps: [],
    day,
    dailyCount: 0,
  };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
  if (bucket.day !== day) {
    bucket.day = day;
    bucket.dailyCount = 0;
  }

  // 1. Per-IP sliding window (30 req/min)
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

  // 2. Per-IP daily cap (300 req/day) checked BEFORE global cap so one IP cannot DoS other users
  if (bucket.dailyCount >= MAX_PER_IP_DAILY) {
    ipBuckets.set(clientIp, bucket);
    return {
      ok: false,
      status: 429,
      error: "Per-IP daily lookup limit reached. Please retry after 00:00 UTC.",
      retryAfterSeconds: secondsUntilUtcMidnight(nowMs),
    };
  }

  // 3. Global daily instance cap (5,000 req/day)
  if (dailyCounter.count >= MAX_DAILY_GLOBAL) {
    return {
      ok: false,
      status: 429,
      error: "Daily lookup quota reached. Please retry after 00:00 UTC.",
      retryAfterSeconds: secondsUntilUtcMidnight(nowMs),
    };
  }

  bucket.timestamps.push(nowMs);
  bucket.dailyCount += 1;
  ipBuckets.set(clientIp, bucket);
  dailyCounter.count += 1;

  return { ok: true, status: 200 };
}

export function _resetRateLimiterForTests(): void {
  ipBuckets.clear();
  dailyCounter = { day: "", count: 0 };
}
