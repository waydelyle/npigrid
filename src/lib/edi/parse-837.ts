/**
 * 100% Local In-Browser ASC X12 837P (005010X222A1) & 837I (005010X223A2) Claim Parser.
 * Zero server upload — all parsing and CSV export executes strictly in browser memory.
 *
 * Isolates Loop 2320/2330A secondary-payer segments from subscriber context,
 * separates line-level rendering/PA overrides (Loop 2420A), validates SV1 diagnosis pointers,
 * and avoids polluting service dates with DTP*431 illness-onset dates.
 */

import { toCsv } from "@/lib/csv";
import { validateNpi } from "@/lib/npi-luhn";
import {
  formatIcd10Code,
  formatX12Date,
  parseX12Amount,
  tokenizeX12,
  type X12Delimiters,
  type X12Segment,
} from "@/lib/edi/x12-core";

export interface Edi837Diagnosis {
  pointer: number;
  qualifier: string;
  rawCode: string;
  formattedCode: string;
  isPrincipal: boolean;
}

export interface Edi837ServiceLine {
  lineNumber: number;
  serviceType: "SV1" | "SV2";
  procedureCode: string;
  modifiers: string[];
  revenueCode: string;
  chargeAmount: number;
  unitBasis: string;
  units: number;
  placeOfService: string;
  serviceDate: string;
  diagnosisPointers: number[];
  linkedDiagnoses: string[];
  lineControlNumber: string;
  lineRenderingProviderName: string;
  lineRenderingProviderNpi: string;
  linePriorAuthNumber: string;
}

export interface Edi837OtherPayer {
  responsibility: string;
  payerName: string;
  payerId: string;
  subscriberName: string;
}

export interface Edi837Claim {
  batchId: string;
  claimId: string;
  totalCharge: number;
  placeOfService: string;
  frequencyCode: string;
  priorAuthNumber: string;
  payerName: string;
  payerId: string;
  payerResponsibility: string;
  billingProviderName: string;
  billingProviderNpi: string;
  billingProviderNpiValid: boolean | null;
  billingProviderTaxonomy: string;
  billingProviderTaxId: string;
  renderingProviderName: string;
  renderingProviderNpi: string;
  renderingProviderNpiValid: boolean | null;
  subscriberName: string;
  subscriberId: string;
  patientName: string;
  statementDate: string;
  onsetDate: string;
  otherPayers: Edi837OtherPayer[];
  diagnoses: Edi837Diagnosis[];
  serviceLines: Edi837ServiceLine[];
}

export interface Edi837Document {
  delimiters: X12Delimiters;
  warnings: string[];
  segmentCount: number;
  segments: X12Segment[];
  transactionFormat:
    | "837P (Professional)"
    | "837I (Institutional)"
    | "837D (Dental)"
    | "837 (Generic)";
  version: string | null;
  batchId: string;
  creationDate: string;
  submitterName: string;
  receiverName: string;
  claims: Edi837Claim[];
  totals: {
    claimCount: number;
    serviceLineCount: number;
    totalBilled: number;
    uniqueBillingNpis: string[];
    uniqueRenderingNpis: string[];
  };
}

const PAYER_RESPONSIBILITY_MAP: Record<string, string> = {
  P: "Primary",
  S: "Secondary",
  T: "Tertiary",
};

function detect837Format(
  version: string | null
): Edi837Document["transactionFormat"] {
  const v = (version || "").toUpperCase();
  if (v.includes("X222")) return "837P (Professional)";
  if (v.includes("X223")) return "837I (Institutional)";
  if (v.includes("X224")) return "837D (Dental)";
  return "837 (Generic)";
}

function formatNm1Name(elements: string[]): string {
  const entityType = elements[2] || "";
  const lastOrOrg = elements[3] || "";
  const first = elements[4] || "";
  const middle = elements[5] || "";
  if (entityType === "2" || !first) {
    return lastOrOrg;
  }
  return [first, middle, lastOrOrg].filter(Boolean).join(" ");
}

