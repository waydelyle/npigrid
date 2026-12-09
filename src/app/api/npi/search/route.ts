import { NextResponse, type NextRequest } from "next/server";
import { npiSearchSchema } from "@/lib/nppes-types";
import {
  checkRateLimit,
  extractClientIp,
  verifyJsonContentType,
  verifyOriginAndFetchSite,
} from "@/lib/server/api-guard";
import {
  NppesUpstreamError,
  queryNppesRegistry,
} from "@/lib/server/nppes-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_POST_BODY_BYTES = 8 * 1024;

function jsonError(
  status: number,
  error: string,
  extraHeaders?: Record<string, string>
): NextResponse {
  return NextResponse.json(
    { error },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
        ...extraHeaders,
      },
    }
  );
}

async function handleValidatedSearch(
  rawParams: Record<string, unknown>
): Promise<NextResponse> {
  const parsed = npiSearchSchema.safeParse(rawParams);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message || "Invalid NPI search parameters.";
    return jsonError(400, firstIssue);
  }

  try {
    const data = await queryNppesRegistry(parsed.data);
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (err) {
    if (err instanceof NppesUpstreamError) {
      return jsonError(err.statusCode, err.message);
    }
    return jsonError(500, "Unexpected error querying CMS NPPES Registry.");
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const originCheck = verifyOriginAndFetchSite(request.headers);
  if (!originCheck.ok) {
    return jsonError(originCheck.status, originCheck.error || "Forbidden.");
  }

  const contentTypeCheck = verifyJsonContentType(request.headers);
  if (!contentTypeCheck.ok) {
    return jsonError(
      contentTypeCheck.status,
      contentTypeCheck.error || "Unsupported Media Type."
    );
  }

  const rateLimit = checkRateLimit(extractClientIp(request.headers));
  if (!rateLimit.ok) {
    return jsonError(
      rateLimit.status,
      rateLimit.error || "Rate limit exceeded.",
      rateLimit.retryAfterSeconds
        ? { "Retry-After": String(rateLimit.retryAfterSeconds) }
        : undefined
    );
  }

  const contentLength = Number(request.headers.get("content-length") || "0");
  if (contentLength > MAX_POST_BODY_BYTES) {
    return jsonError(413, "Request payload too large.");
  }

  let bodyText: string;
  try {
    bodyText = await request.text();
  } catch {
    return jsonError(400, "Unable to read request body.");
  }

  if (Buffer.byteLength(bodyText, "utf8") > MAX_POST_BODY_BYTES) {
    return jsonError(413, "Request payload too large.");
  }

  let bodyJson: unknown;
  try {
    bodyJson = JSON.parse(bodyText);
  } catch {
    return jsonError(400, "Request body must be valid JSON.");
  }

  if (!bodyJson || typeof bodyJson !== "object" || Array.isArray(bodyJson)) {
    return jsonError(400, "Request body must be a JSON object.");
  }

  return handleValidatedSearch(bodyJson as Record<string, unknown>);
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const originCheck = verifyOriginAndFetchSite(request.headers);
  if (!originCheck.ok) {
    return jsonError(originCheck.status, originCheck.error || "Forbidden.");
  }

  const rateLimit = checkRateLimit(extractClientIp(request.headers));
  if (!rateLimit.ok) {
    return jsonError(
      rateLimit.status,
      rateLimit.error || "Rate limit exceeded.",
      rateLimit.retryAfterSeconds
        ? { "Retry-After": String(rateLimit.retryAfterSeconds) }
        : undefined
    );
  }

  const sp = request.nextUrl.searchParams;
  const getNonEmpty = (key: string): string | undefined => {
    const val = sp.get(key);
    return val === null || val.trim() === "" ? undefined : val;
  };
  const rawParams: Record<string, unknown> = {
    number: getNonEmpty("number"),
    enumeration_type: getNonEmpty("enumeration_type"),
    first_name: getNonEmpty("first_name"),
    last_name: getNonEmpty("last_name"),
    organization_name: getNonEmpty("organization_name"),
    taxonomy_description: getNonEmpty("taxonomy_description"),
    city: getNonEmpty("city"),
    state: getNonEmpty("state"),
    postal_code: getNonEmpty("postal_code"),
    limit: getNonEmpty("limit"),
    skip: getNonEmpty("skip"),
  };

  return handleValidatedSearch(rawParams);
}
