import path from "node:path";
import type { NextConfig } from "next";

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self' https://va.vercel-scripts.com",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "upgrade-insecure-requests",
    ].join("; "),
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), usb=(), payment=(), serial=(), bluetooth=()",
  },
];

const apiHeaders = [
  { key: "Cache-Control", value: "no-store" },
  { key: "X-Robots-Tag", value: "noindex" },
];

const CANONICAL_ORIGIN = "https://npigrid.com";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: path.resolve(".") },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/api/:path*", headers: apiHeaders },
    ];
  },
  async redirects() {
    const toApex = { destination: `${CANONICAL_ORIGIN}/:path*`, permanent: true } as const;
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www\\.npigrid\\.com" }],
        ...toApex,
      },
      ...(process.env.VERCEL_ENV === "production"
        ? [
            {
              source: "/:path*",
              has: [{ type: "host" as const, value: "npigrid(?:-[a-z0-9-]+)?\\.vercel\\.app" }],
              ...toApex,
            },
          ]
        : []),
    ];
  },
};

export default nextConfig;
