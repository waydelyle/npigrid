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
  XCircle,
} from "lucide-react";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { downloadCsvFile } from "@/lib/csv";
import {
  export837ClaimsCsv,
  export837ServiceLinesCsv,
  parseEdi837,
  type Edi837Document,
} from "@/lib/edi/parse-837";
import { SAMPLE_EDI_837P } from "@/lib/edi/sample-837";
import { MAX_EDI_BYTES } from "@/lib/edi/x12-core";

function fmtUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(amount);
}

export function Edi837ViewerClient() {
  const [rawEdi, setRawEdi] = useState<string>(SAMPLE_EDI_837P);
  const [fileName, setFileName] = useState<string>("synthetic-sample-005010X222A1.837");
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
    doc: Edi837Document | null;
    parseError: string | null;
  }>(() => {
    if (!deferredEdi.trim()) return { doc: null, parseError: null };
    try {
      return { doc: parseEdi837(deferredEdi), parseError: null };
    } catch (err) {
      return {
        doc: null,
        parseError: err instanceof Error ? err.message : "Failed to parse X12 837 input.",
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
      {/* Local Input Card */}
      <div className="rounded-xl border border-slate-300/90 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Load X12 837P / 837I Claim File Locally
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
              Open Local .837 / .edi
            </button>
            <button
              type="button"
              onClick={() => {
                setRawEdi(SAMPLE_EDI_837P);
                setFileName("synthetic-sample-005010X222A1.837");
                setFileError(null);
                setShowAllSegments(false);
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              Synthetic 837P Sample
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
          accept=".837,.edi,.x12,.txt,.clm"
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
          <label htmlFor="edi-837-input" className="sr-only">
            Raw X12 837 EDI text
          </label>
          <textarea
            id="edi-837-input"
            rows={5}
            spellCheck={false}
            data-gramm="false"
            data-gramm_editor="false"
            value={rawEdi}
            onChange={(e) => {
              setRawEdi(e.target.value);
              setFileName("pasted-x12-837.edi");
              setFileError(null);
              setShowAllSegments(false);
            }}
            placeholder="Drop an .837 / .edi claim batch file here or paste raw X12 837P / 837I segments..."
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

      {/* Parsed Claim Batch Dashboard */}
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
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4">
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-teal-900">
                Total Billed Charges
              </span>
              <p className="mt-1 font-mono text-2xl font-extrabold text-teal-950 tabular-nums">
                {fmtUsd(doc.totals.totalBilled)}
              </p>
              <span className="mt-1 block text-[11px] font-semibold text-teal-800">
                {doc.transactionFormat}
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-500">
                Claims / Service Lines
              </span>
              <p className="mt-1 font-mono text-2xl font-extrabold text-slate-950 tabular-nums">
                {doc.totals.claimCount}{" "}
                <span className="text-base font-semibold text-slate-600">
                  / {doc.totals.serviceLineCount}
                </span>
              </p>
              <span className="mt-1 block text-[11px] text-slate-500">
                {doc.segmentCount} X12 segments parsed
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-500">
                Batch ID &amp; Date
              </span>
              <p className="mt-1 truncate font-mono text-sm font-bold text-slate-950">
                {doc.batchId || "—"}
              </p>
              <span className="mt-1 block font-mono text-[11px] text-slate-600">
                {doc.creationDate || "—"} · {doc.version || "005010"}
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-500">
                Billing / Rendering NPIs
              </span>
              <p className="mt-1 font-mono text-sm font-bold text-slate-950">
                {doc.totals.uniqueBillingNpis.length} Billing ·{" "}
                {doc.totals.uniqueRenderingNpis.length} Rendering
              </p>
              <span className="mt-1 block text-[11px] text-slate-500">
                Auto-checked with Luhn 80840
              </span>
            </div>
          </div>

          {/* View Tabs & Export Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2" role="tablist" aria-label="EDI 837 view mode">
              <button
                ref={claimsTabRef}
                id="edi837-tab-claims"
                type="button"
                role="tab"
                tabIndex={activeTab === "claims" ? 0 : -1}
                aria-selected={activeTab === "claims"}
                aria-controls="edi837-panel-claims"
                onClick={() => setActiveTab("claims")}
                onKeyDown={handleTabKeyDown}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-bold ${
                  activeTab === "claims"
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Claims, SV1/SV2 &amp; ICD-10 ({doc.claims.length})
              </button>
              <button
                ref={segmentsTabRef}
                id="edi837-tab-segments"
                type="button"
                role="tab"
                tabIndex={activeTab === "segments" ? 0 : -1}
                aria-selected={activeTab === "segments"}
                aria-controls="edi837-panel-segments"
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
                  downloadCsvFile("edi-837-claims-summary.csv", export837ClaimsCsv(doc))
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
                    "edi-837-service-lines.csv",
                    export837ServiceLinesCsv(doc)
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
              id="edi837-panel-claims"
              role="tabpanel"
              aria-labelledby="edi837-tab-claims"
              className="space-y-4"
            >
              {doc.claims.map((claim, idx) => (
                <article
                  key={`${claim.claimId}-${idx}`}
                  className="overflow-hidden rounded-xl border border-slate-300/90 bg-white shadow-xs"
                >
                  <div className="flex flex-col gap-3 border-b border-slate-200/80 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-slate-950">
                          {claim.claimId}
                        </span>
                        <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                          {claim.payerResponsibility} · POS {claim.placeOfService || "—"}
                        </span>
                        {claim.priorAuthNumber && (
                          <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800 ring-1 ring-slate-300">
                            PA: {claim.priorAuthNumber}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span>
                          Payer: <strong className="text-slate-900">{claim.payerName || "—"}</strong>
                        </span>
                        <span>
                          Patient: <strong className="text-slate-900">{claim.patientName || "—"}</strong>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          Billing NPI:
                          {claim.billingProviderNpi ? (
                            <>
                              <Link
                                href={`/?npi=${encodeURIComponent(claim.billingProviderNpi)}`}
                                prefetch={false}
                                className="tap-inline font-mono font-bold text-teal-800 hover:underline"
                              >
                                {claim.billingProviderNpi}
                              </Link>
                              {claim.billingProviderNpiValid ? (
                                <span
                                  className="inline-flex items-center"
                                  title="Valid Luhn 80840 check digit"
                                >
                                  <CheckCircle2
                                    className="h-3.5 w-3.5 text-emerald-700"
                                    aria-hidden="true"
                                  />
                                  <span className="sr-only">Valid Luhn 80840 check digit</span>
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center"
                                  title="Invalid Luhn 80840 check digit"
                                >
                                  <XCircle
                                    className="h-3.5 w-3.5 text-rose-700"
                                    aria-hidden="true"
                                  />
                                  <span className="sr-only">Invalid Luhn 80840 check digit</span>
                                </span>
                              )}
                            </>
                          ) : (
                            "—"
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          Rendering NPI:
                          {claim.renderingProviderNpi ? (
                            <>
                              <Link
                                href={`/?npi=${encodeURIComponent(claim.renderingProviderNpi)}`}
                                prefetch={false}
                                className="tap-inline font-mono font-bold text-teal-800 hover:underline"
                              >
                                {claim.renderingProviderNpi}
                              </Link>
                              {claim.renderingProviderNpiValid ? (
                                <span
                                  className="inline-flex items-center"
                                  title="Valid Luhn 80840 check digit"
                                >
                                  <CheckCircle2
                                    className="h-3.5 w-3.5 text-emerald-700"
                                    aria-hidden="true"
                                  />
                                  <span className="sr-only">Valid Luhn 80840 check digit</span>
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center"
                                  title="Invalid Luhn 80840 check digit"
                                >
                                  <XCircle
                                    className="h-3.5 w-3.5 text-rose-700"
                                    aria-hidden="true"
                                  />
                                  <span className="sr-only">Invalid Luhn 80840 check digit</span>
                                </span>
                              )}
                            </>
                          ) : (
                            "—"
                          )}
                        </span>
                        {claim.billingProviderTaxonomy && (
                          <span>
                            Taxonomy:{" "}
                            <Link
                              href={`/taxonomy-codes?q=${encodeURIComponent(claim.billingProviderTaxonomy)}`}
                              prefetch={false}
                              className="tap-inline font-mono font-semibold text-slate-800 hover:underline"
                            >
                              {claim.billingProviderTaxonomy}
                            </Link>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-left sm:text-right">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        CLM Total Charge
                      </span>
                      <span className="font-mono text-xl font-extrabold text-slate-950 tabular-nums">
                        {fmtUsd(claim.totalCharge)}
                      </span>
                    </div>
                  </div>

                  {/* HI Diagnosis Strip */}
                  {claim.diagnoses.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-white px-5 py-2.5 text-xs">
                      <span className="font-bold text-slate-500">HI ICD-10 Diagnoses:</span>
                      {claim.diagnoses.map((dx) => (
                        <span
                          key={dx.pointer}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                            dx.isPrincipal
                              ? "bg-slate-900 text-white"
                              : "bg-slate-100 text-slate-800"
                          }`}
                        >
                          <span className="opacity-70">#{dx.pointer}</span>
                          {dx.formattedCode}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Service Lines Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] text-left text-xs">
                      <thead className="border-b border-slate-100 bg-slate-50/50 font-mono text-[10.5px] font-semibold tracking-[0.08em] uppercase text-slate-600">
                        <tr>
                          <th scope="col" className="px-4 py-2.5">Line</th>
                          <th scope="col" className="px-4 py-2.5">Service Date</th>
                          <th scope="col" className="px-4 py-2.5">CPT / HCPCS &amp; Mod</th>
                          <th scope="col" className="px-4 py-2.5">POS / Rev</th>
                          <th scope="col" className="px-4 py-2.5 text-right">Units</th>
                          <th scope="col" className="px-4 py-2.5 text-right">Charge</th>
                          <th scope="col" className="px-4 py-2.5">Resolved ICD-10 Pointers</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {claim.serviceLines.map((line) => (
                          <tr key={line.lineNumber}>
                            <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">
                              {line.lineNumber}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-700 tabular-nums">
                              {line.serviceDate || claim.statementDate || "—"}
                            </td>
                            <td className="px-4 py-3 font-mono font-bold text-slate-950">
                              {line.procedureCode || "—"}
                              {line.modifiers.length > 0 && (
                                <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                  {line.modifiers.join(":")}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-600">
                              {line.revenueCode
                                ? `Rev ${line.revenueCode}`
                                : `POS ${line.placeOfService || "—"}`}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                              {line.units} {line.unitBasis}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-slate-950 tabular-nums">
                              {fmtUsd(line.chargeAmount)}
                            </td>
                            <td className="px-4 py-3">
                              {line.linkedDiagnoses.length > 0 ? (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[10px] text-slate-500">
                                    [{line.diagnosisPointers.join(":")}]
                                  </span>
                                  {line.linkedDiagnoses.map((code, dxIdx) => (
                                    <span
                                      key={dxIdx}
                                      className="rounded bg-teal-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-teal-900 ring-1 ring-teal-200"
                                    >
                                      {code}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-slate-600">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div
              id="edi837-panel-segments"
              role="tabpanel"
              aria-labelledby="edi837-tab-segments"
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
