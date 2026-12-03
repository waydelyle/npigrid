import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { buildRouteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildRouteMetadata("terms");

export default function TermsPage() {
  return (
    <>
      <JsonLd routeKey="terms" />
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <span className="eyebrow">
          Terms of Use
        </span>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          Terms of Use &amp; Billing Reference Disclaimer
        </h1>
        <p className="mt-2 font-mono text-xs text-slate-500">
          Effective Date: December 3, 2026 · NPIGrid (https://npigrid.com)
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-slate-200/90 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-xs sm:p-8">
          <section>
            <h2 className="text-lg font-extrabold text-slate-950">
              1. Informational &amp; Billing-Reference Disclaimer
            </h2>
            <p className="mt-2">
              All tools, provider lookups, NUCC taxonomy crosswalks, X12 CARC/RARC denial
              playbooks, and local EDI 835 / 837 parsing outputs provided by NPIGrid are
              offered strictly for informational, operational, and educational billing
              reference. Nothing on NPIGrid constitutes legal advice, formal compliance
              counsel, medical advice, or official payer coverage determinations. Always
              verify final claim submissions, appeals, and credentialing enrollments against
              your contracted payer policies, Medicare Administrative Contractor (MAC) LCDs,
              and official CMS publications.
            </p>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="text-lg font-extrabold text-slate-950">
              2. Public CMS NPPES Data &amp; Accuracy
            </h2>
            <p className="mt-2">
              Live NPI lookup results are retrieved directly from the public federal CMS
              NPPES Registry API v2.1. NPIGrid does not alter, author, or warrant the
              completeness or real-time accuracy of provider-submitted NPPES records.
              Providers must submit corrections directly through the official federal CMS
              NPPES portal.
            </p>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="text-lg font-extrabold text-slate-950">
              3. Acceptable Use &amp; Automated Access
            </h2>
            <p className="mt-2">
              To preserve fair access to the federal CMS NPPES API, automated scraping,
              denial-of-service traffic, or circumventing our per-IP rate limits on{" "}
              <code className="font-mono text-xs">/api/npi/search</code> is prohibited.
              Users needing bulk national provider files should download the official CMS
              NPPES Monthly Dissemination File directly from CMS.
            </p>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="text-lg font-extrabold text-slate-950">
              4. Zero-PHI Responsibility &amp; Local EDI Tools
            </h2>
            <p className="mt-2">
              Our EDI 835, EDI 837, and Bulk NPI tools run strictly in your local browser.
              You remain solely responsible for safeguarding exported CSV files on your own
              workstation in accordance with your organization&apos;s HIPAA Security Rule
              policies. See our{" "}
              <Link href="/privacy" className="tap-inline font-semibold text-teal-800 underline decoration-teal-700/40 underline-offset-2 hover:decoration-teal-700">
                Privacy Policy
              </Link>{" "}
              for architectural details.
            </p>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="text-lg font-extrabold text-slate-950">
              5. Limitation of Liability
            </h2>
            <p className="mt-2">
              NPIGrid is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;
              without warranties of any kind, express or implied. In no event shall NPIGrid
              be liable for claim denials, delayed reimbursements, timely-filing expirations,
              or indirect damages arising from use of this site.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