export function parseEdi837(rawInput: string): Edi837Document {
  const tokenized = tokenizeX12(rawInput);
  const warnings = [...tokenized.warnings];
  const { componentSeparator } = tokenized.delimiters;
  const version = tokenized.stVersion || tokenized.gsVersion;

  if (tokenized.stTransactionSet && tokenized.stTransactionSet !== "837") {
    warnings.push(
      `Expected Transaction Set 837, found ${tokenized.stTransactionSet}. Output may be incomplete.`
    );
  }

  let activeBatchId = "";
  let firstBatchId = "";
  let creationDate = "";
  let submitterName = "";
  let receiverName = "";

  // Hierarchical context tracked across HL loops (strictly isolated from claim-level 2320/2330 COB loops)
  let currentHlLevel: "20" | "22" | "23" | null = null;
  let billingProvider = {
    name: "",
    npi: "",
    taxonomy: "",
    taxId: "",
  };
  let subscriber = {
    name: "",
    id: "",
    payerName: "",
    payerId: "",
    responsibility: "",
  };
  let patientName = "";

  const claims: Edi837Claim[] = [];
  let currentClaim: Edi837Claim | null = null;
  let currentLine: Edi837ServiceLine | null = null;
  let currentOtherPayer: Edi837OtherPayer | null = null;

  for (const seg of tokenized.segments) {
    const el = seg.elements;

    switch (seg.tag) {
      case "ST": {
        currentClaim = null;
        currentLine = null;
        currentOtherPayer = null;
        currentHlLevel = null;
        break;
      }

      case "SE": {
        currentClaim = null;
        currentLine = null;
        currentOtherPayer = null;
        break;
      }

      case "BHT": {
        activeBatchId = el[3] || "";
        if (!firstBatchId) firstBatchId = activeBatchId;
        if (!creationDate) creationDate = formatX12Date(el[4]);
        break;
      }

      case "HL": {
        const level = el[3] || "";
        currentClaim = null;
        currentLine = null;
        currentOtherPayer = null;
        if (level === "20") {
          currentHlLevel = "20";
          billingProvider = { name: "", npi: "", taxonomy: "", taxId: "" };
          subscriber = {
            name: "",
            id: "",
            payerName: "",
            payerId: "",
            responsibility: "",
          };
          patientName = "";
        } else if (level === "22") {
          currentHlLevel = "22";
          subscriber = {
            name: "",
            id: "",
            payerName: "",
            payerId: "",
            responsibility: "",
          };
          patientName = "";
        } else if (level === "23") {
          currentHlLevel = "23";
          patientName = "";
        }
        break;
      }

      case "PRV": {
        if (
          !currentClaim &&
          currentHlLevel === "20" &&
          (el[1] === "BI" || el[2] === "PXC")
        ) {
          billingProvider.taxonomy = el[3] || "";
        }
        break;
      }

      case "SBR": {
        const resp =
          PAYER_RESPONSIBILITY_MAP[(el[1] || "").toUpperCase()] ?? (el[1] || "");
        if (!currentClaim) {
          // Loop 2000B Subscriber
          subscriber.responsibility = resp;
        } else {
          // Loop 2320 Other Subscriber Information (COB) — do NOT mutate outer subscriber
          currentOtherPayer = {
            responsibility: resp,
            payerName: "",
            payerId: "",
            subscriberName: "",
          };
          currentClaim.otherPayers.push(currentOtherPayer);
        }
        break;
      }

      case "NM1": {
        const role = (el[1] || "").toUpperCase();
        const name = formatNm1Name(el);
        const idQual = (el[8] || "").toUpperCase();
        const idVal = el[9] || "";

        if (role === "41") {
          submitterName = name;
        } else if (role === "40") {
          receiverName = name;
        } else if (role === "85" && !currentClaim) {
          billingProvider.name = name;
          if (idQual === "XX" || idVal) billingProvider.npi = idVal;
        } else if (role === "IL") {
          if (!currentClaim) {
            // Loop 2010BA Primary Subscriber
            subscriber.name = name;
            subscriber.id = idVal;
          } else if (currentOtherPayer) {
            // Loop 2330A Other Subscriber — isolated to currentClaim.otherPayers
            currentOtherPayer.subscriberName = name;
          }
        } else if (role === "PR") {
          if (!currentClaim) {
            // Loop 2010BB Payer
            subscriber.payerName = name;
            subscriber.payerId = idVal;
          } else if (currentOtherPayer) {
            // Loop 2330B Other Payer
            currentOtherPayer.payerName = name;
            currentOtherPayer.payerId = idVal;
          }
        } else if (role === "QC" && !currentClaim) {
          patientName = name;
        } else if (role === "82") {
          if (currentLine) {
            // Loop 2420A Line-Level Rendering Provider (does not overwrite claim-level 2310B)
            currentLine.lineRenderingProviderName = name;
            currentLine.lineRenderingProviderNpi = idVal;
          } else if (currentClaim) {
            // Loop 2310B Claim-Level Rendering Provider
            currentClaim.renderingProviderName = name;
            currentClaim.renderingProviderNpi = idVal;
            currentClaim.renderingProviderNpiValid = idVal
              ? validateNpi(idVal).isValid
              : null;
          }
        }
        break;
      }

      case "REF": {
        const qual = (el[1] || "").toUpperCase();
        const val = el[2] || "";
        if (
          !currentClaim &&
          currentHlLevel === "20" &&
          (qual === "EI" || qual === "SY")
        ) {
          billingProvider.taxId = val;
        } else if (currentLine && qual === "6R") {
          currentLine.lineControlNumber = val;
        } else if (currentLine && qual === "G1") {
          // Line-level Prior Authorization (Loop 2400 REF*G1)
          currentLine.linePriorAuthNumber = val;
        } else if (currentClaim && qual === "G1") {
          // Claim-level Prior Authorization (Loop 2300 REF*G1)
          currentClaim.priorAuthNumber = val;
        }
        break;
      }

      case "CLM": {
        currentLine = null;
        currentOtherPayer = null;
        const posComposite = (el[5] || "").split(componentSeparator);
        const billingNpi = billingProvider.npi;
        currentClaim = {
          batchId: activeBatchId,
          claimId: el[1] || "",
          totalCharge: parseX12Amount(el[2]),
          placeOfService: posComposite[0] || "",
          frequencyCode: posComposite[2] || "",
          priorAuthNumber: "",
          payerName: subscriber.payerName,
          payerId: subscriber.payerId,
          payerResponsibility: subscriber.responsibility || "Primary",
          billingProviderName: billingProvider.name,
          billingProviderNpi: billingNpi,
          billingProviderNpiValid: billingNpi
            ? validateNpi(billingNpi).isValid
            : null,
          billingProviderTaxonomy: billingProvider.taxonomy,
          billingProviderTaxId: billingProvider.taxId,
          renderingProviderName: "",
          renderingProviderNpi: "",
          renderingProviderNpiValid: null,
          subscriberName: subscriber.name,
          subscriberId: subscriber.id,
          patientName: patientName || subscriber.name,
          statementDate: "",
          onsetDate: "",
          otherPayers: [],
          diagnoses: [],
          serviceLines: [],
        };
        claims.push(currentClaim);
        break;
      }

      case "HI": {
        if (!currentClaim) break;
        for (let i = 1; i < el.length; i++) {
          const item = el[i];
          if (!item) continue;
          const parts = item.split(componentSeparator);
          const qualifier = (parts[0] || "").toUpperCase();
          const rawCode = parts[1] || "";
          if (!rawCode) continue;
          if (["ABK", "ABF", "BK", "BF", "ABJ", "APR"].includes(qualifier)) {
            currentClaim.diagnoses.push({
              pointer: currentClaim.diagnoses.length + 1,
              qualifier,
              rawCode,
              formattedCode: formatIcd10Code(rawCode),
              isPrincipal: qualifier === "ABK" || qualifier === "BK",
            });
          }
        }
        break;
      }

      case "SV1": {
        if (!currentClaim) break;
        const procParts = (el[1] || "").split(componentSeparator);
        const procedureCode = procParts[1] || procParts[0] || "";
        const modifiers = procParts.slice(2).filter(Boolean);
        const rawPointerTokens = (el[7] || "")
          .split(componentSeparator)
          .map((t) => t.trim())
          .filter(Boolean);

        const diagnosisPointers: number[] = [];
        const linkedDiagnoses: string[] = [];

        if (rawPointerTokens.length > 4) {
          warnings.push(
            `Claim ${currentClaim.claimId} line ${currentClaim.serviceLines.length + 1}: SV107 lists ${rawPointerTokens.length} diagnosis pointers (X12 837P allows up to 4).`
          );
        }

        for (const token of rawPointerTokens) {
          if (!/^\d+$/.test(token)) {
            warnings.push(
              `Claim ${currentClaim.claimId} line ${currentClaim.serviceLines.length + 1}: non-numeric diagnosis pointer "${token}".`
            );
            continue;
          }
          const ptr = Number(token);
          if (ptr < 1 || ptr > 12) {
            warnings.push(
              `Claim ${currentClaim.claimId} line ${currentClaim.serviceLines.length + 1}: diagnosis pointer ${ptr} outside valid X12 range (1–12).`
            );
            continue;
          }
          diagnosisPointers.push(ptr);
          const dx = currentClaim.diagnoses[ptr - 1];
          if (dx) {
            linkedDiagnoses.push(dx.formattedCode);
          } else {
            warnings.push(
              `Claim ${currentClaim.claimId} line ${currentClaim.serviceLines.length + 1}: diagnosis pointer ${ptr} has no matching HI diagnosis (claim has ${currentClaim.diagnoses.length}).`
            );
          }
        }

        currentLine = {
          lineNumber: currentClaim.serviceLines.length + 1,
          serviceType: "SV1",
          procedureCode,
          modifiers,
          revenueCode: "",
          chargeAmount: parseX12Amount(el[2]),
          unitBasis: el[3] || "UN",
          units: el[4] ? parseX12Amount(el[4]) : 1,
          placeOfService: el[5] || currentClaim.placeOfService,
          serviceDate: "",
          diagnosisPointers,
          linkedDiagnoses,
          lineControlNumber: "",
          lineRenderingProviderName: "",
          lineRenderingProviderNpi: "",
          linePriorAuthNumber: "",
        };
        currentClaim.serviceLines.push(currentLine);
        break;
      }

      case "SV2": {
        if (!currentClaim) break;
        const procParts = (el[2] || "").split(componentSeparator);
        const procedureCode = procParts[1] || procParts[0] || "";
        const modifiers = procParts.slice(2).filter(Boolean);

        // X12 837I SV2 institutional lines do not carry diagnosis pointers; leave linkedDiagnoses empty
        currentLine = {
          lineNumber: currentClaim.serviceLines.length + 1,
          serviceType: "SV2",
          procedureCode,
          modifiers,
          revenueCode: el[1] || "",
          chargeAmount: parseX12Amount(el[3]),
          unitBasis: el[4] || "UN",
          units: el[5] ? parseX12Amount(el[5]) : 1,
          placeOfService: currentClaim.placeOfService,
          serviceDate: "",
          diagnosisPointers: [],
          linkedDiagnoses: [],
          lineControlNumber: "",
          lineRenderingProviderName: "",
          lineRenderingProviderNpi: "",
          linePriorAuthNumber: "",
        };
        currentClaim.serviceLines.push(currentLine);
        break;
      }

      case "DTP": {
        const qual = el[1] || "";
        const formatted = formatX12Date(el[3]);
        if (currentLine && qual === "472") {
          currentLine.serviceDate = formatted;
        } else if (currentClaim) {
          if (qual === "434" || qual === "472") {
            if (!currentClaim.statementDate) {
              currentClaim.statementDate = formatted;
            }
          } else if (qual === "431") {
            // Illness onset date kept separate so it never masquerades as Service Date
            currentClaim.onsetDate = formatted;
          }
        }
        break;
      }

      default:
        break;
    }
  }

  let totalBilled = 0;
  let serviceLineCount = 0;
  const billingNpis = new Set<string>();
  const renderingNpis = new Set<string>();

  for (const claim of claims) {
    totalBilled += claim.totalCharge;
    serviceLineCount += claim.serviceLines.length;
    if (claim.billingProviderNpi) billingNpis.add(claim.billingProviderNpi);
    if (claim.renderingProviderNpi) renderingNpis.add(claim.renderingProviderNpi);
    for (const line of claim.serviceLines) {
      if (line.lineRenderingProviderNpi) {
        renderingNpis.add(line.lineRenderingProviderNpi);
      }
    }
  }

  return {
    delimiters: tokenized.delimiters,
    warnings,
    segmentCount: tokenized.segments.length,
    segments: tokenized.segments,
    transactionFormat: detect837Format(version),
    version,
    batchId: firstBatchId,
    creationDate,
    submitterName,
    receiverName,
    claims,
    totals: {
      claimCount: claims.length,
      serviceLineCount,
      totalBilled: Math.round(totalBilled * 100) / 100,
      uniqueBillingNpis: Array.from(billingNpis),
      uniqueRenderingNpis: Array.from(renderingNpis),
    },
  };
}

