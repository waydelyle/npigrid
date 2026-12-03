import type { Metadata } from "next";
import { Edi837ViewerClient } from "@/components/Edi837ViewerClient";
import { HipaaShieldBanner } from "@/components/HipaaShieldBanner";
import { JsonLd } from "@/components/JsonLd";
import { buildRouteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildRouteMetadata("edi837ToCsv");

export default function Edi837ToCsvPage() {
  return (
    <>
      <JsonLd routeKey="edi837ToCsv" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <header className="mb-6">
          <span className="font-mono text-xs font-bold tracking-wider uppercase text-teal-800">
            ASC X12 005010X222A1 (837P) &amp; 005010X223A2 (837I)
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Private Browser EDI 837P / 837I Claim Viewer &amp; CSV Converter
          </h1>
          <p className="mt-2.5 max-w-3xl text-base text-slate-600">
            Inspect outbound X12 837 healthcare claim batches completely locally in your
            browser. Verify billing and rendering NPIs, map SV1/SV2 procedure lines to HI
            ICD-10 diagnosis pointers, and export clean Excel-ready CSV files.
          </p>
        </header>

        <div className="mb-6">
          <HipaaShieldBanner toolLabel="EDI 837P / 837I claim parsing and CSV export" />
        </div>

        <Edi837ViewerClient />
      </div>
    </>
  );
}
