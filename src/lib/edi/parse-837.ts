/**
 * 100% Local In-Browser ASC X12 837P (005010X222A1) & 837I (005010X223A2) Claim Parser.
 * Zero server upload — all parsing and CSV export executes strictly in browser memory.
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
}

export interface Edi837Claim {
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
  diagnoses: Edi837Diagnosis[];
  serviceLines: Edi837ServiceLine[];
}

export interface Edi837Document {
  delimiters: X12Delimiters;
  warnings: string[];
  segmentCount: number;
  segments: X12Segment[];
  transactionFormat: "837P (Professional)" | "837I (Institutional)" | "837D (Dental)" | "837 (Generic)";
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

function detect837Format(version: string | null): Edi837Document["transactionFormat"] {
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

  if (
    tokenized.stTransactionSet &&
    tokenized.stTransactionSet !== "837"
  ) {
    warnings.push(
      `Expected Transaction Set 837, found ${tokenized.stTransactionSet}. Output may be incomplete.`
    );
  }

  let batchId = "";
  let creationDate = "";
  let submitterName = "";
  let receiverName = "";

  // Hierarchical context tracked across HL loops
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

  for (const seg of tokenized.segments) {
    const el = seg.elements;

    switch (seg.tag) {
      case "BHT": {
        batchId = el[3] || "";
        creationDate = formatX12Date(el[4]);
        break;
      }

      case "HL": {
        const level = el[3] || "";
        currentClaim = null;
        currentLine = null;
        if (level === "20") {
          currentHlLevel = "20";
          billingProvider = { name: "", npi: "", taxonomy: "", taxId: "" };
          subscriber = { name: "", id: "", payerName: "", payerId: "", responsibility: "" };
          patientName = "";
        } else if (level === "22") {
          currentHlLevel = "22";
          subscriber = { name: "", id: "", payerName: "", payerId: "", responsibility: "" };
          patientName = "";
        } else if (level === "23") {
          currentHlLevel = "23";
          patientName = "";
        }
        break;
      }

      case "PRV": {
        if (currentHlLevel === "20" && (el[1] === "BI" || el[2] === "PXC")) {
          billingProvider.taxonomy = el[3] || "";
        }
        break;
      }

      case "SBR": {
        subscriber.responsibility =
          PAYER_RESPONSIBILITY_MAP[(el[1] || "").toUpperCase()] ?? (el[1] || "");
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
        } else if (role === "85") {
          billingProvider.name = name;
          if (idQual === "XX" || idVal) billingProvider.npi = idVal;
        } else if (role === "IL") {
          subscriber.name = name;
          subscriber.id = idVal;
        } else if (role === "PR" && !currentClaim) {
          subscriber.payerName = name;
          subscriber.payerId = idVal;
        } else if (role === "QC") {
          patientName = name;
        } else if (role === "82" && currentClaim) {
          currentClaim.renderingProviderName = name;
          currentClaim.renderingProviderNpi = idVal;
          currentClaim.renderingProviderNpiValid = idVal
            ? validateNpi(idVal).isValid
            : null;
        }
        break;
      }

      case "REF": {
        const qual = (el[1] || "").toUpperCase();
        const val = el[2] || "";
        if (!currentClaim && currentHlLevel === "20" && (qual === "EI" || qual === "SY")) {
          billingProvider.taxId = val;
        } else if (currentLine && qual === "6R") {
          currentLine.lineControlNumber = val;
        } else if (currentClaim && qual === "G1") {
          currentClaim.priorAuthNumber = val;
        }
        break;
      }

      case "CLM": {
        currentLine = null;
        const posComposite = (el[5] || "").split(componentSeparator);
        const billingNpi = billingProvider.npi;
        currentClaim = {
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
          billingProviderNpiValid: billingNpi ? validateNpi(billingNpi).isValid : null,
          billingProviderTaxonomy: billingProvider.taxonomy,
          billingProviderTaxId: billingProvider.taxId,
          renderingProviderName: "",
          renderingProviderNpi: "",
          renderingProviderNpiValid: null,
          subscriberName: subscriber.name,
          subscriberId: subscriber.id,
          patientName: patientName || subscriber.name,
          statementDate: "",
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
          // ICD-10 / ICD-9 diagnosis qualifiers: ABK (principal ICD-10), ABF (other ICD-10), BK/BF (ICD-9)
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
        const pointerParts = (el[7] || "")
          .split(componentSeparator)
          .map((p) => Number.parseInt(p, 10))
          .filter((n) => Number.isFinite(n) && n > 0);

        const linkedDiagnoses = pointerParts
          .map((ptr) => currentClaim!.diagnoses[ptr - 1]?.formattedCode)
          .filter((code): code is string => Boolean(code));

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
          diagnosisPointers: pointerParts,
          linkedDiagnoses,
          lineControlNumber: "",
        };
        currentClaim.serviceLines.push(currentLine);
        break;
      }

      case "SV2": {
        if (!currentClaim) break;
        const procParts = (el[2] || "").split(componentSeparator);
        const procedureCode = procParts[1] || procParts[0] || "";
        const modifiers = procParts.slice(2).filter(Boolean);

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
          linkedDiagnoses: currentClaim.diagnoses.slice(0, 4).map((d) => d.formattedCode),
          lineControlNumber: "",
        };
        currentClaim.serviceLines.push(currentLine);
        break;
      }

      case "DTP": {
        const qual = el[1] || "";
        const formatted = formatX12Date(el[3]);
        if (currentLine && qual === "472") {
          currentLine.serviceDate = formatted;
        } else if (currentClaim && (qual === "434" || qual === "472" || qual === "431")) {
          if (!currentClaim.statementDate) {
            currentClaim.statementDate = formatted;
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
  }

  return {
    delimiters: tokenized.delimiters,
    warnings,
    segmentCount: tokenized.segments.length,
    segments: tokenized.segments,
    transactionFormat: detect837Format(version),
    version,
    batchId,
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
        doc.batchId,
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
        doc.batchId,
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
    doc.batchId,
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
