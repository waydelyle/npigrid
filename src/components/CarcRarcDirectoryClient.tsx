"use client";

import { Search, X } from "lucide-react";
import { useWebMcpTools } from "@/hooks/useWebMcpTools";
import { npiGridWebMcpTools } from "@/lib/webmcp/npi-tools";
import { useMemo, useState } from "react";
import {
  ADJUSTMENT_GROUP_CODES,
  CARC_RARC_CODES,
  type AdjustmentGroupCode,
  type CodeCategory,
} from "@/data/carc-rarc-codes";

const CATEGORIES: readonly CodeCategory[] = Array.from(
  new Set(CARC_RARC_CODES.map((c) => c.category))
);

export function CarcRarcDirectoryClient() {
  useWebMcpTools(npiGridWebMcpTools);
  const [query, setQuery] = useState("");
  const [codeType, setCodeType] = useState<"ALL" | "CARC" | "RARC">("ALL");
  const [groupFilter, setGroupFilter] = useState<"" | AdjustmentGroupCode>("");
  const [categoryFilter, setCategoryFilter] = useState<"" | CodeCategory>("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^(co|pr|oa|pi|cr)[-\s]+/i, "");
    return CARC_RARC_CODES.filter((entry) => {
      if (codeType !== "ALL" && entry.type !== codeType) return false;
      if (groupFilter && !entry.typicalGroups.includes(groupFilter)) return false;
      if (categoryFilter && entry.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        entry.code.toLowerCase().includes(q) ||
        entry.shortTitle.toLowerCase().includes(q) ||
        entry.officialDescription.toLowerCase().includes(q) ||
        entry.billingPlaybook.toLowerCase().includes(q) ||
        entry.actionType.toLowerCase().includes(q)
      );
    });
  }, [query, codeType, groupFilter, categoryFilter]);

  return (
    <div className="space-y-6">
      {/* Group Code Quick Reference Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {(Object.keys(ADJUSTMENT_GROUP_CODES) as AdjustmentGroupCode[]).map((code) => {
          const info = ADJUSTMENT_GROUP_CODES[code];
          const active = groupFilter === code;
          return (
            <button
              key={code}
              type="button"
              onClick={() => setGroupFilter(active ? "" : code)}
              className={`rounded-xl border p-3.5 text-left transition-all ${
                active
                  ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-500/30"
                  : "border-slate-200/90 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                  {info.code}
                </span>
                <span className="text-[11px] font-semibold text-teal-800">
                  {active ? "Filtered" : "Filter"}
                </span>
              </div>
              <p className="mt-2 text-xs font-bold text-slate-900">{info.name}</p>
              <p className="mt-1 text-[11px] leading-snug text-slate-600">
                {info.defaultResponsibility}
              </p>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Panel */}
      <div className="rounded-xl border border-slate-300/90 bg-white p-5 shadow-xs sm:p-6">
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
          <div className="md:col-span-5">
            <label
              htmlFor="carc-search"
              className="block font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600"
            >
              Search CARC / RARC Code or Denial Phrase
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="carc-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. CO-45, PR-1, 16, 97, MA130, N519, timely filing"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-11 text-sm text-slate-900 focus:border-teal-700 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="carc-type"
              className="block font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600"
            >
              Code List
            </label>
            <select
              id="carc-type"
              value={codeType}
              onChange={(e) => setCodeType(e.target.value as "ALL" | "CARC" | "RARC")}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
            >
              <option value="ALL">All (CARC + RARC)</option>
              <option value="CARC">CARC — Reason Codes</option>
              <option value="RARC">RARC — Remark Codes</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="carc-category"
              className="block font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600"
            >
              Denial / Adjustment Category
            </label>
            <select
              id="carc-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as "" | CodeCategory)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <span>
            Showing <strong className="font-mono text-slate-950">{filtered.length}</strong> of{" "}
            <strong className="font-mono text-slate-950">{CARC_RARC_CODES.length}</strong>{" "}
            X12 remittance codes
          </span>
          {(query || codeType !== "ALL" || groupFilter || categoryFilter) && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCodeType("ALL");
                setGroupFilter("");
                setCategoryFilter("");
              }}
              className="inline-flex min-h-11 items-center rounded-lg px-2.5 font-semibold text-teal-800 hover:bg-teal-50"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 lg:col-span-2">
            No CARC or RARC codes match your filter criteria.
          </div>
        ) : (
          filtered.map((entry) => (
            <article
              key={`${entry.type}-${entry.code}`}
              className="flex flex-col justify-between rounded-xl border border-slate-300/90 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2.5 py-1 font-mono text-sm font-extrabold ${
                        entry.type === "CARC"
                          ? "bg-slate-900 text-white"
                          : "bg-teal-800 text-white"
                      }`}
                    >
                      {entry.type} {entry.code}
                    </span>
                    {entry.typicalGroups.map((g) => (
                      <span
                        key={g}
                        className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700"
                      >
                        {g}-{entry.code}
                      </span>
                    ))}
                  </div>
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-900 ring-1 ring-teal-200">
                    {entry.actionType}
                  </span>
                </div>

                <h2 className="mt-3 text-base font-bold text-slate-950">
                  {entry.shortTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {entry.officialDescription}
                </p>
              </div>

              <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                <span className="block font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-teal-800">
                  Revenue Cycle Action Playbook · {entry.category}
                </span>
                <p className="mt-1 text-xs leading-relaxed text-slate-800">
                  {entry.billingPlaybook}
                </p>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
