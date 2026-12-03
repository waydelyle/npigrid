import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLd } from "@/components/JsonLd";
import { TaxonomyDirectoryClient } from "@/components/TaxonomyDirectoryClient";
import { buildRouteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildRouteMetadata("taxonomyCodes");

export default function TaxonomyCodesPage() {
  return (
    <>
      <JsonLd routeKey="taxonomyCodes" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <header className="mb-6">
          <span className="font-mono text-xs font-bold tracking-wider uppercase text-teal-800">
            NUCC Health Care Provider Taxonomy · CMS Medicare Crosswalk
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Healthcare Provider Taxonomy Code Directory
          </h1>
          <p className="mt-2.5 max-w-3xl text-base text-slate-600">
            Search 10-character NUCC taxonomy codes by specialty, grouping, CMS Medicare
            Specialty Code crosswalk, and Type 1 (Individual) vs. Type 2 (Organization)
            credentialing eligibility.
          </p>
        </header>

        <Suspense
          fallback={
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
              Loading NUCC taxonomy directory…
            </div>
          }
        >
          <TaxonomyDirectoryClient />
        </Suspense>
      </div>
    </>
  );
}
