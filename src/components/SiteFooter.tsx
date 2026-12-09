import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="no-print mt-16 border-t border-slate-300/80 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-1">
            <div className="flex items-center gap-2.5">
              <span
                className="grid h-8 w-8 shrink-0 grid-cols-2 gap-[3px] rounded-md bg-slate-900 p-1.5"
                aria-hidden="true"
              >
                <span className="rounded-[1px] bg-teal-400" />
                <span className="rounded-[1px] bg-slate-100" />
                <span className="rounded-[1px] bg-slate-100" />
                <span className="rounded-[1px] bg-teal-500" />
              </span>
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                NPIGrid
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              Independent healthcare credentialing, CMS NPPES NPI lookup, NUCC taxonomy,
              and 100% client-side X12 835 / 837 clearinghouse desk.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-teal-700/35 bg-white px-2.5 py-1 font-mono text-[10.5px] font-semibold tracking-[0.06em] uppercase text-teal-900">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              Zero-PHI Local Browser EDI
            </div>
          </div>

          <div>
            <h2 className="font-mono text-[11px] font-semibold tracking-[0.1em] uppercase text-slate-900">
              Registry &amp; Validation
            </h2>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link
                  href="/"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-slate-600 hover:text-teal-800"
                >
                  Live CMS NPPES NPI Lookup
                </Link>
              </li>
              <li>
                <Link
                  href="/npi-luhn-validator"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-slate-600 hover:text-teal-800"
                >
                  Bulk NPI Validator (Luhn 80840)
                </Link>
              </li>
              <li>
                <Link
                  href="/taxonomy-codes"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-slate-600 hover:text-teal-800"
                >
                  NUCC Taxonomy Code Directory
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-[11px] font-semibold tracking-[0.1em] uppercase text-slate-900">
              Private EDI &amp; Billing
            </h2>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link
                  href="/edi-835-viewer"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-slate-600 hover:text-teal-800"
                >
                  EDI 835 ERA Viewer &amp; CSV
                </Link>
              </li>
              <li>
                <Link
                  href="/edi-837-to-csv"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-slate-600 hover:text-teal-800"
                >
                  EDI 837P / 837I to CSV
                </Link>
              </li>
              <li>
                <Link
                  href="/carc-rarc-codes"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-slate-600 hover:text-teal-800"
                >
                  X12 CARC &amp; RARC Denial Codes
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-[11px] font-semibold tracking-[0.1em] uppercase text-slate-900">
              Standards &amp; Trust
            </h2>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link
                  href="/methodology"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-slate-600 hover:text-teal-800"
                >
                  Methodology &amp; Federal Sources
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-slate-600 hover:text-teal-800"
                >
                  Privacy &amp; HIPAA Disclosure
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-slate-600 hover:text-teal-800"
                >
                  Terms of Use
                </Link>
              </li>
              <li>
                <Link
                  href="/about"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-slate-600 hover:text-teal-800"
                >
                  About NPIGrid
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-slate-600 hover:text-teal-800"
                >
                  Contact (hello@npigrid.com)
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()}{" "}
            NPIGrid. Informational billing &amp; credentialing
            reference tool. Not affiliated with CMS, HHS, NUCC, or ASC X12.
          </p>
          <p className="font-mono text-[11px] text-slate-500">
            Data: Public Federal CMS NPPES v2.1 · NUCC · ASC X12 005010
          </p>
        </div>
      </div>
    </footer>
  );
}
