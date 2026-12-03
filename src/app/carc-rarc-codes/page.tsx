import type { Metadata } from "next";
import { CarcRarcDirectoryClient } from "@/components/CarcRarcDirectoryClient";
import { JsonLd } from "@/components/JsonLd";
import { buildRouteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildRouteMetadata("carcRarcCodes");

export default function CarcRarcCodesPage() {
  return (
    <>
      <JsonLd routeKey="carcRarcCodes" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <header className="mb-6">
          <span className="font-mono text-xs font-bold tracking-wider uppercase text-teal-800">
            ASC X12 External Code Lists · Denial Management Desk
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            X12 CARC &amp; RARC Denial Code Lookup
          </h1>
          <p className="mt-2.5 max-w-3xl text-base text-slate-600">
            Decode Claim Adjustment Reason Codes (CARC), Remittance Advice Remark Codes
            (RARC), and Group Codes (CO, PR, OA, PI, CR) with plain-English billing action
            playbooks for appeals, corrected claims, and patient responsibility.
          </p>
        </header>

        <CarcRarcDirectoryClient />
      </div>
    </>
  );
}
