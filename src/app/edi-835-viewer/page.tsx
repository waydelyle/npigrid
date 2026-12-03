import type { Metadata } from "next";
import { Edi835ViewerClient } from "@/components/Edi835ViewerClient";
import { HipaaShieldBanner } from "@/components/HipaaShieldBanner";
import { JsonLd } from "@/components/JsonLd";
import { buildRouteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildRouteMetadata("edi835Viewer");

export default function Edi835ViewerPage() {
  return (
    <>
      <JsonLd routeKey="edi835Viewer" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <header className="mb-6">
          <span className="font-mono text-xs font-bold tracking-wider uppercase text-teal-800">
            ASC X12 005010X221A1 · Electronic Remittance Advice (ERA)
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Private Browser EDI 835 ERA Viewer &amp; CSV Exporter
          </h1>
          <p className="mt-2.5 max-w-3xl text-base text-slate-600">
            Inspect check/EFT totals, claim-level payments, service-line allowed amounts,
            and CARC/RARC denial adjustments directly in your browser — then export clean,
            Excel-ready CSV spreadsheets with zero server uploads.
          </p>
        </header>

        <div className="mb-6">
          <HipaaShieldBanner toolLabel="EDI 835 ERA parsing and CSV conversion" />
        </div>

        <Edi835ViewerClient />
      </div>
    </>
  );
}
