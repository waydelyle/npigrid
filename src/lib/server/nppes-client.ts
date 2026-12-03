import "server-only";

import type {
  NpiSearchQuery,
  NpiSearchResponse,
  NppesAddress,
  NppesEndpoint,
  NppesIdentifier,
  NppesOtherName,
  NppesProviderRecord,
  NppesTaxonomy,
} from "@/lib/nppes-types";

// Hardcoded federal CMS NPPES v2.1 endpoint — never constructed from user input (SSRF-safe)
const NPPES_BASE_URL = "https://npiregistry.cms.hhs.gov/api/";
const NPPES_EXPECTED_ORIGIN = "https://npiregistry.cms.hhs.gov";
const NPPES_TIMEOUT_MS = 12_000; // Strictly <= 20s
const NPPES_MAX_RETRIES = 0; // Zero retries to avoid upstream amplification
const MAX_UPSTREAM_BYTES = 2 * 1024 * 1024; // 2 MB strict byte ceiling

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const CACHE_MAX_ENTRIES = 500;

interface CacheEntry {
  expiresAt: number;
  data: Omit<NpiSearchResponse, "cached">;
}

const responseCache = new Map<string, CacheEntry>();

interface RawNppesAddress {
  address_purpose?: string;
  address_1?: string;
  address_2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country_code?: string;
  telephone_number?: string;
  fax_number?: string;
}

interface RawNppesTaxonomy {
  code?: string;
  desc?: string;
  primary?: boolean;
  license?: string | null;
  state?: string | null;
  taxonomy_group?: string;
}

interface RawNppesIdentifier {
  code?: string;
  desc?: string;
  identifier?: string;
  issuer?: string;
  state?: string;
}

interface RawNppesEndpoint {
  endpointType?: string;
  endpointTypeDescription?: string;
  endpoint?: string;
  affiliationName?: string;
}

interface RawNppesOtherName {
  type?: string;
  code?: string;
  organization_name?: string;
}

interface RawNppesRecord {
  number?: string;
  enumeration_type?: string;
  basic?: {
    first_name?: string;
    middle_name?: string;
    last_name?: string;
    credential?: string;
    organization_name?: string;
    status?: string;
    enumeration_date?: string;
    last_updated?: string;
    certification_date?: string;
    sole_proprietor?: string;
    organizational_subpart?: string;
    authorized_official_first_name?: string;
    authorized_official_middle_name?: string;
    authorized_official_last_name?: string;
    authorized_official_title_or_position?: string;
    authorized_official_telephone_number?: string;
  };
  addresses?: RawNppesAddress[];
  practiceLocations?: RawNppesAddress[];
  taxonomies?: RawNppesTaxonomy[];
  identifiers?: RawNppesIdentifier[];
  other_names?: RawNppesOtherName[];
  endpoints?: RawNppesEndpoint[];
}

interface RawNppesPayload {
  result_count?: number;
  results?: RawNppesRecord[];
  Errors?: Array<{ description?: string; field?: string; number?: string }>;
}

function normalizePostalCode(raw: string | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 9) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }
  return raw.trim();
}

function normalizePhone(raw: string | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return raw.trim();
}

function normalizeAddress(addr: RawNppesAddress): NppesAddress {
  return {
    purpose: (addr.address_purpose || "").toUpperCase(),
    address1: (addr.address_1 || "").trim(),
    address2: (addr.address_2 || "").trim(),
    city: (addr.city || "").trim(),
    state: (addr.state || "").trim(),
    postalCode: normalizePostalCode(addr.postal_code),
    countryCode: (addr.country_code || "US").trim(),
    telephone: normalizePhone(addr.telephone_number),
    fax: normalizePhone(addr.fax_number),
  };
}

