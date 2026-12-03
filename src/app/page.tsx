import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FileCode2,
  FileSpreadsheet,
  ListChecks,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { NpiLookupClient } from "@/components/NpiLookupClient";
import { buildRouteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildRouteMetadata("home");

const SUITE_TOOLS = [
  {
    href: "/npi-luhn-validator",
    badge: "In-Browser · Up to 250 NPIs",
    title: "Bulk NPI Validator & Formatter",
    description:
      "Validate batches of 10-digit NPIs with ISO/IEC 7812 Luhn 80840 math, detect duplicates and single-digit typos, and export clean CSV.",
    icon: ListChecks,
  },
  {
    href: "/taxonomy-codes",
    badge: "104 Core NUCC Codes",
    title: "Healthcare Taxonomy Directory",
    description:
      "Crosswalk 10-character NUCC taxonomy codes to CMS Medicare Specialty Codes and Type 1 vs. Type 2 NPI eligibility.",
    icon: Stethoscope,
  },
  {
    href: "/edi-835-viewer",
    badge: "100% Local · HIPAA-Safe",
    title: "Private Browser EDI 835 ERA Viewer",
    description:
      "Parse X12 835 remittance advice files completely offline in your browser with CARC/RARC denial explanations and Excel-ready CSV export.",
    icon: FileCode2,
  },
  {
    href: "/edi-837-to-csv",
    badge: "100% Local · HIPAA-Safe",
    title: "Private EDI 837P / 837I to CSV",
    description:
      "Inspect X12 837 professional & institutional claim files locally, resolve HI ICD-10 diagnosis pointers to SV1/SV2 lines, and export CSV.",
    icon: FileSpreadsheet,
  },
  {
    href: "/carc-rarc-codes",
    badge: "Denial Action Playbooks",
    title: "X12 CARC & RARC Denial Lookup",
    description:
      "Decode CO-45, PR-1, CO-16, CO-97, MA130, and N519 adjustment codes with concrete revenue-cycle write-off, appeal, and rebilling playbooks.",
    icon: Database,
  },
] as const;

export default function HomePage() {
  return (
    <>
      <JsonLd routeKey="home" />

      <div className="mx-auto max-w-7xl px-4 pt-7 pb-8 sm:px-6 sm:pb-10 lg:px-8">
        {/* Clinical Clearinghouse Hero */}
        <section className="no-print mb-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="eyebrow">Live Federal CMS NPPES v2.1 API</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-[0.06em] uppercase text-slate-600">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              Zero Patient Data · Local Browser EDI
            </span>
          </div>

          <h1 className="mt-2.5 text-[28px] leading-[1.12] font-extrabold tracking-tight text-slate-950 sm:text-4xl lg:text-[34px] xl:text-[36px]">
            Federal CMS NPPES NPI Registry Lookup &amp; Credentialing Desk
          </h1>

          <p className="mt-2 max-w-4xl text-[15px] leading-relaxed text-balance text-slate-600 sm:text-base">
            Verify any 10-digit NPI live against the federal registry with instant ISO 7812{" "}
            <span className="whitespace-nowrap">
              Luhn{" "}
              <code className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[13px] font-semibold text-slate-900">
                80840
              </code>
            </span>{" "}
            check-digit math, NUCC taxonomy crosswalks, and printable verification cards.
          </p>
        </section>

        {/* Interactive Live NPI Lookup */}
        <Suspense
          fallback={
            <div className="rounded-xl border border-slate-300 bg-white p-8 font-mono text-xs text-slate-500">
              Loading live CMS NPPES NPI lookup console…
            </div>
          }
        >
          <NpiLookupClient />
        </Suspense>

        {/* Clearinghouse Suite Grid */}
        <section className="no-print mt-14">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <span className="eyebrow">Revenue Cycle &amp; Credentialing Toolkit</span>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">
                Complete NPI, Taxonomy &amp; Private EDI 835 / 837 Desk
              </h2>
            </div>
            <Link
              href="/methodology"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-teal-800 hover:text-teal-950"
            >
              Read technical methodology
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
            {SUITE_TOOLS.map((tool, index) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className={`group flex flex-col justify-between rounded-xl border border-slate-300/90 bg-white p-5 shadow-xs transition-colors hover:border-teal-600 ${
                    index < 2 ? "lg:col-span-3" : "lg:col-span-2"
                  } ${index === 4 ? "md:col-span-2" : ""}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-teal-300 transition-colors group-hover:bg-teal-700 group-hover:text-white">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {tool.badge}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-bold text-slate-950 group-hover:text-teal-900">
                      {tool.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {tool.description}
                    </p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 border-t border-slate-100 pt-3 font-mono text-[11px] font-semibold tracking-[0.08em] uppercase text-teal-800">
                    Open Tool
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Authoritative NPI Billing Reference */}
        <section className="no-print mt-14 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-300/90 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-extrabold tracking-tight text-slate-950">
              Type 1 vs. Type 2 NPI on CMS-1500 &amp; X12 837 Claims
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Submitting the wrong NPI entity type is one of the fastest ways to trigger
              clearinghouse 277CA rejections or CARC CO-16 / CO-185 denials.
            </p>
            <div className="mt-4 space-y-3 text-sm">
              <div className="rounded-lg border border-slate-200 border-l-[3px] border-l-teal-600 bg-slate-50/70 p-3.5">
                <p className="font-bold text-slate-950">
                  NPI-1 (Individual Rendering Provider)
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-700">
                  Assigned to individual clinicians (MD, DO, NP, PA, LCSW, PT, DDS). Goes
                  in <strong>CMS-1500 Box 24J</strong> and X12 837P{" "}
                  <code className="font-mono text-xs font-semibold text-slate-950">Loop 2310B / 2420A NM1*82</code>.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 border-l-[3px] border-l-slate-900 bg-slate-50/70 p-3.5">
                <p className="font-bold text-slate-950">
                  NPI-2 (Organizational Billing Entity)
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-700">
                  Assigned to hospitals, group practices, clinics, labs, pharmacies, and
                  incorporated LLC/PC practices. Goes in <strong>CMS-1500 Box 33a</strong>,{" "}
                  <strong>UB-04 FL 56</strong>, and X12 837{" "}
                  <code className="font-mono text-xs font-semibold text-slate-950">Loop 2010AA NM1*85</code>.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-300/90 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-extrabold tracking-tight text-slate-950">
              How CMS Luhn <code className="font-mono text-teal-800">80840</code> Check-Digit
              Math Works
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Under 45 CFR § 162.406, every 10-digit NPI carries an ISO/IEC 7812 Luhn check
              digit in the 10th position computed with the 5-digit health-application U.S.
              prefix <code className="font-mono font-semibold text-slate-900">80840</code>{" "}
              (which adds a constant weight of <strong className="font-mono">24</strong>).
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <span>
                  Catches 100% of single-digit entry typos and nearly all adjacent digit
                  transpositions before claims reach the clearinghouse.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <span>
                  Passing Luhn confirms syntactic validity; live CMS NPPES lookup confirms
                  active enumeration status, authorized official, and NUCC taxonomy.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <span>
                  Need to scrub a full credentialing roster? Use the{" "}
                  <Link
                    href="/npi-luhn-validator"
                    className="tap-inline font-semibold text-teal-800 underline decoration-teal-700/40 underline-offset-2 hover:decoration-teal-700"
                  >
                    Bulk NPI Validator
                  </Link>{" "}
                  to check up to 250 NPIs at once locally.
                </span>
              </li>
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}
