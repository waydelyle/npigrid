import { buildGraphJsonLd, type ROUTE_META } from "@/lib/seo";

interface JsonLdProps {
  routeKey: keyof typeof ROUTE_META;
}

export function JsonLd({ routeKey }: JsonLdProps) {
  const data = buildGraphJsonLd(routeKey);
  const serialized = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serialized }}
    />
  );
}
