import { beforeEach, describe, expect, it } from "vitest";
import { npiSearchSchema } from "@/lib/nppes-types";
import { buildGraphJsonLd, ROUTE_META } from "@/lib/seo";
import {
  _resetRateLimiterForTests,
  checkRateLimit,
  extractClientIp,
  verifyJsonContentType,
  verifyOriginAndFetchSite,
} from "@/lib/server/api-guard";
import {
  buildSafeNppesUrl,
  NppesUpstreamError,
  readResponseTextWithByteLimit,
} from "@/lib/server/nppes-client";

describe("API Security Guards (403 / 415 / 429 / SSRF / Streaming Cap)", () => {
  beforeEach(() => {
    _resetRateLimiterForTests();
  });

  it("blocks localhost, foreign origins, cross-site Sec-Fetch-Site, and missing origin in production (403)", () => {
    const prod = { isProduction: true };

    expect(
      verifyOriginAndFetchSite(
        new Headers({ origin: "http://localhost:3000" }),
        prod
      ).status
    ).toBe(403);

    expect(
      verifyOriginAndFetchSite(
        new Headers({ origin: "https://evil.example" }),
        prod
      ).status
    ).toBe(403);

    expect(
      verifyOriginAndFetchSite(
        new Headers({
          origin: "https://npigrid.com",
          "sec-fetch-site": "cross-site",
        }),
        prod
      ).status
    ).toBe(403);

    expect(verifyOriginAndFetchSite(new Headers(), prod).status).toBe(403);

    expect(
      verifyOriginAndFetchSite(
        new Headers({
          origin: "https://npigrid.com",
          "sec-fetch-site": "same-origin",
        }),
        prod
      ).ok
    ).toBe(true);
  });

  it("enforces exact application/json Content-Type (415)", () => {
    expect(verifyJsonContentType(new Headers()).status).toBe(415);
    expect(
      verifyJsonContentType(new Headers({ "content-type": "text/plain" })).status
    ).toBe(415);
    expect(
      verifyJsonContentType(
        new Headers({ "content-type": "application/x-www-form-urlencoded" })
      ).status
    ).toBe(415);
    expect(
      verifyJsonContentType(
        new Headers({ "content-type": "application/json; charset=utf-8" })
      ).ok
    ).toBe(true);
  });

  it("enforces per-IP sliding window AND per-IP daily cap so one IP cannot exhaust quota for other users (P1-1)", () => {
    const dayStart = Date.UTC(2026, 11, 3, 12, 0, 0);
    // Burst 30 reqs in 1 window -> 31st blocked by sliding window
    for (let i = 0; i < 30; i++) {
      expect(checkRateLimit("203.0.113.10", dayStart + i * 10).ok).toBe(true);
    }
    expect(checkRateLimit("203.0.113.10", dayStart + 500).status).toBe(429);

    // Spread 300 total requests across 10 separate minutes from the same IP -> hits per-IP daily cap (300)
    for (let windowIdx = 1; windowIdx < 10; windowIdx++) {
      const base = dayStart + windowIdx * 65_000;
      for (let j = 0; j < 30; j++) {
        expect(checkRateLimit("203.0.113.10", base + j * 10).ok).toBe(true);
      }
    }
    const perIpDailyBlocked = checkRateLimit(
      "203.0.113.10",
      dayStart + 11 * 65_000
    );
    expect(perIpDailyBlocked.ok).toBe(false);
    expect(perIpDailyBlocked.status).toBe(429);
    expect(perIpDailyBlocked.retryAfterSeconds).toBeGreaterThan(3600); // until UTC midnight

    // Second IP is completely unaffected!
    expect(
      checkRateLimit("203.0.113.99", dayStart + 11 * 65_000).ok
    ).toBe(true);
  });

  it("prefers x-vercel-forwarded-for over generic x-forwarded-for", () => {
    const h = new Headers({
      "x-vercel-forwarded-for": "198.51.100.7",
      "x-forwarded-for": "1.2.3.4",
    });
    expect(extractClientIp(h)).toBe("198.51.100.7");
  });

  it("aborts chunked upstream responses exceeding byte limit even without Content-Length (P2-7)", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(600));
        controller.enqueue(new Uint8Array(600));
        controller.close();
      },
    });
    const fakeResponse = new Response(stream);
    await expect(readResponseTextWithByteLimit(fakeResponse, 1024)).rejects.toThrow(
      NppesUpstreamError
    );
  });

  it("validates NPPES search parameters and locks upstream URL origin (SSRF-safe)", () => {
    expect(npiSearchSchema.safeParse({}).success).toBe(false);
    expect(npiSearchSchema.safeParse({ state: "MN" }).success).toBe(false);
    expect(npiSearchSchema.safeParse({ number: "12345" }).success).toBe(false);

    const parsed = npiSearchSchema.parse({
      organization_name: "MAYO CLINIC",
      state: "mn",
      limit: 5,
    });
    const url = buildSafeNppesUrl(parsed);
    expect(url.origin).toBe("https://npiregistry.cms.hhs.gov");
    expect(url.pathname).toBe("/api/");
    expect(url.searchParams.get("version")).toBe("2.1");
    expect(url.searchParams.get("state")).toBe("MN");

    // Empty-string limit/skip query parameters fall back to defaults instead of coercing to 0
    const withEmptyLimit = npiSearchSchema.parse({
      number: "1881018208",
      limit: "",
      skip: " ",
    });
    expect(withEmptyLimit.limit).toBe(15);
    expect(withEmptyLimit.skip).toBe(0);

    // Explicit out-of-range limit still fails validation
    expect(
      npiSearchSchema.safeParse({ number: "1881018208", limit: "0" }).success
    ).toBe(false);
  });
});

describe("Day-1 Technical SEO Metadata & JSON-LD @graph", () => {
  it("keeps every route title within 45–62 chars and description within 130–158 chars", () => {
    for (const [key, meta] of Object.entries(ROUTE_META)) {
      expect(
        meta.title.length,
        `${key} title length (${meta.title.length}): "${meta.title}"`
      ).toBeGreaterThanOrEqual(45);
      expect(
        meta.title.length,
        `${key} title length (${meta.title.length}): "${meta.title}"`
      ).toBeLessThanOrEqual(62);

      expect(
        meta.description.length,
        `${key} desc length (${meta.description.length}): "${meta.description}"`
      ).toBeGreaterThanOrEqual(130);
      expect(
        meta.description.length,
        `${key} desc length (${meta.description.length}): "${meta.description}"`
      ).toBeLessThanOrEqual(158);
    }
  });

  it("generates connected @graph JSON-LD with Organization, WebSite, WebApplication, and BreadcrumbList", () => {
    const graph = buildGraphJsonLd("edi835Viewer")["@graph"];
    const types = graph.map((node) => node["@type"]);
    expect(types).toEqual([
      "Organization",
      "WebSite",
      "WebApplication",
      "BreadcrumbList",
    ]);
  });
});
