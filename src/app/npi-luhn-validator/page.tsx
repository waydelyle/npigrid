import type { Metadata } from "next";
import { BulkNpiValidatorClient } from "@/components/BulkNpiValidatorClient";
import { HipaaShieldBanner } from "@/components/HipaaShieldBanner";
import { JsonLd } from "@/components/JsonLd";
import { buildRouteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildRouteMetadata("npiLuhnValidator");

export default function BulkNpiValidatorPage() {
  return (
    <>
      <JsonLd routeKey="npiLuhnValidator" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <header className="mb-6">
          <span className="font-mono text-xs font-bold tracking-wider uppercase text-teal-800">
            ISO/IEC 7812 · CMS 80840 Check-Digit Engine
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Bulk NPI Validator &amp; Luhn 80840 Roster Scrubber
          </h1>
          <p className="mt-2.5 max-w-3xl text-base text-slate-600">
            Paste up to 250 provider NPIs to verify check digits instantaneously in your
            browser, spot single-digit typos with suggested corrections, deduplicate rosters,
            and export a clean CSV before claim submission.
          </p>
        </header>

        <div className="mb-6">
          <HipaaShieldBanner
            toolLabel="Bulk NPI Luhn 80840 validation and CSV formatting"
            compact
          />
        </div>

        <BulkNpiValidatorClient />
      </div>
    </>
  );
}