function normalizeRecord(raw: RawNppesRecord): NppesProviderRecord {
  const basic = raw.basic ?? {};
  const enumerationType: "NPI-1" | "NPI-2" =
    raw.enumeration_type === "NPI-2" ? "NPI-2" : "NPI-1";

  const displayName =
    enumerationType === "NPI-2"
      ? (basic.organization_name || "Unnamed Organization").trim()
      : [basic.first_name, basic.middle_name, basic.last_name]
          .filter(Boolean)
          .join(" ")
          .trim() || "Unnamed Provider";

  const addresses = (raw.addresses ?? []).map(normalizeAddress);
  const locationAddress =
    addresses.find((a) => a.purpose === "LOCATION") ?? addresses[0] ?? null;
  const mailingAddress =
    addresses.find((a) => a.purpose === "MAILING") ?? null;

  const practiceLocations = (raw.practiceLocations ?? []).map(normalizeAddress);

  const taxonomies: NppesTaxonomy[] = (raw.taxonomies ?? [])
    .map((t) => ({
      code: (t.code || "").trim(),
      desc: (t.desc || "").trim(),
      primary: Boolean(t.primary),
      license: (t.license || "").trim(),
      state: (t.state || "").trim(),
      taxonomyGroup: (t.taxonomy_group || "").trim(),
    }))
    .sort((a, b) => Number(b.primary) - Number(a.primary));

  const identifiers: NppesIdentifier[] = (raw.identifiers ?? []).map((id) => ({
    code: (id.code || "").trim(),
    desc: (id.desc || "").trim(),
    identifier: (id.identifier || "").trim(),
    issuer: (id.issuer || "").trim(),
    state: (id.state || "").trim(),
  }));

  const otherNames: NppesOtherName[] = (raw.other_names ?? [])
    .filter((o) => Boolean(o.organization_name))
    .map((o) => ({
      type: (o.type || "").trim(),
      code: (o.code || "").trim(),
      organizationName: (o.organization_name || "").trim(),
    }));

  const endpoints: NppesEndpoint[] = (raw.endpoints ?? [])
    .filter((e) => Boolean(e.endpoint))
    .map((e) => ({
      endpointType: (e.endpointType || "").trim(),
      endpointTypeDescription: (e.endpointTypeDescription || "").trim(),
      endpoint: (e.endpoint || "").trim(),
      affiliationName: (e.affiliationName || "").trim(),
    }));

  const authOfficialName = [
    basic.authorized_official_first_name,
    basic.authorized_official_middle_name,
    basic.authorized_official_last_name,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  const authorizedOfficial = authOfficialName
    ? {
        name: authOfficialName,
        title: (basic.authorized_official_title_or_position || "").trim(),
        telephone: normalizePhone(basic.authorized_official_telephone_number),
      }
    : null;

  return {
    number: String(raw.number || ""),
    enumerationType,
    displayName,
    credential: (basic.credential || "").trim(),
    status: basic.status === "A" ? "Active" : basic.status || "Unknown",
    enumerationDate: (basic.enumeration_date || "").trim(),
    lastUpdated: (basic.last_updated || "").trim(),
    certificationDate: (basic.certification_date || "").trim(),
    soleProprietor: (basic.sole_proprietor || "").trim(),
    organizationalSubpart: (basic.organizational_subpart || "").trim(),
    authorizedOfficial,
    locationAddress,
    mailingAddress,
    practiceLocations,
    taxonomies,
    identifiers,
    otherNames,
    endpoints,
  };
}

export function buildSafeNppesUrl(query: NpiSearchQuery): URL {
  const url = new URL(NPPES_BASE_URL);
  url.searchParams.set("version", "2.1");
  url.searchParams.set("limit", String(query.limit));
  if (query.skip > 0) url.searchParams.set("skip", String(query.skip));

  if (query.number) url.searchParams.set("number", query.number);
  if (query.enumeration_type)
    url.searchParams.set("enumeration_type", query.enumeration_type);
  if (query.first_name) url.searchParams.set("first_name", query.first_name);
  if (query.last_name) url.searchParams.set("last_name", query.last_name);
  if (query.organization_name)
    url.searchParams.set("organization_name", query.organization_name);
  if (query.taxonomy_description)
    url.searchParams.set("taxonomy_description", query.taxonomy_description);
  if (query.city) url.searchParams.set("city", query.city);
  if (query.state) url.searchParams.set("state", query.state);
  if (query.postal_code) url.searchParams.set("postal_code", query.postal_code);

  if (url.origin !== NPPES_EXPECTED_ORIGIN || url.pathname !== "/api/") {
    throw new Error("Blocked unexpected upstream URL target.");
  }

  return url;
}

function getCachedResponse(
  cacheKey: string
): Omit<NpiSearchResponse, "cached"> | null {
  const hit = responseCache.get(cacheKey);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    responseCache.delete(cacheKey);
    return null;
  }
  return hit.data;
}

