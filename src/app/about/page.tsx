import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { buildRouteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildRouteMetadata("about");

export default function AboutPage() {
  return (
    <>
      <JsonLd routeKey="about" />
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <span className="eyebrow">
          About NPIGrid
        </span>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          An Independent Healthcare Clearinghouse &amp; Credentialing Desk
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          NPIGrid is an independent online reference and operational workspace built for
          medical billers, revenue cycle analysts, credentialing specialists, practice
          administrators, and healthcare engineers who verify provider identifiers and debug
          ASC X12 remittance and claim files every day.
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-8">
          <section>
            <h2 className="text-lg font-extrabold text-slate-950">
              Built Around Two Core Principles
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <h3 className="text-sm font-bold text-slate-950">
                  1. Authoritative Public Federal Data
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Our live NPI Registry lookup queries the official federal CMS NPPES v2.1
                  API in real time — never stale scraped directories — paired with instant
                  ISO/IEC 7812 Luhn <code className="font-mono font-semibold">80840</code>{" "}
                  verification and printable credentialing sheets.
                </p>
              </div>
              <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4">
                <div className="flex items-center gap-1.5 text-sm font-bold text-teal-950">
                  <ShieldCheck className="h-4 w-4 text-teal-700" />
                  2. Zero-Upload Client-Side EDI Parsing
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-teal-950/85">
                  Every X12 835 ERA file, X12 837 claim batch, and bulk NPI roster you load
                  into NPIGrid is parsed 100% locally in your browser&apos;s memory. Zero
                  Protected Health Information (PHI) ever leaves your workstation.
                </p>
              </div>
            </div>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="text-lg font-extrabold text-slate-950">
              Independence &amp; Attribution
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              NPIGrid is an independent web application and is not affiliated with, endorsed
              by, or operated by the Centers for Medicare &amp; Medicaid Services (CMS), the
              U.S. Department of Health and Human Services (HHS), the National Uniform Claim
              Committee (NUCC), or ASC X12.
            </p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-0 text-sm font-semibold">
              <Link href="/methodology" className="inline-flex min-h-11 items-center text-teal-800 hover:underline">
                Read our Technical Methodology →
              </Link>
              <Link href="/privacy" className="inline-flex min-h-11 items-center text-teal-800 hover:underline">
                Review our HIPAA-Safe Privacy Policy →
              </Link>
              <Link href="/contact" className="inline-flex min-h-11 items-center text-teal-800 hover:underline">
                Contact hello@npigrid.com →
              </Link>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
