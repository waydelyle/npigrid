import { beforeEach, describe, expect, it } from "vitest";
import { npiSearchSchema } from "@/lib/nppes-types";
import { buildGraphJsonLd, ROUTE_META } from "@/lib/seo";
import {
  _resetRateLimiterForTests,
  checkRateLimit,
  verifyJsonContentType,
  verifyOriginAndFetchSite,
} from "@/lib/server/api-guard";
import { buildSafeNppesUrl } from "@/lib/server/nppes-client";

describe("API Security Guards (403 / 415 / 429 / SSRF)", () => {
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

  it("enforces per-IP sliding window rate limiting (429)", () => {
    const now = 1_700_000_000_000;
    for (let i = 0; i < 30; i++) {
      expect(checkRateLimit("203.0.113.10", now + i * 10).ok).toBe(true);
    }
    const blocked = checkRateLimit("203.0.113.10", now + 500);
    expect(blocked.ok).toBe(false);
    expect(blocked.status).toBe(429);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Different IP remains allowed
    expect(checkRateLimit("203.0.113.11", now + 500).ok).toBe(true);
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
