"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Copy, ExternalLink, Search, X } from "lucide-react";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  TAXONOMY_CODES,
  TAXONOMY_GROUPINGS,
  type TaxonomyEntityEligibility,
} from "@/data/taxonomy-codes";

function TaxonomyQuerySync({ onQuery }: { onQuery: (q: string) => void }) {
  const searchParams = useSearchParams();
  const q = searchParams.get("q");
  const lastApplied = useRef<string | null>(null);

  useEffect(() => {
    if (q !== null && q !== lastApplied.current) {
      lastApplied.current = q;
      queueMicrotask(() => {
        onQuery(q);
      });
    }
  }, [q, onQuery]);

  return null;
}

export function TaxonomyDirectoryClient() {
  const [query, setQuery] = useState("");
  const [grouping, setGrouping] = useState("");
  const [eligibility, setEligibility] = useState<"" | TaxonomyEntityEligibility>("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleUrlQuery = useCallback((q: string) => {
    setQuery(q);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TAXONOMY_CODES.filter((item) => {
      if (grouping && item.grouping !== grouping) return false;
      if (eligibility && item.entityEligibility !== eligibility) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.grouping.toLowerCase().includes(q) ||
        item.classification.toLowerCase().includes(q) ||
        (item.specialization?.toLowerCase().includes(q) ?? false) ||
        (item.medicareSpecialtyCode?.toLowerCase().includes(q) ?? false) ||
        (item.medicareSpecialtyDesc?.toLowerCase().includes(q) ?? false) ||
        item.notes.toLowerCase().includes(q)
      );
    });
  }, [query, grouping, eligibility]);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <Suspense fallback={null}>
        <TaxonomyQuerySync onQuery={handleUrlQuery} />
      </Suspense>
      {/* Filter Controls */}
      <div className="rounded-xl border border-slate-300/90 bg-white p-5 shadow-xs sm:p-6">
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
          <div className="md:col-span-5">
            <label
              htmlFor="taxonomy-search"
              className="block font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600"
            >
              Search Code, Specialty, or Medicare Crosswalk
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="taxonomy-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. 207R00000X, Cardiology, Hospital, 50, FQHC"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-11 text-sm text-slate-900 focus:border-teal-700 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="taxonomy-grouping"
              className="block font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600"
            >
              NUCC Grouping
            </label>
            <select
              id="taxonomy-grouping"
              value={grouping}
              onChange={(e) => setGrouping(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
            >
              <option value="">All Groupings ({TAXONOMY_GROUPINGS.length})</option>
              {TAXONOMY_GROUPINGS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="taxonomy-entity"
              className="block font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600"
            >
              NPI Entity Eligibility
            </label>
            <select
              id="taxonomy-entity"
              value={eligibility}
              onChange={(e) =>
                setEligibility(e.target.value as "" | TaxonomyEntityEligibility)
              }
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
            >
              <option value="">All Entity Types</option>
              <option value="NPI-1">Type 1 — Individual</option>
              <option value="NPI-2">Type 2 — Organization</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <span>
            Showing <strong className="font-mono text-slate-950">{filtered.length}</strong> of{" "}
            <strong className="font-mono text-slate-950">{TAXONOMY_CODES.length}</strong>{" "}
            high-volume NUCC provider taxonomy codes
          </span>
          {(query || grouping || eligibility) && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setGrouping("");
                setEligibility("");
              }}
              className="inline-flex min-h-11 items-center rounded-lg px-2.5 font-semibold text-teal-800 hover:bg-teal-50"
            >
              Reset all filters
            </button>
          )}
        </div>
      </div>

      {/* Directory Table */}
      <div className="overflow-hidden rounded-xl border border-slate-300/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600">
              <tr>
                <th scope="col" className="w-[134px] px-3 py-3 lg:w-[150px] lg:px-4">NUCC Code</th>
                <th scope="col" className="px-3 py-3 lg:px-4">Grouping → Classification → Specialization</th>
                <th scope="col" className="px-3 py-3 lg:px-4">Medicare Specialty</th>
                <th scope="col" className="w-[108px] px-3 py-3 lg:w-[130px] lg:px-4">Entity Type</th>
                <th scope="col" className="w-[104px] px-3 py-3 text-right lg:w-[120px] lg:px-4">Live NPPES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-600">
                    {query.trim()
                      ? `No taxonomy codes match “${query.trim()}”${grouping || eligibility ? " with the selected filters" : ""}. Try a broader specialty term or reset filters.`
                      : "No taxonomy codes match the selected grouping and entity-type filters. Try adjusting or resetting filters."}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.code} className="align-top hover:bg-slate-50/70">
                    <td className="px-3 py-3.5 lg:px-4">
                      <button
                        type="button"
                        onClick={() => handleCopy(item.code)}
                        title="Copy taxonomy code"
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 font-mono text-[12.5px] font-semibold text-slate-950 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900 lg:px-2.5 lg:text-[13px]"
                      >
                        {item.code}
                        {copiedCode === item.code ? (
                          <Check className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3 text-slate-500" aria-hidden="true" />
                        )}
                      </button>
                    </td>
                    <td className="px-3 py-3.5 lg:px-4">
                      <div className="font-semibold text-slate-950">
                        {item.classification}
                        {item.specialization ? (
                          <span className="text-teal-800"> · {item.specialization}</span>
                        ) : null}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600">
                        {item.grouping}
                      </div>
                      <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-slate-600">
                        {item.notes}
                      </p>
                    </td>
                    <td className="px-3 py-3.5 lg:px-4">
                      {item.medicareSpecialtyCode ? (
                        <div>
                          <span className="inline-block rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                            {item.medicareSpecialtyCode}
                          </span>
                          <div className="mt-1 text-slate-700">
                            {item.medicareSpecialtyDesc}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-600">
                          {item.medicareSpecialtyDesc || "Non-Medicare / State"}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 lg:px-4">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                          item.entityEligibility === "NPI-2"
                            ? "bg-slate-900 text-white"
                            : "bg-white text-slate-800 ring-1 ring-slate-300"
                        }`}
                      >
                        {item.entityEligibility === "NPI-2"
                          ? "Type 2 · Org"
                          : "Type 1 · Indiv"}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right lg:px-4">
                      <Link
                        href={`/?taxonomy=${encodeURIComponent(
                          item.specialization || item.classification
                        )}`}
                        prefetch={false}
                        className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-semibold whitespace-nowrap text-teal-800 hover:bg-teal-50 lg:px-2.5"
                      >
                        Find NPIs
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
