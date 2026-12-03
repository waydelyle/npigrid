"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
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
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { US_STATES } from "@/data/us-states";
import { formatNpiReason, validateNpi } from "@/lib/npi-luhn";
import type {
  NpiSearchResponse,
  NppesAddress,
  NppesProviderRecord,
} from "@/lib/nppes-types";

type SearchMode = "npi" | "individual" | "organization" | "specialty";

const QUICK_EXAMPLES: ReadonlyArray<{
  label: string;
  sublabel: string;
  mode: SearchMode;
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

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard permission denials
    }
  };

  return (
    <article
      className={`print-card rounded-2xl border bg-white shadow-xs transition-shadow hover:shadow-sm ${
        isSelectedForPrint
          ? "border-teal-600 ring-1 ring-teal-500/30"
          : "border-slate-200/90"
      }`}
    >
      {/* Top credentialing header bar */}
      <div className="flex flex-col gap-4 border-b border-slate-200/80 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1 font-mono text-sm font-bold tracking-wide text-white tabular-nums">
              {record.number}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                record.enumerationType === "NPI-2"
                  ? "bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200"
                  : "bg-sky-50 text-sky-800 ring-1 ring-sky-200"
              }`}
            >
              {record.enumerationType === "NPI-2" ? (
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {record.enumerationType === "NPI-2"
                ? "Type 2 · Organization"
                : "Type 1 · Individual"}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                record.status === "Active"
                  ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                  : "bg-amber-50 text-amber-900 ring-1 ring-amber-200"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  record.status === "Active" ? "bg-emerald-600" : "bg-amber-600"
                }`}
              />
              {record.status}
            </span>
            {luhn.isValid && (
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200">
                <CheckCircle2 className="h-3 w-3 text-teal-700" aria-hidden="true" />
                Luhn 80840 OK
              </span>
            )}
          </div>

          <h3 className="mt-2.5 text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
            {record.displayName}
            {record.credential ? (
              <span className="ml-2 font-mono text-sm font-semibold text-slate-600">
                {record.credential}
              </span>
            ) : null}
          </h3>

          {primaryTax && (
            <p className="mt-1 text-sm text-slate-600">
              Primary Specialty:{" "}
              <span className="font-semibold text-slate-800">{primaryTax.desc}</span>{" "}
              <span className="font-mono text-xs text-teal-800">({primaryTax.code})</span>
            </p>
          )}
        </div>

        {/* Action buttons */}
        <div className="no-print flex flex-wrap items-center gap-2 sm:shrink-0">
          <button
            type="button"
            onClick={() => handleCopy("npi", record.number)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {copiedKey === "npi" ? (
              <Check className="h-3.5 w-3.5 text-teal-700" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-500" />
            )}
            {copiedKey === "npi" ? "Copied NPI" : "Copy NPI"}
          </button>
          <button
            type="button"
            onClick={() => handleCopy("summary", buildBillingSummaryText(record))}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 text-xs font-semibold text-teal-900 hover:bg-teal-100"
          >
            {copiedKey === "summary" ? (
              <Check className="h-3.5 w-3.5 text-teal-700" />
            ) : (
              <FileCheck2 className="h-3.5 w-3.5 text-teal-700" />
            )}
            {copiedKey === "summary" ? "Summary Copied" : "Copy Billing Summary"}
          </button>
          <button
            type="button"
            onClick={() => onPrintSingle(record.number)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print Verification
          </button>
        </div>
      </div>

      {/* Metadata dates strip */}
      <div className="grid grid-cols-2 gap-3 border-b border-slate-100 px-5 py-3 text-xs sm:grid-cols-4 sm:px-6">
        <div>
          <span className="block text-[11px] font-semibold tracking-wider uppercase text-slate-500">
            Enumeration Date
          </span>
          <span className="mt-0.5 block font-mono font-semibold text-slate-900 tabular-nums">
            {record.enumerationDate || "—"}
          </span>
        </div>
        <div>
          <span className="block text-[11px] font-semibold tracking-wider uppercase text-slate-500">
            Last Updated
          </span>
          <span className="mt-0.5 block font-mono font-semibold text-slate-900 tabular-nums">
            {record.lastUpdated || "—"}
          </span>
        </div>
        <div>
          <span className="block text-[11px] font-semibold tracking-wider uppercase text-slate-500">
            Certification Date
          </span>
          <span className="mt-0.5 block font-mono font-semibold text-slate-900 tabular-nums">
            {record.certificationDate || "—"}
          </span>
        </div>
        <div>
          <span className="block text-[11px] font-semibold tracking-wider uppercase text-slate-500">
            {record.enumerationType === "NPI-2" ? "Org Subpart" : "Sole Proprietor"}
          </span>
          <span className="mt-0.5 block font-mono font-semibold text-slate-900">
            {record.enumerationType === "NPI-2"
              ? record.organizationalSubpart || "—"
              : record.soleProprietor || "—"}
          </span>
        </div>
      </div>

      {/* Addresses & Authorized Official */}
      <div className="grid grid-cols-1 gap-4 px-5 py-4 sm:grid-cols-2 sm:px-6">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase text-slate-700">
            <MapPin className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            Primary Practice Location
          </div>
          <div className="mt-2 space-y-0.5 text-sm text-slate-800">
            {formatAddressLines(record.locationAddress).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
          {record.locationAddress &&
            (record.locationAddress.telephone || record.locationAddress.fax) && (
              <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-slate-600">
                {record.locationAddress.telephone && (
                  <span>Tel: {record.locationAddress.telephone}</span>
                )}
                {record.locationAddress.fax && (
                  <span>Fax: {record.locationAddress.fax}</span>
                )}
              </div>
            )}
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase text-slate-700">
            <MapPin className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            Mailing / Billing Correspondence Address
          </div>
          <div className="mt-2 space-y-0.5 text-sm text-slate-800">
            {formatAddressLines(record.mailingAddress).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
          {record.mailingAddress &&
            (record.mailingAddress.telephone || record.mailingAddress.fax) && (
              <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-slate-600">
                {record.mailingAddress.telephone && (
                  <span>Tel: {record.mailingAddress.telephone}</span>
                )}
                {record.mailingAddress.fax && (
                  <span>Fax: {record.mailingAddress.fax}</span>
                )}
              </div>
            )}
        </div>
      </div>

      {/* Authorized Official (NPI-2) */}
      {record.authorizedOfficial && (
        <div className="mx-5 mb-4 rounded-xl border border-slate-200/80 bg-white px-4 py-3 sm:mx-6">
          <span className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
            Authorized Official (CMS NPPES Attestation)
          </span>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
            <span className="font-bold text-slate-900">
              {record.authorizedOfficial.name}
            </span>
            {record.authorizedOfficial.title && (
              <span className="text-slate-600">{record.authorizedOfficial.title}</span>
            )}
            {record.authorizedOfficial.telephone && (
              <span className="font-mono text-xs text-slate-600">
                {record.authorizedOfficial.telephone}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Taxonomies table */}
      {record.taxonomies.length > 0 && (
        <div className="border-t border-slate-100 px-5 py-4 sm:px-6">
          <div className="mb-2.5 flex items-center justify-between">
            <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase text-slate-700">
              <Stethoscope className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              NUCC Provider Taxonomies ({record.taxonomies.length})
            </h4>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200/80">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">NUCC Code</th>
                  <th className="px-3 py-2">Specialty Description</th>
                  <th className="px-3 py-2">License #</th>
                  <th className="px-3 py-2">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {record.taxonomies.map((tax, idx) => (
                  <tr key={`${tax.code}-${idx}`} className="bg-white">
                    <td className="px-3 py-2">
                      {tax.primary ? (
                        <span className="rounded bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-900">
                          Primary
                        </span>
                      ) : (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          Secondary
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono font-semibold text-teal-800">
                      <Link
                        href={`/taxonomy-codes?q=${encodeURIComponent(tax.code)}`}
                        className="hover:underline"
                      >
                        {tax.code}
                      </Link>
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-800">
                      {tax.desc || "—"}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700">
                      {tax.license || "—"}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700">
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
        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 px-5 py-4 sm:grid-cols-2 sm:px-6">
          {record.otherNames.length > 0 && (
            <div>
              <h4 className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
                Other Names / DBA
              </h4>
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
              <h4 className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
                Other Identifiers (Medicaid / PTAN / Payer)
              </h4>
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
              <h4 className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
                Electronic Health Information Endpoints
              </h4>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                {record.endpoints.slice(0, 4).map((ep, idx) => (
                  <li key={idx} className="break-all font-mono">
                    <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase text-slate-700">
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

      {/* Print-only attestation footer */}
      <div className="hidden border-t border-slate-200 px-6 py-3 text-[11px] text-slate-600 print:block">
        Source: Federal CMS NPPES Registry API v2.1 · Verified via NPIGrid (https://npigrid.com)
        on {new Date(fetchedAt).toUTCString()}
      </div>
    </article>
  );
}

export function NpiLookupClient() {
  const searchParams = useSearchParams();
  const initialNpi = searchParams.get("npi")?.trim() ?? "";
  const initialTax = searchParams.get("taxonomy")?.trim() ?? "";
  const hasInitialNpi = /^\d{10}$/.test(initialNpi);
  const [mode, setMode] = useState<SearchMode>(() =>
    hasInitialNpi ? "npi" : initialTax ? "specialty" : "npi"
  );
  const [npiNumber, setNpiNumber] = useState(() => (hasInitialNpi ? initialNpi : ""));
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [taxonomyDesc, setTaxonomyDesc] = useState(() => (!hasInitialNpi ? initialTax : ""));
  const [city, setCity] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [enumType, setEnumType] = useState<"" | "NPI-1" | "NPI-2">("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<NpiSearchResponse | null>(null);
  const [printNpi, setPrintNpi] = useState<string | null>(null);
  const initializedFromUrl = useRef(false);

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

  // Trigger live lookup once if URL includes ?npi=... or ?taxonomy=...
  useEffect(() => {
    if (initializedFromUrl.current) return;
    if (hasInitialNpi) {
      initializedFromUrl.current = true;
      queueMicrotask(() => {
        void executeSearch({ number: initialNpi, limit: 10 });
      });
    } else if (initialTax) {
      initializedFromUrl.current = true;
      queueMicrotask(() => {
        void executeSearch({ taxonomy_description: initialTax, limit: 15 });
      });
    }
  }, [hasInitialNpi, initialNpi, initialTax, executeSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = { limit: 15 };

    if (mode === "npi") {
      const cleaned = npiNumber.replace(/[\s-]+/g, "");
      if (!/^\d{10}$/.test(cleaned)) {
        setError("Enter a valid 10-digit NPI number.");
        return;
      }
      payload.number = cleaned;
    } else if (mode === "individual") {
      payload.enumeration_type = "NPI-1";
      if (firstName.trim()) payload.first_name = firstName.trim();
      if (lastName.trim()) payload.last_name = lastName.trim();
      if (taxonomyDesc.trim()) payload.taxonomy_description = taxonomyDesc.trim();
      if (city.trim()) payload.city = city.trim();
      if (stateCode) payload.state = stateCode;
      if (postalCode.trim()) payload.postal_code = postalCode.trim();
    } else if (mode === "organization") {
      payload.enumeration_type = "NPI-2";
      if (orgName.trim()) payload.organization_name = orgName.trim();
      if (taxonomyDesc.trim()) payload.taxonomy_description = taxonomyDesc.trim();
      if (city.trim()) payload.city = city.trim();
      if (stateCode) payload.state = stateCode;
      if (postalCode.trim()) payload.postal_code = postalCode.trim();
    } else {
      if (enumType) payload.enumeration_type = enumType;
      if (taxonomyDesc.trim()) payload.taxonomy_description = taxonomyDesc.trim();
      if (city.trim()) payload.city = city.trim();
      if (stateCode) payload.state = stateCode;
      if (postalCode.trim()) payload.postal_code = postalCode.trim();
    }

    void executeSearch(payload);
  };

  const handleQuickExample = (example: (typeof QUICK_EXAMPLES)[number]) => {
    setMode(example.mode);
    setNpiNumber(example.payload.number ?? "");
    setOrgName(example.payload.organization_name ?? "");
    setStateCode(example.payload.state ?? "");
    setFirstName("");
    setLastName("");
    setCity("");
    setPostalCode("");
    setTaxonomyDesc("");
    void executeSearch({ ...example.payload, limit: 10 });
  };

  const handlePrintSingle = (npi: string) => {
    setPrintNpi(npi);
    setTimeout(() => {
      window.print();
    }, 60);
  };

  const visibleResults = useMemo(() => {
    if (!response) return [];
    return response.results;
  }, [response]);

  return (
    <div className="space-y-6">
      {/* Search Console Card */}
      <div className="no-print rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
        {/* Search Mode Tabs */}
        <div
          className="flex flex-wrap gap-2 border-b border-slate-200 pb-4"
          role="tablist"
          aria-label="NPI Lookup search mode"
        >
          {(
            [
              { id: "npi", label: "10-Digit NPI", icon: FileCheck2 },
              { id: "individual", label: "Individual (Type 1)", icon: UserRound },
              { id: "organization", label: "Organization (Type 2)", icon: Building2 },
              { id: "specialty", label: "Specialty & Location", icon: Stethoscope },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setMode(tab.id);
                  setError(null);
                }}
                className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-slate-900 text-white shadow-xs"
                    : "border border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === "npi" && (
            <div>
              <label
                htmlFor="npi-number-input"
                className="block text-xs font-bold tracking-wider uppercase text-slate-700"
              >
                10-Digit National Provider Identifier (NPI)
              </label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <input
                    id="npi-number-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="e.g. 1881018208 or 1922090554"
                    value={npiNumber}
                    onChange={(e) => setNpiNumber(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 font-mono text-base font-semibold tracking-wider text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 text-sm font-bold text-white shadow-xs transition-colors hover:bg-teal-800 disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  Lookup Live NPPES
                </button>
              </div>

              {/* Instant client-side Luhn 80840 Check-Digit Feedback */}
              {liveLuhn && (
                <div
                  className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                    liveLuhn.isValid
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-amber-200 bg-amber-50 text-amber-900"
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium">
                    {liveLuhn.isValid ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
                    )}
                    <span>
                      Instant Luhn 80840 Check:{" "}
                      <strong>{formatNpiReason(liveLuhn)}</strong>
                    </span>
                  </div>
                  {liveLuhn.suggestedNpi && (
                    <button
                      type="button"
                      onClick={() => setNpiNumber(liveLuhn.suggestedNpi!)}
                      className="inline-flex min-h-9 items-center rounded-md bg-white px-2.5 font-mono text-xs font-bold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100"
                    >
                      Use {liveLuhn.suggestedNpi}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {mode === "individual" && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label
                  htmlFor="ind-first"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  First Name
                </label>
                <input
                  id="ind-first"
                  type="text"
                  placeholder="e.g. Omar"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="ind-last"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  Last Name
                </label>
                <input
                  id="ind-last"
                  type="text"
                  placeholder="e.g. Smith"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="ind-tax"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  Specialty / Taxonomy
                </label>
                <input
                  id="ind-tax"
                  type="text"
                  placeholder="e.g. Internal Medicine"
                  value={taxonomyDesc}
                  onChange={(e) => setTaxonomyDesc(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="ind-city"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  City
                </label>
                <input
                  id="ind-city"
                  type="text"
                  placeholder="e.g. Rochester"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="ind-state"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  State
                </label>
                <select
                  id="ind-state"
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                >
                  <option value="">All States</option>
                  {US_STATES.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="ind-zip"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  ZIP Code
                </label>
                <input
                  id="ind-zip"
                  type="text"
                  inputMode="numeric"
                  placeholder="e.g. 55905"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
            </div>
          )}

          {mode === "organization" && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="org-name"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  Organization / Legal Business Name
                </label>
                <input
                  id="org-name"
                  type="text"
                  placeholder="e.g. Mayo Clinic or Cleveland Clinic"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="org-city"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  City
                </label>
                <input
                  id="org-city"
                  type="text"
                  placeholder="e.g. Rochester"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="org-state"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  State
                </label>
                <select
                  id="org-state"
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                >
                  <option value="">All States</option>
                  {US_STATES.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {mode === "specialty" && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="spec-tax"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  Specialty / Taxonomy Description
                </label>
                <input
                  id="spec-tax"
                  type="text"
                  placeholder="e.g. Cardiovascular Disease, Hospital, Family Medicine"
                  value={taxonomyDesc}
                  onChange={(e) => setTaxonomyDesc(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="spec-city"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  City
                </label>
                <input
                  id="spec-city"
                  type="text"
                  placeholder="e.g. Boston"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="spec-state"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  State
                </label>
                <select
                  id="spec-state"
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                >
                  <option value="">All States</option>
                  {US_STATES.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="spec-type"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  Entity Type
                </label>
                <select
                  id="spec-type"
                  value={enumType}
                  onChange={(e) =>
                    setEnumType(e.target.value as "" | "NPI-1" | "NPI-2")
                  }
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                >
                  <option value="">Both Type 1 &amp; Type 2</option>
                  <option value="NPI-1">Type 1 — Individual</option>
                  <option value="NPI-2">Type 2 — Organization</option>
                </select>
              </div>
            </div>
          )}

          {mode !== "npi" && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-500">
                Queries official public CMS NPPES v2.1 API directly — zero patient data transmitted.
              </p>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-teal-700 px-6 text-sm font-bold text-white shadow-xs transition-colors hover:bg-teal-800 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Search CMS NPPES Registry
              </button>
            </div>
          )}
        </form>

        {/* Quick Live Verification Presets */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <span className="text-xs font-semibold text-slate-500">
            Quick live examples:
          </span>
          {QUICK_EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => handleQuickExample(ex)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900"
            >
              <span className="font-mono font-bold text-slate-900">{ex.label}</span>
              <span className="text-slate-500">· {ex.sublabel}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="no-print flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
          <div>
            <p className="font-bold">Registry Lookup Notice</p>
            <p className="mt-0.5 text-rose-800">{error}</p>
          </div>
        </div>
      )}

      {/* Results List */}
      {response && (
        <section aria-live="polite" className="space-y-4">
          <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-700">
              <ShieldCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span className="font-bold text-slate-900">
                {response.resultCount}{" "}
                {response.resultCount === 1 ? "provider record" : "provider records"} returned
              </span>
              <span className="text-slate-400">·</span>
              <span className="font-mono text-slate-600">{response.source}</span>
              {response.cached && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                  EDGE CACHE
                </span>
              )}
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              Queried {new Date(response.fetchedAt).toLocaleTimeString()}
            </span>
          </div>

          {visibleResults.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-base font-bold text-slate-900">
                No matching NPI records found in CMS NPPES
              </p>
              <p className="mt-1.5 text-sm text-slate-600">
                Check spelling, broaden your state or city filter, or verify the 10-digit
                check digit in our{" "}
                <Link
                  href="/npi-luhn-validator"
                  className="font-semibold text-teal-800 underline"
                >
                  Bulk NPI Validator
                </Link>
                .
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleResults.map((record) => {
                const hideInPrint = printNpi !== null && printNpi !== record.number;
                return (
                  <div key={record.number} className={hideInPrint ? "no-print" : ""}>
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
  );
}
