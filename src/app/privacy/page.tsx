import type { Metadata } from "next";
import Link from "next/link";
import { HipaaShieldBanner } from "@/components/HipaaShieldBanner";
import { JsonLd } from "@/components/JsonLd";
import { buildRouteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildRouteMetadata("privacy");

export default function PrivacyPage() {
  return (
    <>
      <JsonLd routeKey="privacy" />
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <span className="eyebrow">Privacy Policy &amp; HIPAA-Safe Architecture Disclosure</span>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          Privacy Policy &amp; Zero-PHI Local Processing Guarantee
        </h1>
        <p className="mt-2 font-mono text-xs text-slate-500">
          Effective Date: December 3, 2026 · Contact: hello@npigrid.com
        </p>

        {/* Critical HIPAA-Safe Callout */}
        <div className="mt-6">
          <HipaaShieldBanner toolLabel="Every EDI and bulk NPI tool on NPIGrid" headingLevel="h2">
            <p>
              All <strong className="text-slate-900">EDI 835 ERA</strong>,{" "}
              <strong className="text-slate-900">EDI 837P / 837I</strong>, and{" "}
              <strong className="text-slate-900">Bulk NPI Validator</strong> tools on NPIGrid
              execute{" "}
              <strong className="text-slate-900">
                100% locally inside your web browser&apos;s JavaScript runtime
              </strong>
              . When you drop, open, or paste an X12 835 or 837 file, zero file contents,
              zero patient names, zero member IDs, and zero Protected Health Information
              (PHI) are ever transmitted over the network or touched by NPIGrid servers.
              You can verify this directly in your browser&apos;s Network Developer Tools.
            </p>
          </HipaaShieldBanner>
        </div>

        <div className="mt-8 space-y-6 rounded-2xl border border-slate-200/90 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-xs sm:p-8">
          <section>
            <h2 className="text-lg font-extrabold text-slate-950">
              1. Local-Only Tools (Zero Server Transmission)
            </h2>
            <p className="mt-2">
              The following routes perform all computation, parsing, validation, and CSV
              generation strictly in client-side browser memory and never send your inputs
              to NPIGrid servers or third parties:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <Link href="/edi-835-viewer" className="tap-inline font-semibold text-teal-800 underline decoration-teal-700/40 underline-offset-2 hover:decoration-teal-700">
                  /edi-835-viewer
                </Link>{" "}
                — X12 835 Electronic Remittance Advice viewer &amp; CSV exporter
              </li>
              <li>
                <Link href="/edi-837-to-csv" className="tap-inline font-semibold text-teal-800 underline decoration-teal-700/40 underline-offset-2 hover:decoration-teal-700">
                  /edi-837-to-csv
                </Link>{" "}
                — X12 837P / 837I healthcare claim viewer &amp; CSV exporter
              </li>
              <li>
                <Link href="/npi-luhn-validator" className="tap-inline font-semibold text-teal-800 underline decoration-teal-700/40 underline-offset-2 hover:decoration-teal-700">
                  /npi-luhn-validator
                </Link>{" "}
                — Bulk NPI Luhn 80840 validator &amp; CSV exporter
              </li>
              <li>
                <Link href="/taxonomy-codes" className="tap-inline font-semibold text-teal-800 underline decoration-teal-700/40 underline-offset-2 hover:decoration-teal-700">
                  /taxonomy-codes
                </Link>{" "}
                and{" "}
                <Link href="/carc-rarc-codes" className="tap-inline font-semibold text-teal-800 underline decoration-teal-700/40 underline-offset-2 hover:decoration-teal-700">
                  /carc-rarc-codes
                </Link>{" "}
                — Client-side reference filtering
              </li>
            </ul>
            <p className="mt-2">
              Because NPIGrid never receives, processes, stores, or transmits Protected
              Health Information (PHI) on behalf of covered entities, NPIGrid does not act
              as a HIPAA Business Associate. Never paste patient identifiers into the NPI
              Registry Lookup search box.
            </p>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="text-lg font-extrabold text-slate-950">
              2. Live CMS NPPES NPI Registry Lookup (/api/npi/search)
            </h2>
            <p className="mt-2">
              When you submit a provider lookup on the home page, your search parameters
              (such as a 10-digit NPI, provider name, organization name, city, state, ZIP,
              or taxonomy description) are sent to our API proxy solely to query the{" "}
              <strong>public federal CMS NPPES Registry API v2.1</strong>{" "}
              (<code className="font-mono text-xs">npiregistry.cms.hhs.gov</code>). NPI
              records are public federal provider directory data under the FOIA-disclosable
              NPPES Dissemination File and contain zero patient data.
            </p>
            <p className="mt-2">
              For operational reliability and abuse prevention, our server temporarily
              caches public CMS NPPES query responses in volatile memory for up to 10
              minutes and maintains in-memory per-IP rate-limiting counters that reset
              automatically after 60 seconds. Standard hosting-provider (Vercel) HTTP access logs may retain IP addresses and request metadata for server endpoints like /api/npi/search for short-term operational diagnostics; EDI 835/837 files never hit our servers and never appear in any server log. We do not build user profiles or sell lookup logs.
            </p>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="text-lg font-extrabold text-slate-950">
              3. Aggregate Web Analytics
            </h2>
            <p className="mt-2">
              NPIGrid uses privacy-focused Vercel Web Analytics to measure aggregate page
              traffic (such as route views, country-level volume, and browser types) without
              advertising trackers, third-party ad networks, or cross-site tracking cookies.
            </p>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="text-lg font-extrabold text-slate-950">
              4. Contact Regarding Privacy
            </h2>
            <p className="mt-2">
              Questions about this Privacy Policy or our zero-upload client-side EDI
              architecture can be directed to{" "}
              <a
                href="mailto:hello@npigrid.com"
                className="tap-inline font-semibold text-teal-800 underline decoration-teal-700/40 underline-offset-2 hover:decoration-teal-700"
              >
                hello@npigrid.com
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
