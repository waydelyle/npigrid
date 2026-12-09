"use client";

import Link from "next/link";
import { useWebMcpTools } from "@/hooks/useWebMcpTools";
import { npiGridWebMcpTools } from "@/lib/webmcp/npi-tools";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { downloadCsvFile, toCsv } from "@/lib/csv";
import { formatNpiReason, validateBulkNpis } from "@/lib/npi-luhn";

const SAMPLE_BATCH = [
  "1881018208",
  "1922090554",
  "1740480391",
  "1234567893",
  "1881018208", // Duplicate
  "1881018209", // Single-digit typo (expected 8)
  "192209055",  // Wrong length (9 digits)
  "19220905AB", // Non-numeric
  "1497758544",
].join("\n");

type FilterMode = "all" | "valid" | "invalid" | "duplicates";

export function BulkNpiValidatorClient() {
  useWebMcpTools(npiGridWebMcpTools);
  const [rawInput, setRawInput] = useState(SAMPLE_BATCH);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [copied, setCopied] = useState(false);

  const summary = useMemo(() => validateBulkNpis(rawInput, 250), [rawInput]);

  const filteredEntries = useMemo(() => {
    switch (filter) {
      case "valid":
        return summary.entries.filter((e) => e.isValid);
      case "invalid":
        return summary.entries.filter((e) => !e.isValid);
      case "duplicates":
        return summary.entries.filter((e) => e.isDuplicate);
      default:
        return summary.entries;
    }
  }, [summary.entries, filter]);

  const uniqueValidNpis = useMemo(() => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const entry of summary.entries) {
      if (entry.isValid && !seen.has(entry.cleaned)) {
        seen.add(entry.cleaned);
        out.push(entry.cleaned);
      }
    }
    return out;
  }, [summary.entries]);

  const handleCopyValid = async () => {
    if (uniqueValidNpis.length === 0) return;
    try {
      await navigator.clipboard.writeText(uniqueValidNpis.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleExportCsv = (onlyUniqueValid: boolean) => {
    const headers = [
      "Row #",
      "Raw Input",
      "Normalized NPI",
      "Valid Luhn 80840",
      "Duplicate",
      "Status Detail",
      "Suggested Correction",
    ];
    const source = onlyUniqueValid
      ? summary.entries.filter((e) => e.isValid && !e.isDuplicate)
      : summary.entries;

    const rows = source.map((e) => [
      e.rowNumber,
      e.raw,
      e.cleaned,
      e.isValid ? "VALID" : "INVALID",
      e.isDuplicate ? `Duplicate of row ${e.firstSeenRow}` : "Unique",
      formatNpiReason(e),
      e.suggestedNpi ?? "",
    ]);

    const csv = toCsv(headers, rows, { includeBom: true });
    downloadCsvFile(
      onlyUniqueValid ? "npigrid-clean-valid-npis.csv" : "npigrid-bulk-validation-report.csv",
      csv
    );
  };

  return (
    <div className="space-y-6">
      {/* Input Console */}
      <div className="rounded-xl border border-slate-300/90 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="bulk-npi-textarea"
            className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600"
          >
            Paste Up to 250 NPIs (Newline, Comma, Tab, or Space Separated)
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRawInput(SAMPLE_BATCH)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-700" />
              Load Sample Roster
            </button>
            <button
              type="button"
              onClick={() => setRawInput("")}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-800"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>

        <textarea
          id="bulk-npi-textarea"
          rows={7}
          spellCheck={false}
          data-gramm="false"
          data-gramm_editor="false"
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          placeholder={"1881018208\n1922090554\n1740480391"}
          className="mt-3 w-full rounded-xl border border-slate-300 bg-slate-50/40 p-3.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
        />

        {summary.truncated && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            Input exceeded 250 NPIs; showing validation results for the first 250 entries.
          </div>
        )}

        {/* Summary KPI Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600">
              Parsed
            </span>
            <p className="mt-1 font-mono text-2xl font-extrabold text-slate-950 tabular-nums">
              {summary.totalParsed}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
            <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-emerald-800">
              Valid Luhn
            </span>
            <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-900 tabular-nums">
              {summary.validCount}
            </p>
          </div>
          <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3">
            <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-teal-800">
              Unique Valid
            </span>
            <p className="mt-1 font-mono text-2xl font-extrabold text-teal-900 tabular-nums">
              {summary.uniqueValidCount}
            </p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3">
            <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-rose-800">
              Invalid
            </span>
            <p className="mt-1 font-mono text-2xl font-extrabold text-rose-900 tabular-nums">
              {summary.invalidCount}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3 sm:col-span-1">
            <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-amber-800">
              Duplicates
            </span>
            <p className="mt-1 font-mono text-2xl font-extrabold text-amber-900 tabular-nums">
              {summary.duplicateCount}
            </p>
          </div>
        </div>

        {/* Action Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter results">
            {(
              [
                { id: "all", label: `All (${summary.totalParsed})` },
                { id: "valid", label: `Valid (${summary.validCount})` },
                { id: "invalid", label: `Invalid (${summary.invalidCount})` },
                { id: "duplicates", label: `Duplicates (${summary.duplicateCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
                  filter === tab.id
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={uniqueValidNpis.length === 0}
              onClick={handleCopyValid}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-teal-700" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-500" />
              )}
              {copied ? "Copied Unique Valid" : "Copy Clean Valid NPIs"}
            </button>
            <button
              type="button"
              disabled={summary.entries.length === 0}
              onClick={() => handleExportCsv(false)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Full Audit CSV
            </button>
            <button
              type="button"
              disabled={uniqueValidNpis.length === 0}
              onClick={() => handleExportCsv(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Clean Valid CSV
            </button>
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="overflow-hidden rounded-xl border border-slate-300/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3">#</th>
                <th scope="col" className="px-4 py-3">Input / Normalized</th>
                <th scope="col" className="px-4 py-3">Luhn 80840 Status</th>
                <th scope="col" className="px-4 py-3">Detail &amp; Typo Fix</th>
                <th scope="col" className="px-4 py-3 text-right">Live NPPES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                    No NPI entries match this filter.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => (
                  <tr key={`${entry.rowNumber}-${entry.raw}`} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">
                      {entry.rowNumber}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {entry.cleaned || entry.raw}
                      </span>
                      {entry.isDuplicate && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                          Dup of #{entry.firstSeenRow}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {entry.isValid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Valid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800 ring-1 ring-rose-200">
                          <XCircle className="h-3.5 w-3.5" />
                          Invalid
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <span>{formatNpiReason(entry)}</span>
                      {entry.suggestedNpi && (
                        <span className="ml-2 inline-block rounded bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-900 ring-1 ring-amber-200">
                          Suggested: {entry.suggestedNpi}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {entry.isValid ? (
                        <Link
                          href={`/?npi=${encodeURIComponent(entry.cleaned)}`}
                          prefetch={false}
                          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                        >
                          Verify Live
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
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
