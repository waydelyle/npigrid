import type { Metadata } from "next";
import { ExternalLink, Mail, ShieldAlert } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { buildRouteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildRouteMetadata("contact");

export default function ContactPage() {
  return (
    <>
      <JsonLd routeKey="contact" />
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <span className="font-mono text-xs font-bold tracking-wider uppercase text-teal-800">
          Contact NPIGrid
        </span>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          Support, Technical Feedback &amp; Reference Code Updates
        </h1>
        <p className="mt-3 text-base text-slate-600">
          Have a question about an X12 835/837 segment edge case, a NUCC taxonomy crosswalk
          update, or a CARC/RARC playbook addition? Reach us directly by email.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Mail className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-lg font-extrabold text-slate-950">Direct Email</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Send bug reports, parser edge cases (using synthetic non-PHI sample segments
              only!), or reference dataset suggestions to:
            </p>
            <a
              href="mailto:hello@npigrid.com"
              className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 font-mono text-sm font-bold text-white hover:bg-slate-800"
            >
              hello@npigrid.com
            </a>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-700 text-white">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-lg font-extrabold text-amber-950">
              Need to Update Your Official NPI Record?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-amber-950/90">
              NPIGrid displays live read-only records straight from the federal CMS NPPES
              Registry and cannot modify provider addresses, licenses, or taxonomies.
              Update your official record directly with CMS:
            </p>
            <a
              href="https://nppes.cms.hhs.gov/"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-4 text-xs font-bold text-amber-950 hover:bg-amber-100"
            >
              Open Official CMS NPPES Portal
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <p className="mt-3 text-xs font-semibold text-amber-900">
              Important: Never email Protected Health Information (PHI) or real patient
              claims to hello@npigrid.com.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
