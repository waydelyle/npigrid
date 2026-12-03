import type { MetadataRoute } from "next";
import { ROUTE_META, SITE_ORIGIN } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-12-03T00:00:00Z");
  const priorities: Record<string, number> = {
    "/": 1.0,
    "/npi-luhn-validator": 0.9,
    "/taxonomy-codes": 0.9,
    "/edi-835-viewer": 0.9,
    "/edi-837-to-csv": 0.9,
    "/carc-rarc-codes": 0.85,
    "/methodology": 0.7,
    "/about": 0.6,
    "/privacy": 0.6,
    "/terms": 0.5,
    "/contact": 0.5,
  };

  return Object.values(ROUTE_META).map((route) => ({
    url: route.path === "/" ? SITE_ORIGIN : `${SITE_ORIGIN}${route.path}`,
    lastModified,
    changeFrequency: route.path === "/" ? "daily" : "weekly",
    priority: priorities[route.path] ?? 0.6,
  }));
}
