"use client";

import Link from "next/link";
import { useWebMcpTools } from "@/hooks/useWebMcpTools";
import { npiGridWebMcpTools } from "@/lib/webmcp/npi-tools";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  Loader2,
  MapPin,
  Printer,
  Search,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { US_STATES } from "@/data/us-states";
import { formatNpiReason, validateNpi } from "@/lib/npi-luhn";
import {
  buildNpiSearchPayload,
  EMPTY_NPI_FILTERS,
  resetHiddenFiltersForMode,
  type NpiLookupFilters,
  type NpiSearchMode,
} from "@/lib/npi-search-filters";
import type {
  NpiSearchResponse,
  NppesAddress,
  NppesProviderRecord,
} from "@/lib/nppes-types";

const SEARCH_MODES: ReadonlyArray<{
  id: NpiSearchMode;
  label: string;
  full: string;
  icon: typeof FileCheck2;
}> = [
  { id: "npi", label: "10-Digit NPI", full: "10-Digit NPI", icon: FileCheck2 },
  { id: "individual", label: "Individual", full: "Individual (Type 1)", icon: UserRound },
  { id: "organization", label: "Organization", full: "Organization (Type 2)", icon: Building2 },
  { id: "specialty", label: "Specialty", full: "Specialty & Location", icon: Stethoscope },
];

const QUICK_EXAMPLES: ReadonlyArray<{
  label: string;
  sublabel: string;
  mode: NpiSearchMode;
  payload: Record<string, string>;
}> = [
  {
    label: "1881018208",
    sublabel: "Mayo Clinic (NPI-2)",
    mode: "npi",
    payload: { number: "1881018208" },
  },
  {
    label: "1922090554",
    sublabel: "Spectrum Health Hospital (NPI-2)",
    mode: "npi",
    payload: { number: "1922090554" },
  },
  {
    label: "1740480391",
    sublabel: "Cardiology MD (NPI-1)",
    mode: "npi",
    payload: { number: "1740480391" },
  },
  {
    label: "Mayo Clinic · MN",
    sublabel: "Org Search",
    mode: "organization",
    payload: { organization_name: "MAYO CLINIC", state: "MN", enumeration_type: "NPI-2" },
  },
];

function formatAddressLines(addr: NppesAddress | null): string[] {
  if (!addr) return ["Not reported"];
  const line1 = [addr.address1, addr.address2].filter(Boolean).join(", ");
  const line2 = [addr.city, addr.state, addr.postalCode]
    .filter(Boolean)
    .join(", ");
  return [line1, line2].filter(Boolean);
}

function buildBillingSummaryText(record: NppesProviderRecord): string {
  const primaryTax =
    record.taxonomies.find((t) => t.primary) ?? record.taxonomies[0];
  const loc = formatAddressLines(record.locationAddress).join(" | ");
  const mail = formatAddressLines(record.mailingAddress).join(" | ");
  const lines = [
    `NPIGRID CREDENTIALING & BILLING SUMMARY (CMS NPPES v2.1)`,
    `NPI: ${record.number} (${record.enumerationType} — ${record.status})`,
    `Provider / Legal Name: ${record.displayName}${record.credential ? `, ${record.credential}` : ""}`,
    `Enumeration Date: ${record.enumerationDate || "N/A"} | Last Updated: ${record.lastUpdated || "N/A"}`,
    `Primary Taxonomy: ${primaryTax ? `${primaryTax.code} — ${primaryTax.desc}${primaryTax.license ? ` (Lic: ${primaryTax.license} ${primaryTax.state})` : ""}` : "Not reported"}`,
    `Practice Location: ${loc}${record.locationAddress?.telephone ? ` | Tel: ${record.locationAddress.telephone}` : ""}`,
    `Mailing Address: ${mail}`,
  ];
  if (record.authorizedOfficial) {
    lines.push(
      `Authorized Official: ${record.authorizedOfficial.name}${record.authorizedOfficial.title ? `, ${record.authorizedOfficial.title}` : ""}${record.authorizedOfficial.telephone ? ` | Tel: ${record.authorizedOfficial.telephone}` : ""}`
    );
  }
  lines.push(`Verified via https://npigrid.com — Source: Federal CMS NPPES Registry`);
  return lines.join("\n");
}

const LABEL =
  "block font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600";
const INPUT =
  "mt-1.5 min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-600/20 focus:outline-none";

const CARD_ACTION =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-3 text-xs font-semibold whitespace-nowrap text-slate-100 transition-colors hover:border-slate-500 hover:bg-slate-800";

const FIELD_LABEL =
  "block font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600";

function formatVerifiedStamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AddressBlock({
  label,
  address,
  accent,
}: {
  label: string;
  address: NppesAddress | null;
  accent: boolean;
}) {
  return (
    <div className="bg-white px-5 py-3.5 sm:px-6">
      <div className={`${FIELD_LABEL} flex items-center gap-1.5`}>
        <MapPin
          className={`h-3.5 w-3.5 ${accent ? "text-teal-700" : "text-slate-400"}`}
          aria-hidden="true"
        />
        {label}
      </div>
      <div className="mt-1.5 text-sm leading-snug font-medium text-slate-900">
        {formatAddressLines(address).map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
      {address && (address.telephone || address.fax) && (
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 font-mono text-xs text-slate-600">
          {address.telephone && (
            <span>
              <span className="font-semibold text-slate-600">TEL</span> {address.telephone}
            </span>
          )}
          {address.fax && (
            <span>
              <span className="font-semibold text-slate-600">FAX</span> {address.fax}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function ProviderCredentialingCard({
  record,
  fetchedAt,
  isSelectedForPrint,
  onPrintSingle,
}: {
  record: NppesProviderRecord;
  fetchedAt: string;
  isSelectedForPrint: boolean;
  onPrintSingle: (npi: string) => void;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const luhn = useMemo(() => validateNpi(record.number), [record.number]);
  const primaryTax =
    record.taxonomies.find((t) => t.primary) ?? record.taxonomies[0];
  const isOrg = record.enumerationType === "NPI-2";
  const isActive = record.status === "Active";

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard permission denials
    }
  };

  const dateFields = [
    { label: "Enumeration Date", value: record.enumerationDate },
    { label: "Last Updated", value: record.lastUpdated },
    { label: "Certification Date", value: record.certificationDate },
    {
      label: isOrg ? "Org Subpart" : "Sole Proprietor",
      value: isOrg ? record.organizationalSubpart : record.soleProprietor,
    },
  ];

  return (
    <article
      className={`print-card overflow-hidden rounded-xl border bg-white shadow-[0_1px_2px_rgb(15_23_42/0.05),0_8px_24px_-12px_rgb(15_23_42/0.12)] ${
        isSelectedForPrint ? "border-teal-700 ring-1 ring-teal-600/30" : "border-slate-300"
      }`}
    >
      {/* Document strip: card title + actions */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-slate-900 px-5 py-1.5 sm:px-6 print:border-b-[1.5px] print:border-slate-900 print:bg-white print:py-2">
        <div className="flex min-h-9 items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.1em] whitespace-nowrap uppercase text-white print:text-slate-900">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-teal-300 print:text-teal-800"
            aria-hidden="true"
          />
          <span>Credentialing &amp; Billing Card</span>
          <span className="hidden text-slate-600 print:inline">· CMS NPPES v2.1</span>
        </div>

        <div className="no-print grid w-full grid-cols-[auto_minmax(0,1fr)] gap-1.5 pb-1.5 sm:flex sm:w-auto sm:pb-0">
          <button
            type="button"
            onClick={() => handleCopy("npi", record.number)}
            className={CARD_ACTION}
          >
            {copiedKey === "npi" ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-teal-300" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            )}
            {copiedKey === "npi" ? "Copied NPI" : "Copy NPI"}
          </button>
          <button
            type="button"
            onClick={() => handleCopy("summary", buildBillingSummaryText(record))}
            className={CARD_ACTION}
          >
            {copiedKey === "summary" ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-teal-300" aria-hidden="true" />
            ) : (
              <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            )}
            {copiedKey === "summary" ? "Summary Copied" : "Copy Billing Summary"}
          </button>
          <button
            type="button"
            onClick={() => onPrintSingle(record.number)}
            className="col-span-2 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3.5 text-xs font-bold whitespace-nowrap text-white transition-colors hover:bg-teal-800"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Print Verification
          </button>
        </div>
      </div>

      {/* Identity: legal name + the NPI as the card's primary key */}
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0 px-5 py-4 sm:px-6">
          <span className={FIELD_LABEL}>
            {isOrg ? "Organization · Legal Business Name" : "Individual Provider"}
          </span>
          <h3 className="mt-1 text-xl leading-tight font-extrabold tracking-tight break-words text-slate-950 sm:text-2xl">
            {record.displayName}
            {record.credential ? (
              <span className="ml-2 font-mono text-sm font-semibold tracking-normal text-slate-600">
                {record.credential}
              </span>
            ) : null}
          </h3>

          {primaryTax && (
            <p className="mt-1.5 text-sm text-slate-600">
              <span className="font-semibold text-slate-900">{primaryTax.desc}</span>{" "}
              <span className="ml-1 font-mono text-xs font-medium text-teal-800">
                {primaryTax.code}
              </span>
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-xs font-semibold text-slate-800">
              {isOrg ? (
                <Building2 className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              ) : (
                <UserRound className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              )}
              {isOrg ? "Type 2 · Organization" : "Type 1 · Individual"}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${
                isActive
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-amber-300 bg-amber-50 text-amber-900"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isActive ? "bg-emerald-600" : "bg-amber-600"
                }`}
              />
              {record.status}
            </span>
          </div>
        </div>

        <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 sm:border-t-0 sm:border-l sm:px-6 sm:py-4 sm:text-right print:bg-white">
          <span className={FIELD_LABEL}>National Provider Identifier</span>
          <span className="mt-1 block font-mono text-[28px] leading-8 font-bold tracking-[0.03em] text-slate-950 tabular-nums">
            {record.number}
          </span>
          {luhn.isValid ? (
            <span className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-teal-800">
              <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              Luhn 80840 OK · check digit {record.number.slice(-1)}
            </span>
          ) : (
            <span className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-amber-800">
              <AlertCircle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
              Luhn 80840 check failed
            </span>
          )}
        </div>
      </div>

      {/* Registry dates: hairline-ruled ledger cells */}
      <dl className="grid grid-cols-2 gap-px border-y border-slate-200 bg-slate-200 sm:grid-cols-4">
        {dateFields.map((field) => (
          <div key={field.label} className="bg-white px-5 py-2.5 sm:px-6">
            <dt className={FIELD_LABEL}>{field.label}</dt>
            <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {field.value || "—"}
            </dd>
          </div>
        ))}
      </dl>

      {/* Addresses */}
      <div className="grid grid-cols-1 gap-px bg-slate-200 sm:grid-cols-2">
        <AddressBlock
          label="Primary Practice Location"
          address={record.locationAddress}
          accent
        />
        <AddressBlock
          label="Mailing / Billing Correspondence"
          address={record.mailingAddress}
          accent={false}
        />
      </div>

      {/* Authorized Official (NPI-2) */}
      {record.authorizedOfficial && (
        <div className="border-t border-slate-200 px-5 py-3 sm:px-6">
          <span className={FIELD_LABEL}>Authorized Official · CMS NPPES Attestation</span>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm">
            <span className="font-bold text-slate-950">
              {record.authorizedOfficial.name}
            </span>
            {record.authorizedOfficial.title && (
              <span className="text-slate-600">{record.authorizedOfficial.title}</span>
            )}
            {record.authorizedOfficial.telephone && (
              <span className="font-mono text-xs text-slate-600">
                <span className="font-semibold text-slate-600">TEL</span>{" "}
                {record.authorizedOfficial.telephone}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Taxonomies table */}
      {record.taxonomies.length > 0 && (
        <div className="border-t border-slate-200">
          <h4 className={`${FIELD_LABEL} flex items-center gap-1.5 px-5 pt-3 pb-2 sm:px-6`}>
            <Stethoscope className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            NUCC Provider Taxonomies ({record.taxonomies.length})
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="border-y border-slate-200 bg-slate-50 font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600">
                <tr>
                  <th scope="col" className="py-1.5 pr-3 pl-5 sm:pl-6">Role</th>
                  <th scope="col" className="px-3 py-1.5">NUCC Code</th>
                  <th scope="col" className="px-3 py-1.5">Specialty Description</th>
                  <th scope="col" className="px-3 py-1.5">License #</th>
                  <th scope="col" className="py-1.5 pr-5 pl-3 sm:pr-6">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {record.taxonomies.map((tax, idx) => (
                  <tr key={`${tax.code}-${idx}`}>
                    <td className="py-0 pr-3 pl-5 sm:pl-6">
                      {tax.primary ? (
                        <span className="rounded border border-teal-300 bg-teal-50 px-1.5 py-0.5 text-[11px] font-bold text-teal-900">
                          Primary
                        </span>
                      ) : (
                        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                          Secondary
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-0 font-mono text-[13px] font-semibold text-teal-800">
                      <Link
                        href={`/taxonomy-codes?q=${encodeURIComponent(tax.code)}`}
                        prefetch={false}
                        className="inline-flex min-h-11 items-center underline decoration-teal-700/30 underline-offset-2 hover:decoration-teal-700 print:min-h-8"
                      >
                        {tax.code}
                      </Link>
                    </td>
                    <td className="px-3 py-0 font-medium text-slate-900">
                      {tax.desc || "—"}
                    </td>
                    <td className="px-3 py-0 font-mono text-slate-700">
                      {tax.license || "—"}
                    </td>
                    <td className="py-0 pr-5 pl-3 font-mono text-slate-700 sm:pr-6">
                      {tax.state || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Other Names / Identifiers / Endpoints when present */}
      {(record.otherNames.length > 0 ||
        record.identifiers.length > 0 ||
        record.endpoints.length > 0) && (
        <div className="grid grid-cols-1 gap-4 border-t border-slate-200 px-5 py-3.5 sm:grid-cols-2 sm:px-6">
          {record.otherNames.length > 0 && (
            <div>
              <h4 className={FIELD_LABEL}>Other Names / DBA</h4>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                {record.otherNames.map((o, idx) => (
                  <li key={idx}>
                    <span className="font-semibold text-slate-900">
                      {o.organizationName}
                    </span>
                    {o.type ? (
                      <span className="ml-1.5 text-slate-500">({o.type})</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {record.identifiers.length > 0 && (
            <div>
              <h4 className={FIELD_LABEL}>Other Identifiers · Medicaid / PTAN / Payer</h4>
              <ul className="mt-1.5 space-y-1 font-mono text-xs text-slate-700">
                {record.identifiers.slice(0, 6).map((id, idx) => (
                  <li key={idx}>
                    <span className="font-semibold text-slate-900">{id.identifier}</span>{" "}
                    <span className="font-sans text-slate-500">
                      ({id.desc || id.issuer || id.code}
                      {id.state ? ` · ${id.state}` : ""})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {record.endpoints.length > 0 && (
            <div className="sm:col-span-2">
              <h4 className={FIELD_LABEL}>Electronic Health Information Endpoints</h4>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                {record.endpoints.slice(0, 4).map((ep, idx) => (
                  <li key={idx} className="break-all font-mono">
                    <span className="mr-1.5 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase text-slate-700">
                      {ep.endpointType || "ENDPOINT"}
                    </span>
                    {ep.endpoint}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Print-only attestation footer with reviewer sign-off */}
      <div className="hidden border-t-[1.5px] border-slate-900 px-6 py-3 print:block">
        <p className="font-mono text-[10px] leading-relaxed text-slate-700">
          Source: Federal CMS NPPES Registry API v2.1 · Verified via NPIGrid
          (https://npigrid.com) on {new Date(fetchedAt).toUTCString()}
        </p>
        <div className="mt-6 grid grid-cols-[2fr_1fr] gap-8 font-mono text-[10px] tracking-wider uppercase text-slate-600">
          <span className="border-t border-slate-500 pt-1">Reviewed by (credentialing)</span>
          <span className="border-t border-slate-500 pt-1">Date</span>
        </div>
      </div>
    </article>
  );
}

function CardSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-xl border border-slate-300 bg-white"
      role="status"
      aria-label="Querying the CMS NPPES Registry"
    >
      <div className="flex min-h-11 items-center gap-2 bg-slate-900 px-5 font-mono text-[11px] font-semibold tracking-[0.1em] uppercase text-slate-300 sm:px-6">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-300" aria-hidden="true" />
        Querying CMS NPPES Registry…
      </div>
      <div className="animate-pulse space-y-3 px-5 py-5 sm:px-6">
        <div className="h-3 w-40 rounded bg-slate-200" />
        <div className="h-7 w-2/3 rounded bg-slate-200" />
        <div className="h-3 w-1/2 rounded bg-slate-100" />
        <div className="grid grid-cols-2 gap-3 pt-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-10 rounded bg-slate-100" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="h-20 rounded bg-slate-100" />
          <div className="h-20 rounded bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

const CARD_ANATOMY: ReadonlyArray<{ field: string; detail: string }> = [
  {
    field: "Check digit",
    detail: "ISO/IEC 7812 Luhn with the 80840 prefix, computed before the registry call.",
  },
  {
    field: "Enumeration",
    detail: "Active or deactivated status, Type 1 vs. Type 2 entity, and registry dates.",
  },
  {
    field: "Primary taxonomy",
    detail: "NUCC code with state license numbers, linked to the Medicare crosswalk.",
  },
  {
    field: "Addresses",
    detail: "Practice location and mailing / billing correspondence, with phone and fax.",
  },
  {
    field: "Authorized official",
    detail: "The attested signer on file for organizational (Type 2) NPIs.",
  },
  {
    field: "Copy & print",
    detail: "A paste-ready billing summary and a one-page verification sheet.",
  },
];

function AwaitingLookupCard() {
  return (
    <div className="hidden overflow-hidden rounded-xl border border-dashed border-slate-300 bg-white/70 lg:block">
      <div className="flex min-h-11 items-center justify-between gap-3 border-b border-dashed border-slate-300 px-6 font-mono text-[11px] font-semibold tracking-[0.1em] uppercase text-slate-600">
        <span className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-slate-500" aria-hidden="true" />
          Credentialing &amp; Billing Card
        </span>
        <span className="text-slate-600">Awaiting lookup</span>
      </div>
      <div className="px-6 py-5">
        <p className="text-lg font-extrabold tracking-tight text-slate-900">
          Run a lookup to issue a verification card
        </p>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-600">
          Enter a 10-digit NPI or pick a live example in the console. Each card is built
          from the federal registry response and carries:
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200">
          {CARD_ANATOMY.map((item) => (
            <div key={item.field} className="bg-white px-4 py-3">
              <dt className={FIELD_LABEL}>{item.field}</dt>
              <dd className="mt-1 text-[13px] leading-snug text-slate-700">{item.detail}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

function NpiQuerySync({
  onParams,
}: {
  onParams: (npi: string, taxonomy: string) => void;
}) {
  const searchParams = useSearchParams();
  const npi = searchParams.get("npi")?.trim() ?? "";
  const taxonomy = searchParams.get("taxonomy")?.trim() ?? "";
  const lastAppliedKey = useRef<string>("");

  useEffect(() => {
    if (!npi && !taxonomy) {
      lastAppliedKey.current = "";
      return;
    }
    const key = `${npi}|${taxonomy}`;
    if (key !== lastAppliedKey.current) {
      lastAppliedKey.current = key;
      queueMicrotask(() => {
        onParams(npi, taxonomy);
      });
    }
  }, [npi, taxonomy, onParams]);

  return null;
}

export function NpiLookupClient() {
  useWebMcpTools(npiGridWebMcpTools);
  const [mode, setMode] = useState<NpiSearchMode>("npi");
  const [filters, setFilters] = useState<NpiLookupFilters>(EMPTY_NPI_FILTERS);
  const {
    npiNumber,
    firstName,
    lastName,
    orgName,
    taxonomyDesc,
    city,
    stateCode,
    postalCode,
    enumType,
  } = filters;

  const updateFilter = <K extends keyof NpiLookupFilters>(
    key: K,
    value: NpiLookupFilters[K]
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<NpiSearchResponse | null>(null);
  const [printNpi, setPrintNpi] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const printTimerRef = useRef<number | null>(null);
  const tabRefs = useRef<Record<NpiSearchMode, HTMLButtonElement | null>>({
    npi: null,
    individual: null,
    organization: null,
    specialty: null,
  });

  const liveLuhn = useMemo(() => {
    if (!npiNumber.trim()) return null;
    return validateNpi(npiNumber);
  }, [npiNumber]);

  const executeSearch = useCallback(async (payload: Record<string, unknown>) => {
    setLoading(true);
    setError(null);
    setPrintNpi(null);
    try {
      const res = await fetch("/api/npi/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as NpiSearchResponse & { error?: string };
      if (!res.ok) {
        setError(json.error || `Lookup failed (HTTP ${res.status}).`);
        setResponse(null);
        return;
      }
      setResponse(json);
    } catch {
      setError("Network error contacting NPI Registry proxy. Please retry.");
      setResponse(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleUrlParams = useCallback(
    (npi: string, taxonomy: string) => {
      if (/^\d{10}$/.test(npi)) {
        setMode("npi");
        setFilters({ ...EMPTY_NPI_FILTERS, npiNumber: npi });
        void executeSearch({ number: npi, limit: 10 });
      } else if (taxonomy) {
        setMode("specialty");
        setFilters({ ...EMPTY_NPI_FILTERS, taxonomyDesc: taxonomy });
        void executeSearch({ taxonomy_description: taxonomy, limit: 15 });
      }
    },
    [executeSearch]
  );

  const handleModeChange = (nextMode: NpiSearchMode) => {
    setMode(nextMode);
    setFilters((prev) => resetHiddenFiltersForMode(nextMode, prev));
    setError(null);
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % SEARCH_MODES.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + SEARCH_MODES.length) % SEARCH_MODES.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = SEARCH_MODES.length - 1;
    }
    if (nextIndex === null) return;
    e.preventDefault();
    const nextMode = SEARCH_MODES[nextIndex].id;
    handleModeChange(nextMode);
    tabRefs.current[nextMode]?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = buildNpiSearchPayload(mode, filters);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    void executeSearch(result.payload);
  };

  const handleQuickExample = (example: (typeof QUICK_EXAMPLES)[number]) => {
    setMode(example.mode);
    setFilters({
      ...EMPTY_NPI_FILTERS,
      npiNumber: example.payload.number ?? "",
      orgName: example.payload.organization_name ?? "",
      stateCode: example.payload.state ?? "",
    });
    void executeSearch({ ...example.payload, limit: 10 });
  };

  useEffect(() => {
    const clearPrintSelection = () => setPrintNpi(null);
    window.addEventListener("afterprint", clearPrintSelection);
    const mql =
      typeof window.matchMedia === "function" ? window.matchMedia("print") : null;
    const handleMediaChange = (e: MediaQueryListEvent) => {
      if (!e.matches) clearPrintSelection();
    };
    mql?.addEventListener?.("change", handleMediaChange);
    return () => {
      window.removeEventListener("afterprint", clearPrintSelection);
      mql?.removeEventListener?.("change", handleMediaChange);
      if (printTimerRef.current !== null) {
        window.clearTimeout(printTimerRef.current);
      }
    };
  }, []);

  const handlePrintSingle = (npi: string) => {
    setPrintNpi(npi);
    if (printTimerRef.current !== null) {
      window.clearTimeout(printTimerRef.current);
    }
    printTimerRef.current = window.setTimeout(() => {
      printTimerRef.current = null;
      window.print();
    }, 60);
  };

  const visibleResults = useMemo(() => {
    if (!response) return [];
    return response.results;
  }, [response]);

  // On stacked (tablet / phone) layouts the result lands below the console, so bring it
  // into view. On the two-column desk it is already beside the console and nothing moves.
  useEffect(() => {
    if (!response && !error) return;
    const node = resultsRef.current;
    if (!node) return;
    const frame = requestAnimationFrame(() => {
      const top = node.getBoundingClientRect().top;
      if (top > window.innerHeight * 0.5 || top < 0) {
        node.scrollIntoView({ block: "start" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [response, error]);

  const stateSelect = (id: string) => (
    <select
      id={id}
      value={stateCode}
      onChange={(e) => updateFilter("stateCode", e.target.value)}
      className={`${INPUT} bg-white`}
    >
      <option value="">All States</option>
      {US_STATES.map((s) => (
        <option key={s.code} value={s.code}>
          {s.code} — {s.name}
        </option>
      ))}
    </select>
  );

  const submitButton = (label: string) => (
    <button
      type="submit"
      disabled={loading}
      className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-teal-800 disabled:opacity-60 sm:w-auto lg:w-full"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Search className="h-4 w-4" aria-hidden="true" />
      )}
      {label}
    </button>
  );

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[376px_minmax(0,1fr)] lg:items-start lg:gap-6 print:block">
      <Suspense fallback={null}>
        <NpiQuerySync onParams={handleUrlParams} />
      </Suspense>
      {/* Lookup Console */}
      <div className="no-print overflow-hidden rounded-xl border border-slate-300 bg-white shadow-xs lg:sticky lg:top-[84px]">
        <div className="flex min-h-11 items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 font-mono text-[11px] font-semibold tracking-[0.1em] uppercase text-slate-700 sm:px-5">
          <span>Lookup Console</span>
          <span className="inline-flex items-center gap-1.5 text-teal-800">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-600" aria-hidden="true" />
            NPPES v2.1 Live
          </span>
        </div>

        <div className="p-4 sm:p-5">
          {/* Search Mode Tabs */}
          <div
            className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 sm:grid-cols-4 lg:grid-cols-2"
            role="tablist"
            aria-label="NPI Lookup search mode"
          >
            {SEARCH_MODES.map((tab, idx) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  id={`npi-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  tabIndex={active ? 0 : -1}
                  aria-selected={active}
                  aria-controls={`npi-tabpanel-${tab.id}`}
                  aria-label={tab.full}
                  title={tab.full}
                  onClick={() => handleModeChange(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md px-2 text-[13px] font-semibold transition-colors ${
                    active
                      ? "bg-white text-slate-950 shadow-xs ring-1 ring-slate-300"
                      : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? "text-teal-700" : "text-slate-500"}`}
                    aria-hidden="true"
                  />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            id={`npi-tabpanel-${mode}`}
            role="tabpanel"
            aria-labelledby={`npi-tab-${mode}`}
          >
            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {mode === "npi" && (
                <div>
                  <label htmlFor="npi-number-input" className={LABEL}>
                    10-Digit National Provider Identifier
                  </label>
                  <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row lg:flex-col">
                    <input
                      id="npi-number-input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="e.g. 1881018208"
                      value={npiNumber}
                      onChange={(e) => updateFilter("npiNumber", e.target.value)}
                      className="min-h-12 w-full min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-lg font-semibold tracking-[0.06em] text-slate-950 tabular-nums placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                    />
                    {submitButton("Lookup Live NPPES")}
                  </div>

                  {/* Instant client-side Luhn 80840 Check-Digit Feedback */}
                  {liveLuhn && (
                    <div
                      className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                        liveLuhn.isValid
                          ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                          : "border-amber-300 bg-amber-50 text-amber-900"
                      }`}
                    >
                      <div className="flex items-center gap-2 font-medium">
                        {liveLuhn.isValid ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                        )}
                        <span>
                          Luhn <span className="font-mono">80840</span> check:{" "}
                          <strong>{formatNpiReason(liveLuhn)}</strong>
                        </span>
                      </div>
                      {liveLuhn.suggestedNpi && (
                        <button
                          type="button"
                          onClick={() => updateFilter("npiNumber", liveLuhn.suggestedNpi!)}
                          className="inline-flex min-h-11 items-center rounded-md bg-white px-3 font-mono text-xs font-bold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100"
                        >
                          Use {liveLuhn.suggestedNpi}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {mode === "individual" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ind-first" className={LABEL}>
                      First Name
                    </label>
                    <input
                      id="ind-first"
                      type="text"
                      placeholder="e.g. Omar"
                      value={firstName}
                      onChange={(e) => updateFilter("firstName", e.target.value)}
                      className={INPUT}
                    />
                  </div>
                  <div>
                    <label htmlFor="ind-last" className={LABEL}>
                      Last Name
                    </label>
                    <input
                      id="ind-last"
                      type="text"
                      placeholder="e.g. Smith"
                      value={lastName}
                      onChange={(e) => updateFilter("lastName", e.target.value)}
                      className={INPUT}
                    />
                  </div>
                  <div className="col-span-2">
                    <label htmlFor="ind-tax" className={LABEL}>
                      Specialty / Taxonomy
                    </label>
                    <input
                      id="ind-tax"
                      type="text"
                      placeholder="e.g. Internal Medicine"
                      value={taxonomyDesc}
                      onChange={(e) => updateFilter("taxonomyDesc", e.target.value)}
                      className={INPUT}
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 lg:col-span-2">
                    <label htmlFor="ind-city" className={LABEL}>
                      City
                    </label>
                    <input
                      id="ind-city"
                      type="text"
                      placeholder="e.g. Rochester"
                      value={city}
                      onChange={(e) => updateFilter("city", e.target.value)}
                      className={INPUT}
                    />
                  </div>
                  <div>
                    <label htmlFor="ind-state" className={LABEL}>
                      State
                    </label>
                    {stateSelect("ind-state")}
                  </div>
                  <div>
                    <label htmlFor="ind-zip" className={LABEL}>
                      ZIP Code
                    </label>
                    <input
                      id="ind-zip"
                      type="text"
                      inputMode="numeric"
                      placeholder="e.g. 55905"
                      value={postalCode}
                      onChange={(e) => updateFilter("postalCode", e.target.value)}
                      className={`${INPUT} font-mono`}
                    />
                  </div>
                </div>
              )}

              {mode === "organization" && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label htmlFor="org-name" className={LABEL}>
                      Organization / Legal Business Name
                    </label>
                    <input
                      id="org-name"
                      type="text"
                      placeholder="e.g. Mayo Clinic or Cleveland Clinic"
                      value={orgName}
                      onChange={(e) => updateFilter("orgName", e.target.value)}
                      className={INPUT}
                    />
                  </div>
                  <div>
                    <label htmlFor="org-city" className={LABEL}>
                      City
                    </label>
                    <input
                      id="org-city"
                      type="text"
                      placeholder="e.g. Rochester"
                      value={city}
                      onChange={(e) => updateFilter("city", e.target.value)}
                      className={INPUT}
                    />
                  </div>
                  <div>
                    <label htmlFor="org-state" className={LABEL}>
                      State
                    </label>
                    {stateSelect("org-state")}
                  </div>
                </div>
              )}

              {mode === "specialty" && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label htmlFor="spec-tax" className={LABEL}>
                      Specialty / Taxonomy Description
                    </label>
                    <input
                      id="spec-tax"
                      type="text"
                      placeholder="e.g. Cardiovascular Disease, Hospital"
                      value={taxonomyDesc}
                      onChange={(e) => updateFilter("taxonomyDesc", e.target.value)}
                      className={INPUT}
                    />
                  </div>
                  <div>
                    <label htmlFor="spec-city" className={LABEL}>
                      City
                    </label>
                    <input
                      id="spec-city"
                      type="text"
                      placeholder="e.g. Boston"
                      value={city}
                      onChange={(e) => updateFilter("city", e.target.value)}
                      className={INPUT}
                    />
                  </div>
                  <div>
                    <label htmlFor="spec-state" className={LABEL}>
                      State
                    </label>
                    {stateSelect("spec-state")}
                  </div>
                  <div className="col-span-2">
                    <label htmlFor="spec-type" className={LABEL}>
                      Entity Type
                    </label>
                    <select
                      id="spec-type"
                      value={enumType}
                      onChange={(e) =>
                        updateFilter("enumType", e.target.value as "" | "NPI-1" | "NPI-2")
                      }
                      className={`${INPUT} bg-white`}
                    >
                      <option value="">Both Type 1 &amp; Type 2</option>
                      <option value="NPI-1">Type 1 — Individual</option>
                      <option value="NPI-2">Type 2 — Organization</option>
                    </select>
                  </div>
                </div>
              )}

              {mode !== "npi" && (
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-stretch">
                  {submitButton("Search CMS NPPES Registry")}
                  <p className="text-xs leading-relaxed text-slate-500 sm:order-first sm:max-w-sm lg:order-none">
                    Queries the public CMS NPPES v2.1 API — zero patient data transmitted.
                  </p>
                </div>
              )}
            </form>
          </div>
        </div>

        {/* Quick Live Verification Presets */}
        <div className="border-t border-slate-200 bg-slate-50/60 px-4 py-3 sm:px-5">
          <span className={LABEL}>Quick live examples</span>
          <div className="mt-2 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-1">
            {QUICK_EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => handleQuickExample(ex)}
                className="group flex min-h-11 items-center justify-between gap-3 bg-white px-3 text-left text-xs transition-colors hover:bg-teal-50"
              >
                <span className="font-mono text-[13px] font-semibold text-slate-950 tabular-nums">
                  {ex.label}
                </span>
                <span className="flex min-w-0 items-center gap-1.5 text-slate-500 group-hover:text-teal-900">
                  <span className="truncate">{ex.sublabel}</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700"
                    aria-hidden="true"
                  />
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results column */}
      <div ref={resultsRef} className="min-w-0 scroll-mt-20 space-y-3">
        {/* Error State */}
        {error && (
          <div
            role="alert"
            className="no-print flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3.5 text-sm text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
            <div>
              <p className="font-bold">Registry Lookup Notice</p>
              <p className="mt-0.5 text-rose-800">{error}</p>
            </div>
          </div>
        )}

        {loading && !response && <CardSkeleton />}

        {!loading && !response && !error && <AwaitingLookupCard />}

        {/* Results List */}
        {response && (
          <section
            aria-live="polite"
            aria-busy={loading}
            className={`space-y-3 transition-opacity ${loading ? "opacity-50" : ""}`}
          >
            <div className="no-print flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 font-mono text-[11px] text-slate-600">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-600" aria-hidden="true" />
                  {response.resultCount}{" "}
                  {response.resultCount === 1 ? "provider record" : "provider records"}{" "}
                  returned
                </span>
                <span className="hidden text-slate-500 sm:inline" aria-hidden="true">/</span>
                <span>{response.source}</span>
                {response.cached && (
                  <span className="rounded border border-slate-300 bg-white px-1.5 py-px text-[10px] font-semibold text-slate-600">
                    EDGE CACHE
                  </span>
                )}
              </div>
              <span className="text-slate-600">
                Queried {formatVerifiedStamp(response.fetchedAt)}
              </span>
            </div>

            {visibleResults.length === 0 ? (
              <div className="rounded-xl border border-slate-300 bg-white p-8 text-center">
                <p className="text-base font-bold text-slate-900">
                  No matching NPI records found in CMS NPPES
                </p>
                <p className="mt-1.5 text-sm text-slate-600">
                  Check spelling, broaden your state or city filter, or verify the 10-digit
                  check digit in our{" "}
                  <Link
                    href="/npi-luhn-validator"
                    prefetch={false}
                    className="tap-inline font-semibold text-teal-800 underline decoration-teal-700/40 underline-offset-2 hover:decoration-teal-700"
                  >
                    Bulk NPI Validator
                  </Link>
                  .
                </p>
              </div>
            ) : (
              <div className="space-y-4 print:space-y-0">
                {visibleResults.map((record) => {
                  const hideInPrint = printNpi !== null && printNpi !== record.number;
                  return (
                    <div
                      key={record.number}
                      className={hideInPrint ? "no-print" : "print-card-slot"}
                    >
                      <ProviderCredentialingCard
                        record={record}
                        fetchedAt={response.fetchedAt}
                        isSelectedForPrint={printNpi === record.number}
                        onPrintSingle={handlePrintSingle}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
