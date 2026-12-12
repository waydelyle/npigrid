"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Download,
  FileSpreadsheet,
  FileText,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { downloadCsvFile } from "@/lib/csv";
import {
  export835ClaimsCsv,
  export835ServiceLinesCsv,
  parseEdi835,
  type Edi835Document,
} from "@/lib/edi/parse-835";
import { SAMPLE_EDI_835 } from "@/lib/edi/sample-835";
import { MAX_EDI_BYTES } from "@/lib/edi/x12-core";

function fmtUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(amount);
}

export function Edi835ViewerClient() {
  const [rawEdi, setRawEdi] = useState<string>(SAMPLE_EDI_835);
  const [fileName, setFileName] = useState<string>("synthetic-sample-005010X221A1.835");
  const [activeTab, setActiveTab] = useState<"claims" | "segments">("claims");
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showAllSegments, setShowAllSegments] = useState(false);
  const deferredEdi = useDeferredValue(rawEdi);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const claimsTabRef = useRef<HTMLButtonElement | null>(null);
  const segmentsTabRef = useRef<HTMLButtonElement | null>(null);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    let nextTab: "claims" | "segments" | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "ArrowDown" || e.key === "ArrowUp") {
      nextTab = activeTab === "claims" ? "segments" : "claims";
    } else if (e.key === "Home") {
      nextTab = "claims";
    } else if (e.key === "End") {
      nextTab = "segments";
    }
    if (!nextTab) return;
    e.preventDefault();
    setActiveTab(nextTab);
    (nextTab === "claims" ? claimsTabRef : segmentsTabRef).current?.focus();
  };

  const { doc, parseError } = useMemo<{
    doc: Edi835Document | null;
    parseError: string | null;
  }>(() => {
    if (!deferredEdi.trim()) return { doc: null, parseError: null };
    try {
      return { doc: parseEdi835(deferredEdi), parseError: null };
    } catch (err) {
      return {
        doc: null,
        parseError: err instanceof Error ? err.message : "Failed to parse X12 835 input.",
      };
    }
  }, [deferredEdi]);

  const loadLocalFile = (file: File) => {
    setFileError(null);
    if (file.size > MAX_EDI_BYTES) {
      setFileError(
        `File exceeds ${Math.round(MAX_EDI_BYTES / (1024 * 1024))} MB local browser safety limit.`
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setRawEdi(content);
      setFileName(file.name);
      setShowAllSegments(false);
    };
    reader.onerror = () => {
      setFileError("Unable to read file locally in browser.");
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadLocalFile(file);
  };

  return (
    <div className="space-y-6">
      {/* Local File Drop & Raw Input Card */}
      <div className="rounded-xl border border-slate-300/90 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Load X12 835 ERA File Locally
            </h2>
            <p className="text-xs text-slate-500">
              Active file: <span className="font-mono font-semibold text-slate-700">{fileName}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Upload className="h-3.5 w-3.5" />
              Open Local .835 / .edi
            </button>
            <button
              type="button"
              onClick={() => {
                setRawEdi(SAMPLE_EDI_835);
                setFileName("synthetic-sample-005010X221A1.835");
                setFileError(null);
                setShowAllSegments(false);
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              Synthetic Sample
            </button>
            <button
              type="button"
              onClick={() => {
                setRawEdi("");
                setFileName("none");
                setFileError(null);
                setShowAllSegments(false);
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-800"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".835,.edi,.x12,.txt,.remit,.era"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) loadLocalFile(file);
            e.target.value = "";
          }}
        />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`mt-4 rounded-xl border-2 border-dashed p-3 transition-colors ${
            isDragging
              ? "border-teal-600 bg-teal-50/50"
              : "border-slate-200 bg-slate-50/40"
          }`}
        >
          <label htmlFor="edi-835-input" className="sr-only">
            Raw X12 835 EDI text
          </label>
          <textarea
            id="edi-835-input"
            rows={5}
            spellCheck={false}
            data-gramm="false"
            data-gramm_editor="false"
            value={rawEdi}
            onChange={(e) => {
              setRawEdi(e.target.value);
              setFileName("pasted-x12-835.edi");
              setFileError(null);
              setShowAllSegments(false);
            }}
            placeholder="Drop an .835 / .edi file here or paste raw X12 835 segments starting with ISA*00*..."
            className="w-full rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-teal-700 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
          />
        </div>

        {(fileError || parseError) && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700" />
            {fileError || parseError}
          </div>
        )}
      </div>

      {/* Parsed Remittance Dashboard */}
      {doc && (
        <>
          {doc.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <p className="font-bold">Parser Notes:</p>
              <ul className="mt-1 list-disc pl-4 space-y-0.5">
                {doc.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
            <div
              className={`rounded-2xl border p-4 ${
                doc.totals.balancesWithBpr
                  ? "border-teal-200 bg-teal-50/60"
                  : "border-amber-300 bg-amber-50/80"
              }`}
            >
              <span
                className={`font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase ${
                  doc.totals.balancesWithBpr ? "text-teal-900" : "text-amber-950"
                }`}
              >
                BPR Check / EFT Total
              </span>
              <p
                className={`mt-1 font-mono text-2xl font-extrabold tabular-nums ${
                  doc.totals.balancesWithBpr ? "text-teal-950" : "text-amber-950"
                }`}
              >
                {fmtUsd(doc.payment.signedTotalPaid)}
              </p>
              {doc.totals.balancesWithBpr ? (
                <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800">
                  <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                  Balanced with claims
                </span>
              ) : (
                <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900">
                  <AlertTriangle className="h-3 w-3 shrink-0 text-amber-800" aria-hidden="true" />
                  Out of balance · Claim net: {fmtUsd(doc.totals.reconciledNetPayment)}
                </span>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-500">
                Total Billed
              </span>
              <p className="mt-1 font-mono text-2xl font-extrabold text-slate-950 tabular-nums">
                {fmtUsd(doc.totals.totalBilled)}
              </p>
              <span className="mt-1 block text-[11px] text-slate-500">
                {doc.totals.claimCount} claims · {doc.totals.serviceLineCount} lines
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-500">
                Contractual (CO)
              </span>
              <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
                {fmtUsd(doc.totals.totalContractualAdjustments)}
              </p>
              <span className="mt-1 block text-[11px] text-slate-500">
                Write-offs &amp; denials
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-500">
                Patient Resp (PR)
              </span>
              <p className="mt-1 font-mono text-2xl font-extrabold text-amber-800 tabular-nums">
                {fmtUsd(doc.totals.totalPatientResponsibility)}
              </p>
              <span className="mt-1 block text-[11px] text-slate-500">
                Deductible / coins / copay
              </span>
            </div>

            <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-1">
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-500">
                Payment Trace
              </span>
              <p className="mt-1 truncate font-mono text-sm font-bold text-slate-950">
                {doc.payment.traceNumber || "—"}
              </p>
              <span className="mt-1 block font-mono text-[11px] text-slate-600">
                {doc.payment.paymentMethod || "N/A"} · {doc.payment.effectiveDate || "—"}
              </span>
            </div>
          </div>

          {/* Payer & Payee Header Card */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-300/90 bg-white p-5 shadow-xs md:grid-cols-3">
            <div>
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-500">
                Loop 1000A · Payer
              </span>
              <p className="mt-1 text-sm font-bold text-slate-950">
                {doc.payer.name || "Not reported"}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {[doc.payer.addressLine, doc.payer.cityStateZip].filter(Boolean).join(" · ") || "—"}
              </p>
              {doc.payer.idCode && (
                <p className="mt-1 font-mono text-[11px] text-slate-500">
                  Payer ID: {doc.payer.idCode}
                </p>
              )}
            </div>

            <div>
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-500">
                Loop 1000B · Payee Provider
              </span>
              <p className="mt-1 text-sm font-bold text-slate-950">
                {doc.payee.name || "Not reported"}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {[doc.payee.addressLine, doc.payee.cityStateZip].filter(Boolean).join(" · ") || "—"}
              </p>
              <div className="-my-1.5 flex flex-wrap items-center gap-x-3 font-mono text-[11px] text-teal-800">
                {doc.payee.npi && (
                  <Link
                    href={`/?npi=${encodeURIComponent(doc.payee.npi)}`}
                    prefetch={false}
                    className="inline-flex min-h-11 items-center font-semibold underline decoration-teal-700/30 underline-offset-2 hover:decoration-teal-700"
                  >
                    NPI: {doc.payee.npi}
                  </Link>
                )}
                {doc.payee.taxId && <span className="text-slate-500">TIN: {doc.payee.taxId}</span>}
              </div>
            </div>

            <div>
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-500">
                Remittance Envelope
              </span>
              <p className="mt-1 text-sm font-bold text-slate-950">
                {doc.payment.paymentMethodLabel || "Electronic Remittance"}
              </p>
              <p className="mt-0.5 font-mono text-xs text-slate-600">
                Standard: {doc.version || "005010X221A1"} · {doc.segmentCount} segments
              </p>
              <p className="mt-1 font-mono text-[11px] text-slate-600">
                Delimiters: elem <code className="rounded bg-slate-100 px-1 text-slate-800">{doc.delimiters.elementSeparator}</code>{" "}
                comp <code className="rounded bg-slate-100 px-1 text-slate-800">{doc.delimiters.componentSeparator}</code>{" "}
                term <code className="rounded bg-slate-100 px-1 text-slate-800">{doc.delimiters.segmentTerminator === "\n" ? "\\n" : doc.delimiters.segmentTerminator}</code>
              </p>
            </div>
          </div>

          {/* View Tabs + CSV Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2" role="tablist" aria-label="EDI 835 view mode">
              <button
                ref={claimsTabRef}
                id="edi835-tab-claims"
                type="button"
                role="tab"
                tabIndex={activeTab === "claims" ? 0 : -1}
                aria-selected={activeTab === "claims"}
                aria-controls="edi835-panel-claims"
                onClick={() => setActiveTab("claims")}
                onKeyDown={handleTabKeyDown}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-bold ${
                  activeTab === "claims"
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Claims &amp; CARC Breakdown ({doc.claims.length})
              </button>
              <button
                ref={segmentsTabRef}
                id="edi835-tab-segments"
                type="button"
                role="tab"
                tabIndex={activeTab === "segments" ? 0 : -1}
                aria-selected={activeTab === "segments"}
                aria-controls="edi835-panel-segments"
                onClick={() => setActiveTab("segments")}
                onKeyDown={handleTabKeyDown}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-bold ${
                  activeTab === "segments"
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                Raw Segments ({doc.segmentCount})
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadCsvFile("edi-835-claims-summary.csv", export835ClaimsCsv(doc))
                }
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 text-xs font-bold text-teal-900 hover:bg-teal-100"
              >
                <Download className="h-3.5 w-3.5" />
                Export Claims CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsvFile(
                    "edi-835-service-lines.csv",
                    export835ServiceLinesCsv(doc)
                  )
                }
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-bold text-white hover:bg-teal-800"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export Service Lines CSV
              </button>
            </div>
          </div>

          {activeTab === "claims" ? (
            <div
              id="edi835-panel-claims"
              role="tabpanel"
              aria-labelledby="edi835-tab-claims"
              className="space-y-4"
            >
              {doc.claims.map((claim, idx) => {
                const isDenied = claim.statusCode === "4" || claim.paidAmount === 0;
                return (
                  <article
                    key={`${claim.claimId}-${idx}`}
                    className="overflow-hidden rounded-xl border border-slate-300/90 bg-white shadow-xs"
                  >
                    <div className="flex flex-col gap-3 border-b border-slate-200/80 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-extrabold text-slate-950">
                            {claim.claimId}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              isDenied
                                ? "bg-rose-100 text-rose-900"
                                : "bg-emerald-100 text-emerald-900"
                            }`}
                          >
                            CLP-{claim.statusCode} · {claim.statusLabel}
                          </span>
                          {claim.payerControlNumber && (
                            <span className="font-mono text-[11px] text-slate-500">
                              ICN: {claim.payerControlNumber}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          Patient: <strong className="text-slate-900">{claim.patientName || "—"}</strong>
                          {claim.renderingProvider && (
                            <>
                              {" · "}Rendering:{" "}
                              <strong className="text-slate-900">{claim.renderingProvider}</strong>
                              {claim.renderingNpi && (
                                <span className="ml-1 font-mono text-teal-800">
                                  ({claim.renderingNpi})
                                </span>
                              )}
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-4 font-mono text-xs tabular-nums">
                        <div>
                          <span className="block text-[10px] font-sans uppercase text-slate-500">
                            Billed
                          </span>
                          <span className="font-bold text-slate-900">
                            {fmtUsd(claim.billedAmount)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] font-sans uppercase text-slate-500">
                            Paid
                          </span>
                          <span className="font-bold text-teal-800">
                            {fmtUsd(claim.paidAmount)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] font-sans uppercase text-slate-500">
                            Patient Resp
                          </span>
                          <span className="font-bold text-amber-800">
                            {fmtUsd(claim.patientResponsibility)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Claim-level remarks (e.g. MOA MA18 crossover) */}
                    {claim.claimRemarks.length > 0 && (
                      <div className="border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-xs text-slate-800">
                        <span className="font-bold">Claim Remarks: </span>
                        {claim.claimRemarks.map((r, rIdx) => (
                          <span key={rIdx} className="mr-3">
                            <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-slate-950 ring-1 ring-slate-300">
                              {r.code}
                            </code>{" "}
                            {r.title}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Claim-level CAS adjustments (e.g. inpatient DRG or claim-level contractual/denial CAS) */}
                    {claim.claimAdjustments.length > 0 && (
                      <div className="border-b border-slate-100 bg-slate-50/80 px-5 py-3 text-xs">
                        <span className="block font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600">
                          Claim-Level Adjustments (CAS)
                        </span>
                        <div className="mt-2 space-y-1.5">
                          {claim.claimAdjustments.map((adj, aIdx) => (
                            <div
                              key={`claim-cas-${aIdx}`}
                              className="flex flex-wrap items-baseline gap-1.5 text-xs"
                            >
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                                  adj.groupCode === "PR"
                                    ? "bg-amber-100 text-amber-950"
                                    : adj.reasonCode === "45" || adj.reasonCode === "253"
                                    ? "bg-slate-200 text-slate-900"
                                    : "bg-rose-100 text-rose-900"
                                }`}
                              >
                                {adj.groupCode}-{adj.reasonCode}
                              </span>
                              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                {fmtUsd(adj.amount)}
                              </span>
                              <span className="text-slate-700">— {adj.reasonTitle}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Service Lines Table */}
                    <div tabIndex={0} role="group" aria-label={`Service lines for claim ${idx + 1}`} className="overflow-x-auto">
                      <table className="w-full min-w-[760px] text-left text-xs">
                        <thead className="border-b border-slate-100 bg-white font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600">
                          <tr>
                            <th scope="col" className="px-4 py-2.5">DOS</th>
                            <th scope="col" className="px-4 py-2.5">CPT / Mod</th>
                            <th scope="col" className="px-4 py-2.5 text-right">Billed</th>
                            <th scope="col" className="px-4 py-2.5 text-right">Allowed</th>
                            <th scope="col" className="px-4 py-2.5 text-right">Paid</th>
                            <th scope="col" className="px-4 py-2.5">CARC / RARC Adjustments &amp; Meaning</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {claim.serviceLines.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="px-4 py-4 text-center text-xs text-slate-600">
                                Claim-level remittance only — no SVC service lines reported for this claim.
                              </td>
                            </tr>
                          ) : (
                            claim.serviceLines.map((line) => (
                              <tr key={line.lineNumber} className="align-top">
                                <td className="px-4 py-3 font-mono text-slate-600 tabular-nums">
                                  {line.serviceDate || claim.statementFrom || "—"}
                                </td>
                                <td className="px-4 py-3 font-mono font-bold text-slate-950">
                                  {line.procedureCode}
                                  {line.modifiers.length > 0 && (
                                    <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                      {line.modifiers.join(":")}
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                                  {fmtUsd(line.billedAmount)}
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                                  {line.allowedAmount !== null ? fmtUsd(line.allowedAmount) : "—"}
                                </td>
                                <td className="px-4 py-3 text-right font-mono font-bold text-teal-800 tabular-nums">
                                  {fmtUsd(line.paidAmount)}
                                </td>
                                <td className="px-4 py-3 space-y-1.5">
                                  {line.adjustments.map((adj, aIdx) => (
                                    <div
                                      key={aIdx}
                                      className="flex flex-wrap items-baseline gap-1.5 text-xs"
                                    >
                                      <span
                                        className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                                          adj.groupCode === "PR"
                                            ? "bg-amber-100 text-amber-950"
                                            : adj.reasonCode === "45" || adj.reasonCode === "253"
                                            ? "bg-slate-100 text-slate-800"
                                            : "bg-rose-100 text-rose-900"
                                        }`}
                                      >
                                        {adj.groupCode}-{adj.reasonCode}
                                      </span>
                                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                        {fmtUsd(adj.amount)}
                                      </span>
                                      <span className="text-slate-600">— {adj.reasonTitle}</span>
                                    </div>
                                  ))}
                                  {line.remarks.map((rem, rIdx) => (
                                    <div key={`r-${rIdx}`} className="text-[11px] text-slate-700">
                                      <span className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-slate-900 ring-1 ring-slate-300">
                                        RARC {rem.code}
                                      </span>{" "}
                                      {rem.title}
                                    </div>
                                  ))}
                                  {line.adjustments.length === 0 && line.remarks.length === 0 && (
                                    <span className="text-slate-600">No adjustments</span>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </article>
                );
              })}

              {/* PLB Provider-Level Adjustments if present */}
              {doc.providerAdjustments.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
                  <h3 className="text-sm font-bold text-amber-950">
                    Provider-Level Adjustments (PLB)
                  </h3>
                  <ul className="mt-2 space-y-1 font-mono text-xs text-amber-900">
                    {doc.providerAdjustments.map((plb, i) => (
                      <li key={i}>
                        {plb.reasonCode} ({plb.referenceId || "N/A"}) · {plb.fiscalPeriodDate} ·{" "}
                        <strong>{fmtUsd(plb.amount)}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div
              id="edi835-panel-segments"
              role="tabpanel"
              aria-labelledby="edi835-tab-segments"
              className="overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-950 p-4 text-xs text-slate-200"
            >
              <div className="max-h-[540px] overflow-auto font-mono leading-relaxed">
                {(showAllSegments ? doc.segments : doc.segments.slice(0, 500)).map((seg) => (
                  <div
                    key={seg.index}
                    className="flex gap-3 border-b border-slate-800/80 py-1 hover:bg-slate-900"
                  >
                    <span className="w-8 shrink-0 text-right text-slate-400 tabular-nums">
                      {seg.index + 1}
                    </span>
                    <span className="w-10 shrink-0 font-bold text-teal-400">{seg.tag}</span>
                    <span className="break-all text-slate-200">{seg.raw}</span>
                  </div>
                ))}
                {!showAllSegments && doc.segments.length > 500 && (
                  <div className="py-3 text-center">
                    <button type="button" onClick={() => setShowAllSegments(true)} className="inline-flex min-h-11 items-center rounded-md bg-slate-800 px-4 text-xs font-semibold text-teal-300 hover:bg-slate-700">Show all {doc.segments.length} segments</button>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