export function export837ServiceLinesCsv(doc: Edi837Document): string {
  const headers = [
    "Batch ID",
    "Transaction Format",
    "Claim ID",
    "Payer Name",
    "Payer ID",
    "Billing Provider",
    "Billing NPI",
    "Billing Taxonomy",
    "Rendering Provider",
    "Rendering NPI",
    "Patient Name",
    "Subscriber ID",
    "Line #",
    "Service Date",
    "POS",
    "Revenue Code",
    "CPT / HCPCS",
    "Modifiers",
    "Units",
    "Line Charge",
    "Diagnosis Pointers",
    "Linked ICD-10 Codes",
    "All Claim ICD-10 Codes",
  ];

  const rows: Array<Array<string | number>> = [];

  for (const claim of doc.claims) {
    const allDx = claim.diagnoses.map((d) => d.formattedCode).join("; ");
    if (claim.serviceLines.length === 0) {
      rows.push([
        claim.batchId || doc.batchId,
        doc.transactionFormat,
        claim.claimId,
        claim.payerName,
        claim.payerId,
        claim.billingProviderName,
        claim.billingProviderNpi,
        claim.billingProviderTaxonomy,
        claim.renderingProviderName,
        claim.renderingProviderNpi,
        claim.patientName,
        claim.subscriberId,
        0,
        claim.statementDate,
        claim.placeOfService,
        "",
        "",
        "",
        0,
        claim.totalCharge.toFixed(2),
        "",
        "",
        allDx,
      ]);
      continue;
    }

    for (const line of claim.serviceLines) {
      rows.push([
        claim.batchId || doc.batchId,
        doc.transactionFormat,
        claim.claimId,
        claim.payerName,
        claim.payerId,
        claim.billingProviderName,
        claim.billingProviderNpi,
        claim.billingProviderTaxonomy,
        line.lineRenderingProviderName || claim.renderingProviderName,
        line.lineRenderingProviderNpi || claim.renderingProviderNpi,
        claim.patientName,
        claim.subscriberId,
        line.lineNumber,
        line.serviceDate || claim.statementDate,
        line.placeOfService,
        line.revenueCode,
        line.procedureCode,
        line.modifiers.join(":"),
        line.units,
        line.chargeAmount.toFixed(2),
        line.diagnosisPointers.join(":"),
        line.linkedDiagnoses.join("; "),
        allDx,
      ]);
    }
  }

  return toCsv(headers, rows, { includeBom: true });
}

export function export837ClaimsCsv(doc: Edi837Document): string {
  const headers = [
    "Batch ID",
    "Claim ID",
    "Payer Name",
    "Billing Provider",
    "Billing NPI",
    "Rendering Provider",
    "Rendering NPI",
    "Patient Name",
    "POS",
    "Service Lines",
    "Total Claim Charge",
    "Principal ICD-10",
    "All ICD-10 Codes",
  ];

  const rows = doc.claims.map((claim) => [
    claim.batchId || doc.batchId,
    claim.claimId,
    claim.payerName,
    claim.billingProviderName,
    claim.billingProviderNpi,
    claim.renderingProviderName,
    claim.renderingProviderNpi,
    claim.patientName,
    claim.placeOfService,
    claim.serviceLines.length,
    claim.totalCharge.toFixed(2),
    claim.diagnoses[0]?.formattedCode ?? "",
    claim.diagnoses.map((d) => d.formattedCode).join("; "),
  ]);

  return toCsv(headers, rows, { includeBom: true });
}
