import type { Metadata } from "next";

export const SITE_NAME = "NPIGrid";
export const SITE_ORIGIN = "https://npigrid.com";
export const CONTACT_EMAIL = "hello@npigrid.com";
export const INDEXNOW_KEY = "d6d485d6745f5758552137cb3da5ba16";

export interface RouteMetaConfig {
  path: string;
  title: string;
  description: string;
  breadcrumbName: string;
}

export const ROUTE_META: Record<string, RouteMetaConfig> = {
  home: {
    path: "/",
    title: "NPI Registry Lookup & Bulk NPI Validator | NPIGrid",
    description:
      "Live federal CMS NPPES NPI Registry lookup, Luhn 80840 bulk validator, NUCC taxonomy finder, and 100% private in-browser EDI 835 and 837 viewers.",
    breadcrumbName: "NPI Registry Lookup",
  },
  npiLuhnValidator: {
    path: "/npi-luhn-validator",
    title: "Bulk NPI Validator & Luhn 80840 Check | NPIGrid",
    description:
      "Validate up to 250 NPI numbers instantly in your browser using the official CMS 80840 Luhn check-digit formula, flag duplicates, and export CSV.",
    breadcrumbName: "Bulk NPI Validator",
  },
  taxonomyCodes: {
    path: "/taxonomy-codes",
    title: "NUCC Healthcare Taxonomy Code Lookup | NPIGrid",
    description:
      "Search NUCC healthcare provider taxonomy codes by specialty, Medicare crosswalk code, and Type 1 or Type 2 NPI eligibility for clean medical billing.",
    breadcrumbName: "Taxonomy Codes",
  },
  edi835Viewer: {
    path: "/edi-835-viewer",
    title: "Private Browser EDI 835 ERA Viewer & CSV | NPIGrid",
    description:
      "Inspect X12 835 Electronic Remittance Advice files 100% locally in your browser with CARC/RARC denial explanations and clean CSV export. Zero PHI uploaded.",
    breadcrumbName: "EDI 835 Viewer",
  },
  edi837ToCsv: {
    path: "/edi-837-to-csv",
    title: "Private Browser EDI 837 to CSV Converter | NPIGrid",
    description:
      "Parse X12 837P and 837I healthcare claim files 100% locally in your browser. Inspect NPIs, CPT lines, ICD-10 pointers, and export clean CSV. Zero upload.",
    breadcrumbName: "EDI 837 to CSV",
  },
  carcRarcCodes: {
    path: "/carc-rarc-codes",
    title: "X12 CARC & RARC Denial Code Directory | NPIGrid",
    description:
      "Look up X12 Claim Adjustment Reason Codes (CARC) and Remittance Advice Remark Codes (RARC) with plain-English meanings and billing action playbooks.",
    breadcrumbName: "CARC & RARC Codes",
  },
  about: {
    path: "/about",
    title: "About NPIGrid — Clearinghouse Lookup & EDI Desk",
    description:
      "Learn how NPIGrid supports medical billing, credentialing, and revenue cycle teams with live CMS NPPES lookups and zero-upload browser EDI parsers.",
    breadcrumbName: "About",
  },
  privacy: {
    path: "/privacy",
    title: "Privacy & HIPAA-Safe Local Processing | NPIGrid",
    description:
      "NPIGrid parses EDI 835 and 837 files 100% locally inside your browser so zero PHI leaves your device, while NPI lookups use public CMS NPPES data.",
    breadcrumbName: "Privacy Policy",
  },
  terms: {
    path: "/terms",
    title: "Terms of Use & Billing Reference Policy | NPIGrid",
    description:
      "Review NPIGrid terms of use, informational billing-reference disclaimers, public CMS NPPES registry attribution, and zero-PHI client-side processing.",
    breadcrumbName: "Terms of Use",
  },
  contact: {
    path: "/contact",
    title: "Contact NPIGrid Support & Data Requests | NPIGrid",
    description:
      "Reach the NPIGrid team at hello@npigrid.com for technical questions, reference code updates, or guidance on updating official CMS NPPES NPI records.",
    breadcrumbName: "Contact",
  },
  methodology: {
    path: "/methodology",
    title: "Methodology — NPPES, Luhn 80840 & X12 | NPIGrid",
    description:
      "Technical documentation of NPIGrid's CMS NPPES v2.1 API proxy, ISO 7812 Luhn 80840 verification, NUCC taxonomy crosswalk, and local X12 EDI parsers.",
    breadcrumbName: "Methodology",
  },
};

export function buildRouteMetadata(key: keyof typeof ROUTE_META): Metadata {
  const cfg = ROUTE_META[key];
  const canonicalUrl = cfg.path === "/" ? SITE_ORIGIN : `${SITE_ORIGIN}${cfg.path}`;
  return {
    title: cfg.title,
    description: cfg.description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      url: canonicalUrl,
      siteName: SITE_NAME,
      title: cfg.title,
      description: cfg.description,
      images: [
        {
          url: `${SITE_ORIGIN}/opengraph-image`,
          width: 1200,
          height: 630,
          alt: "NPIGrid — Federal CMS NPPES NPI Lookup & Private Browser EDI Desk",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: cfg.title,
      description: cfg.description,
      images: [`${SITE_ORIGIN}/opengraph-image`],
    },
  };
}

export function buildGraphJsonLd(routeKey: keyof typeof ROUTE_META) {
  const cfg = ROUTE_META[routeKey];
  const pageUrl = cfg.path === "/" ? SITE_ORIGIN : `${SITE_ORIGIN}${cfg.path}`;

  const breadcrumbItems =
    cfg.path === "/"
      ? [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: SITE_ORIGIN,
          },
        ]
      : [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: SITE_ORIGIN,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: cfg.breadcrumbName,
            item: pageUrl,
          },
        ];

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_ORIGIN}/#organization`,
        name: SITE_NAME,
        url: SITE_ORIGIN,
        email: CONTACT_EMAIL,
        logo: {
          "@type": "ImageObject",
          url: `${SITE_ORIGIN}/icon`,
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_ORIGIN}/#website`,
        url: SITE_ORIGIN,
        name: SITE_NAME,
        publisher: { "@id": `${SITE_ORIGIN}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${SITE_ORIGIN}/?npi={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "WebApplication",
        "@id": `${pageUrl}#webapp`,
        name: cfg.title,
        url: pageUrl,
        description: cfg.description,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Any (Web Browser)",
        browserRequirements: "Requires JavaScript",
        isAccessibleForFree: true,
        publisher: { "@id": `${SITE_ORIGIN}/#organization` },
        isPartOf: { "@id": `${SITE_ORIGIN}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${pageUrl}#breadcrumb`,
        itemListElement: breadcrumbItems,
      },
    ],
  };
}