function setCachedResponse(
  cacheKey: string,
  data: Omit<NpiSearchResponse, "cached">
): void {
  if (responseCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    data,
  });
}

export class NppesUpstreamError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "NppesUpstreamError";
  }
}

/**
 * Streams a fetch Response body enforcing a strict UTF-8 byte cap,
 * protecting against chunked upstream responses without Content-Length.
 */
export async function readResponseTextWithByteLimit(
  response: Response,
  maxBytes: number
): Promise<string> {
  const contentLength = Number(response.headers.get("content-length") || "0");
  if (contentLength > maxBytes) {
    throw new NppesUpstreamError(
      "CMS NPPES response exceeded safety size limit.",
      502
    );
  }

  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) {
      throw new NppesUpstreamError(
        "CMS NPPES response exceeded safety size limit.",
        502
      );
    }
    return text;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new NppesUpstreamError(
          "CMS NPPES response exceeded safety size limit.",
          502
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8").decode(combined);
}

export async function queryNppesRegistry(
  query: NpiSearchQuery
): Promise<NpiSearchResponse> {
  const url = buildSafeNppesUrl(query);
  const cacheKey = url.searchParams.toString();

  const cached = getCachedResponse(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const attemptsAllowed = 1 + NPPES_MAX_RETRIES;
  if (attemptsAllowed !== 1) {
    throw new Error("Upstream retries are disabled.");
  }

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "NPIGrid-Registry-Lookup/1.0 (https://npigrid.com)",
      },
      redirect: "error",
      signal: AbortSignal.timeout(NPPES_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new NppesUpstreamError(
        "Federal CMS NPPES Registry timed out. Please retry shortly.",
        504
      );
    }
    throw new NppesUpstreamError(
      "Unable to reach federal CMS NPPES Registry API.",
      502
    );
  }

  if (!response.ok) {
    throw new NppesUpstreamError(
      `CMS NPPES Registry returned status ${response.status}.`,
      502
    );
  }

  const text = await readResponseTextWithByteLimit(response, MAX_UPSTREAM_BYTES);

  let payload: RawNppesPayload;
  try {
    payload = JSON.parse(text) as RawNppesPayload;
  } catch {
    throw new NppesUpstreamError(
      "CMS NPPES returned malformed JSON.",
      502
    );
  }

  if (Array.isArray(payload.Errors) && payload.Errors.length > 0) {
    const firstMsg =
      payload.Errors[0]?.description || "CMS NPPES rejected search criteria.";
    throw new NppesUpstreamError(firstMsg, 400);
  }

  const results = (payload.results ?? []).map(normalizeRecord);
  const normalized: Omit<NpiSearchResponse, "cached"> = {
    source: "CMS NPPES Registry API v2.1",
    fetchedAt: new Date().toISOString(),
    resultCount:
      typeof payload.result_count === "number"
        ? payload.result_count
        : results.length,
    results,
  };

  setCachedResponse(cacheKey, normalized);
  return { ...normalized, cached: false };
}
