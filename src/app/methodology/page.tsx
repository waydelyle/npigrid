import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { buildRouteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildRouteMetadata("methodology");

const AUTHORITATIVE_SOURCES = [
  {
    name: "CMS NPPES NPI Registry (Public Search & Enumeration)",
    url: "https://npiregistry.cms.hhs.gov/",
    org: "Centers for Medicare & Medicaid Services (CMS)",
    usage:
      "Primary federal registry for Type 1 (Individual) and Type 2 (Organization) National Provider Identifiers.",
  },
  {
    name: "CMS NPPES Read-Only API v2.1 Documentation",
    url: "https://npiregistry.cms.hhs.gov/api-page",
    org: "Centers for Medicare & Medicaid Services (CMS)",
    usage:
      "Official REST endpoint specification proxied live by NPIGrid's /api/npi/search service.",
  },
  {
    name: "NUCC Health Care Provider Taxonomy Code Set",
    url: "https://www.nucc.org/",
    org: "National Uniform Claim Committee (NUCC)",
    usage:
      "Authoritative 10-character alphanumeric Grouping → Classification → Specialization taxonomy code standard.",
  },
  {
    name: "CMS HIPAA Administrative Simplification & X12 835 / 837 Transactions",
    url: "https://www.cms.gov/priorities/key-initiatives/burden-reduction/administrative-simplification/transactions",
    org: "Centers for Medicare & Medicaid Services (CMS)",
    usage:
      "Federal adoption standards for ASC X12 005010X221A1 (835 ERA) and 005010X222A1 / 005010X223A2 (837P/837I).",
  },
  {
    name: "ASC X12 External Code Lists (CARC & RARC)",
    url: "https://x12.org/codes/claim-adjustment-reason-codes",
    org: "Accredited Standards Committee X12",
    usage:
      "Official Claim Adjustment Reason Codes (CARC) and Remittance Advice Remark Codes (RARC) decoded in our directory and 835 viewer.",
  },
  {
    name: "HHS HIPAA Privacy & Security Rules",
    url: "https://www.hhs.gov/hipaa/index.html",
    org: "U.S. Department of Health & Human Services (HHS)",
    usage:
      "Regulatory framework guiding NPIGrid's zero-upload, 100% client-side EDI processing architecture.",
  },
] as const;

export default function MethodologyPage() {
  return (
    <>
      <JsonLd routeKey="methodology" />
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <span className="font-mono text-xs font-bold tracking-wider uppercase text-teal-800">
          Technical Methodology &amp; Primary Standards
        </span>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          How NPIGrid Verifies NPIs, Crosswalks Taxonomies &amp; Parses X12 EDI
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Every calculation, reference dictionary, and EDI segment parser in NPIGrid is
          grounded directly in federal CMS regulations, NUCC code sets, and ASC X12 005010
          implementation guides.
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-slate-200/90 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-xs sm:p-8">
          <section>
            <h2 className="text-lg font-extrabold text-slate-950">
              1. ISO/IEC 7812 Luhn Check-Digit Verification (80840 Prefix)
            </h2>
            <p className="mt-2">
              Per 45 CFR § 162.406, a National Provider Identifier is a 10-digit numeric
              string whose 10th digit is a Luhn check digit calculated after prepending the
              5-digit constant <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-900">80840</code>{" "}
              (<code className="font-mono">80</code> = health applications,{" "}
              <code className="font-mono">840</code> = United States ISO 3166 numeric code)
              to the first 9 digits.
            </p>
            <p className="mt-2">
              Because <code className="font-mono">80840</code> occupies positions 11–15 from
              the right in the full 15-digit string, its Luhn weighted sum is always the
              constant <strong className="font-mono">24</strong>. NPIGrid doubles alternating
              digits starting from position 2 (the 9th NPI digit), sums individual digits of
              any product ≥ 10, adds 24, and computes{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-900">
                (10 - (sum % 10)) % 10
              </code>
              . When a check digit fails, NPIGrid immediately computes and suggests the
              expected 10th digit.
            </p>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="text-lg font-extrabold text-slate-950">
              2. Live CMS NPPES v2.1 API Proxy Architecture
            </h2>
            <p className="mt-2">
              The CMS NPPES v2.1 API does not expose browser CORS headers for direct
              front-end fetches. NPIGrid operates a hardened, read-only server proxy at{" "}
              <code className="font-mono text-xs">/api/npi/search</code> locked strictly to{" "}
              <code className="font-mono text-xs">https://npiregistry.cms.hhs.gov/api/</code>{" "}
              with Zod parameter allowlisting, strict Origin/Sec-Fetch-Site verification,
              per-IP rate limiting, a 12-second upstream timeout, zero retry amplification,
              and a 10-minute short-lived edge cache for repeat queries.
            </p>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="text-lg font-extrabold text-slate-950">
              3. Local In-Browser ASC X12 005010 (835 &amp; 837) Parsing
            </h2>
            <p className="mt-2">
              Our client-side X12 tokenizer auto-detects the element separator (character 4 of{" "}
              <code className="font-mono">ISA</code>), component/sub-element separator (
              <code className="font-mono">ISA16</code>), repetition separator (
              <code className="font-mono">ISA11</code>), and segment terminator directly
              from the file&apos;s <code className="font-mono">ISA</code> envelope —
              supporting both single-line streams and CRLF/LF formatted clearinghouse files.
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <strong>835 ERA (005010X221A1):</strong> Parses <code className="font-mono">BPR</code>,{" "}
                <code className="font-mono">TRN</code>, <code className="font-mono">N1/N3/N4/REF</code>,{" "}
                <code className="font-mono">CLP</code>, <code className="font-mono">NM1</code>,{" "}
                <code className="font-mono">SVC</code>, multi-triplet <code className="font-mono">CAS</code>,{" "}
                <code className="font-mono">AMT*B6</code>, <code className="font-mono">LQ*HE</code>,{" "}
                <code className="font-mono">MOA/MIA</code>, and <code className="font-mono">PLB</code>{" "}
                with automatic BPR net payment reconciliation.
              </li>
              <li>
                <strong>837P / 837I (005010X222A1 / X223A2):</strong> Tracks{" "}
                <code className="font-mono">HL</code> billing/subscriber/patient hierarchies,
                validates <code className="font-mono">NM1*85</code> and{" "}
                <code className="font-mono">NM1*82</code> NPIs with Luhn 80840 math, formats{" "}
                <code className="font-mono">HI</code> ICD-10-CM codes, and resolves{" "}
                <code className="font-mono">SV1</code> diagnosis pointers directly onto
                exported CSV rows.
              </li>
              <li>
                <strong>CSV Safety:</strong> All client-side CSV downloads follow RFC-4180
                quoting and neutralize spreadsheet formula-injection prefixes (
                <code className="font-mono">=</code>, <code className="font-mono">+</code>,{" "}
                <code className="font-mono">-</code>, <code className="font-mono">@</code>).
              </li>
            </ul>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="text-lg font-extrabold text-slate-950">
              4. Reference Data Verification &amp; SHA-256 Integrity
            </h2>
            <p className="mt-2">
              Our curated NUCC Taxonomy and X12 CARC/RARC reference tables are verified
              automatically on every build and weekly CI schedule against a tracked SHA-256
              integrity manifest (<code className="font-mono text-xs">src/data/manifest.json</code>)
              to ensure format compliance and prevent silent drift.
            </p>
          </section>
        </div>

        {/* Authoritative Primary Outbound Links */}
        <section className="mt-8">
          <h2 className="text-xl font-extrabold tracking-tight text-slate-950">
            Authoritative Federal &amp; Standards Sources
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {AUTHORITATIVE_SOURCES.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition-all hover:border-teal-400"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-teal-800">
                    {src.org}
                  </span>
                  <ExternalLink
                    className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-teal-700"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1 text-sm font-bold text-slate-950 group-hover:text-teal-900">
                  {src.name}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{src.usage}</p>
              </a>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
