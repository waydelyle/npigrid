/**
 * 100% Local In-Browser ASC X12 835 (005010X221A1) Electronic Remittance Advice (ERA) Parser.
 * Zero server upload — all parsing and CSV export executes strictly in browser memory.
 */

import {
  ADJUSTMENT_GROUP_CODES,
  lookupCarc,
  lookupRarc,
  type AdjustmentGroupCode,
} from "@/data/carc-rarc-codes";
import { toCsv } from "@/lib/csv";
import {
  formatX12Date,
  maskFinancialNumber,
  parseX12Amount,
  tokenizeX12,
  type X12Delimiters,
  type X12Segment,
} from "@/lib/edi/x12-core";

export interface Edi835Party {
  name: string;
  idQualifier: string;
  idCode: string;
  taxId: string;
  addressLine: string;
  cityStateZip: string;
}

export interface Edi835Adjustment {
  groupCode: string;
  groupName: string;
  reasonCode: string;
  reasonTitle: string;
  reasonDescription: string;
  actionType: string;
  amount: number;
  quantity: number | null;
}

export interface Edi835Remark {
  code: string;
  title: string;
  description: string;
}

export interface Edi835ServiceLine {
  lineNumber: number;
  procedureQualifier: string;
  procedureCode: string;
  modifiers: string[];
  revenueCode: string;
  serviceDate: string;
  billedAmount: number;
  paidAmount: number;
  allowedAmount: number | null;
  units: number;
  adjustments: Edi835Adjustment[];
  remarks: Edi835Remark[];
}

export interface Edi835Claim {
  claimId: string;
  statusCode: string;
  statusLabel: string;
  billedAmount: number;
  paidAmount: number;
  patientResponsibility: number;
  filingIndicator: string;
  payerControlNumber: string;
  patientName: string;
  patientId: string;
  renderingProvider: string;
  renderingNpi: string;
  statementFrom: string;
  statementTo: string;
  claimAdjustments: Edi835Adjustment[];
  claimRemarks: Edi835Remark[];
  serviceLines: Edi835ServiceLine[];
}

export interface Edi835ProviderAdjustment {
  providerId: string;
  fiscalPeriodDate: string;
  reasonCode: string;
  referenceId: string;
  amount: number;
}

export interface Edi835Document {
  delimiters: X12Delimiters;
  warnings: string[];
  segmentCount: number;
  segments: X12Segment[];
  isaControlNumber: string | null;
  version: string | null;
  payment: {
    handlingCode: string;
    totalPaid: number;
    creditDebitFlag: string;
    paymentMethod: string;
    paymentMethodLabel: string;
    effectiveDate: string;
    traceNumber: string;
    originatingPayerId: string;
    productionDate: string;
    routingMasked: string;
    accountMasked: string;
  };
  payer: Edi835Party;
  payee: Edi835Party;
  claims: Edi835Claim[];
  providerAdjustments: Edi835ProviderAdjustment[];
  totals: {
    claimCount: number;
    serviceLineCount: number;
    totalBilled: number;
    totalClaimPaid: number;
    totalPatientResponsibility: number;
    totalContractualAdjustments: number;
    totalOtherAdjustments: number;
    totalPlbAdjustments: number;
    reconciledNetPayment: number;
    balancesWithBpr: boolean;
  };
}

const CLAIM_STATUS_LABELS: Record<string, string> = {
  "1": "Processed as Primary",
  "2": "Processed as Secondary",
  "3": "Processed as Tertiary",
  "4": "Denied",
  "19": "Processed as Primary, Forwarded to Additional Payer(s)",
  "20": "Processed as Secondary, Forwarded to Additional Payer(s)",
  "21": "Processed as Tertiary, Forwarded to Additional Payer(s)",
  "22": "Reversal of Previous Payment",
  "23": "Not Our Claim, Forwarded to Additional Payer(s)",
  "25": "Predetermination Pricing Only — No Payment",
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  ACH: "ACH / Electronic Funds Transfer (EFT)",
  CHK: "Paper Check",
  NON: "Non-Payment Data (Zero Remittance)",
  BOP: "Financial Institution Option",
  FWT: "Federal Reserve Funds / Wire Transfer",
  SWT: "SWIFT Wire",
};

function emptyParty(): Edi835Party {
  return {
    name: "",
    idQualifier: "",
    idCode: "",
    taxId: "",
    addressLine: "",
    cityStateZip: "",
  };
}

function parseCasSegment(elements: string[]): Edi835Adjustment[] {
  const groupCode = (elements[1] || "").toUpperCase();
  const groupInfo =
    ADJUSTMENT_GROUP_CODES[groupCode as AdjustmentGroupCode] ?? null;
  const results: Edi835Adjustment[] = [];

  // CAS carries up to 6 triplets: (reasonCode, amount, quantity) at indices 2,5,8,11,14,17
  for (let i = 2; i < elements.length; i += 3) {
    const reasonCode = (elements[i] || "").trim().toUpperCase();
    const amountRaw = elements[i + 1];
    const qtyRaw = elements[i + 2];
    if (!reasonCode && !amountRaw) continue;

    const carc = lookupCarc(reasonCode);
    results.push({
      groupCode,
      groupName: groupInfo?.name ?? groupCode,
      reasonCode,
      reasonTitle: carc?.shortTitle ?? `CARC ${reasonCode}`,
      reasonDescription:
        carc?.officialDescription ??
        "Unlisted X12 Claim Adjustment Reason Code — inspect payer remittance notice.",
      actionType: carc?.actionType ?? "Review Payer Policy",
      amount: parseX12Amount(amountRaw),
      quantity: qtyRaw ? parseX12Amount(qtyRaw) : null,
    });
  }

  return results;
}

function buildRemark(code: string): Edi835Remark {
  const clean = code.trim().toUpperCase();
  const rarc = lookupRarc(clean);
  return {
    code: clean,
    title: rarc?.shortTitle ?? `RARC ${clean}`,
    description:
      rarc?.officialDescription ??
      "Remittance Advice Remark Code — review paired CARC and payer instructions.",
  };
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

export function parseEdi835(rawInput: string): Edi835Document {
  const tokenized = tokenizeX12(rawInput);
  const warnings = [...tokenized.warnings];
  const { componentSeparator } = tokenized.delimiters;

  if (
    tokenized.stTransactionSet &&
    tokenized.stTransactionSet !== "835"
  ) {
    warnings.push(
      `Expected Transaction Set 835, found ${tokenized.stTransactionSet}. Output may be incomplete.`
    );
  }

  const payment = {
    handlingCode: "",
    totalPaid: 0,
    creditDebitFlag: "",
    paymentMethod: "",
    paymentMethodLabel: "",
    effectiveDate: "",
    traceNumber: "",
    originatingPayerId: "",
    productionDate: "",
    routingMasked: "",
    accountMasked: "",
  };

  const payer = emptyParty();
  const payee = emptyParty();
  const claims: Edi835Claim[] = [];
  const providerAdjustments: Edi835ProviderAdjustment[] = [];

  let activeParty: "PR" | "PE" | null = null;
  let currentClaim: Edi835Claim | null = null;
  let currentService: Edi835ServiceLine | null = null;

  for (const seg of tokenized.segments) {
    const el = seg.elements;

    switch (seg.tag) {
      case "BPR": {
        payment.handlingCode = el[1] || "";
        payment.totalPaid = parseX12Amount(el[2]);
        payment.creditDebitFlag = el[3] || "";
        payment.paymentMethod = (el[4] || "").toUpperCase();
        payment.paymentMethodLabel =
          PAYMENT_METHOD_LABELS[payment.paymentMethod] ?? payment.paymentMethod;
        payment.routingMasked = maskFinancialNumber(el[7] || el[13]);
        payment.accountMasked = maskFinancialNumber(el[9] || el[15]);
        payment.effectiveDate = formatX12Date(el[16]);
        break;
      }

      case "TRN": {
        payment.traceNumber = el[2] || "";
        payment.originatingPayerId = el[3] || "";
        break;
      }

      case "DTM": {
        const qualifier = el[1] || "";
        const formatted = formatX12Date(el[2]);
        if (qualifier === "405" && !currentClaim) {
          payment.productionDate = formatted;
        } else if (currentService) {
          if (qualifier === "472") {
            currentService.serviceDate = formatted;
          } else if (qualifier === "150") {
            currentService.serviceDate = formatted;
          } else if (qualifier === "151" && currentService.serviceDate) {
            currentService.serviceDate = `${currentService.serviceDate} to ${formatted}`;
          }
        } else if (currentClaim) {
          if (qualifier === "232") {
            currentClaim.statementFrom = formatted;
          } else if (qualifier === "233") {
            currentClaim.statementTo = formatted;
          }
        }
        break;
      }

      case "N1": {
        const role = (el[1] || "").toUpperCase();
        if (role === "PR") {
          activeParty = "PR";
          payer.name = el[2] || "";
          payer.idQualifier = el[3] || "";
          payer.idCode = el[4] || "";
        } else if (role === "PE") {
          activeParty = "PE";
          payee.name = el[2] || "";
          payee.idQualifier = el[3] || "";
          payee.idCode = el[4] || "";
        } else {
          activeParty = null;
        }
        break;
      }

      case "N3": {
        const target = activeParty === "PR" ? payer : activeParty === "PE" ? payee : null;
        if (target && !currentClaim) {
          target.addressLine = [el[1], el[2]].filter(Boolean).join(", ");
        }
        break;
      }

      case "N4": {
        const target = activeParty === "PR" ? payer : activeParty === "PE" ? payee : null;
        if (target && !currentClaim) {
          target.cityStateZip = [el[1], el[2], el[3]].filter(Boolean).join(", ");
        }
        break;
      }

      case "REF": {
        const qualifier = (el[1] || "").toUpperCase();
        const value = el[2] || "";
        if (!currentClaim && activeParty === "PE" && qualifier === "TJ") {
          payee.taxId = value;
        } else if (!currentClaim && activeParty === "PR" && (qualifier === "2U" || qualifier === "EO")) {
          if (!payer.idCode) payer.idCode = value;
        }
        break;
      }

      case "CLP": {
        activeParty = null;
        currentService = null;
        const statusCode = el[2] || "";
        currentClaim = {
          claimId: el[1] || "",
          statusCode,
          statusLabel: CLAIM_STATUS_LABELS[statusCode] ?? `Status ${statusCode}`,
          billedAmount: parseX12Amount(el[3]),
          paidAmount: parseX12Amount(el[4]),
          patientResponsibility: parseX12Amount(el[5]),
          filingIndicator: el[6] || "",
          payerControlNumber: el[7] || "",
          patientName: "",
          patientId: "",
          renderingProvider: "",
          renderingNpi: "",
          statementFrom: "",
          statementTo: "",
          claimAdjustments: [],
          claimRemarks: [],
          serviceLines: [],
        };
        claims.push(currentClaim);
        break;
      }

      case "NM1": {
        if (!currentClaim) break;
        const entityCode = (el[1] || "").toUpperCase();
        if (entityCode === "QC") {
          currentClaim.patientName = formatNm1Name(el);
          currentClaim.patientId = el[9] || "";
        } else if (entityCode === "82") {
          currentClaim.renderingProvider = formatNm1Name(el);
          currentClaim.renderingNpi = el[9] || "";
        }
        break;
      }

      case "MOA":
      case "MIA": {
        if (!currentClaim) break;
        // MOA03..MOA07 hold RARC remark codes on outpatient/professional claims
        const remarkIndices = seg.tag === "MOA" ? [3, 4, 5, 6, 7] : [5, 20, 21, 22, 23];
        for (const idx of remarkIndices) {
          const code = (el[idx] || "").trim();
          if (code) {
            currentClaim.claimRemarks.push(buildRemark(code));
          }
        }
        break;
      }

      case "SVC": {
        if (!currentClaim) break;
        const composite = (el[1] || "").split(componentSeparator);
        const procedureQualifier = composite[0] || "";
        const procedureCode = composite[1] || composite[0] || "";
        const modifiers = composite.slice(2).filter(Boolean);

        currentService = {
          lineNumber: currentClaim.serviceLines.length + 1,
          procedureQualifier,
          procedureCode,
          modifiers,
          revenueCode: el[4] || "",
          serviceDate: "",
          billedAmount: parseX12Amount(el[2]),
          paidAmount: parseX12Amount(el[3]),
          allowedAmount: null,
          units: el[5] ? parseX12Amount(el[5]) : 1,
          adjustments: [],
          remarks: [],
        };
        currentClaim.serviceLines.push(currentService);
        break;
      }

      case "CAS": {
        const adjustments = parseCasSegment(el);
        if (currentService) {
          currentService.adjustments.push(...adjustments);
        } else if (currentClaim) {
          currentClaim.claimAdjustments.push(...adjustments);
        }
        break;
      }

      case "AMT": {
        const qualifier = (el[1] || "").toUpperCase();
        if (currentService && qualifier === "B6") {
          currentService.allowedAmount = parseX12Amount(el[2]);
        }
        break;
      }

      case "LQ": {
        const qualifier = (el[1] || "").toUpperCase();
        const code = (el[2] || "").trim();
        if ((qualifier === "HE" || qualifier === "RX") && code) {
          const remark = buildRemark(code);
          if (currentService) {
            currentService.remarks.push(remark);
          } else if (currentClaim) {
            currentClaim.claimRemarks.push(remark);
          }
        }
        break;
      }

      case "PLB": {
        const providerId = el[1] || "";
        const fiscalPeriodDate = formatX12Date(el[2]);
        // PLB pairs: (composite reason:refId, amount) at indices 3,5,7,9,11,13
        for (let i = 3; i < el.length; i += 2) {
          const composite = (el[i] || "").split(componentSeparator);
          const amountRaw = el[i + 1];
          if (!composite[0] && !amountRaw) continue;
          providerAdjustments.push({
            providerId,
            fiscalPeriodDate,
            reasonCode: composite[0] || "",
            referenceId: composite[1] || "",
            amount: parseX12Amount(amountRaw),
          });
        }
        break;
      }

      default:
        break;
    }
  }

  let totalBilled = 0;
  let totalClaimPaid = 0;
  let totalPatientResponsibility = 0;
  let totalContractualAdjustments = 0;
  let totalOtherAdjustments = 0;
  let serviceLineCount = 0;

  for (const claim of claims) {
    totalBilled += claim.billedAmount;
    totalClaimPaid += claim.paidAmount;
    totalPatientResponsibility += claim.patientResponsibility;
    serviceLineCount += claim.serviceLines.length;

    const allAdj = [
      ...claim.claimAdjustments,
      ...claim.serviceLines.flatMap((s) => s.adjustments),
    ];
    for (const adj of allAdj) {
      if (adj.groupCode === "CO") {
        totalContractualAdjustments += adj.amount;
      } else if (adj.groupCode !== "PR") {
        totalOtherAdjustments += adj.amount;
      }
    }
  }

  const totalPlbAdjustments = providerAdjustments.reduce(
    (acc, item) => acc + item.amount,
    0
  );
  // In X12 835, positive PLB amounts reduce provider payment; negative PLB amounts increase it.
  const reconciledNetPayment =
    Math.round((totalClaimPaid - totalPlbAdjustments) * 100) / 100;
  const balancesWithBpr =
    Math.abs(reconciledNetPayment - payment.totalPaid) < 0.015;

  return {
    delimiters: tokenized.delimiters,
    warnings,
    segmentCount: tokenized.segments.length,
    segments: tokenized.segments,
    isaControlNumber: tokenized.isaControlNumber,
    version: tokenized.stVersion || tokenized.gsVersion,
    payment,
    payer,
    payee,
    claims,
    providerAdjustments,
    totals: {
      claimCount: claims.length,
      serviceLineCount,
      totalBilled: Math.round(totalBilled * 100) / 100,
      totalClaimPaid: Math.round(totalClaimPaid * 100) / 100,
      totalPatientResponsibility:
        Math.round(totalPatientResponsibility * 100) / 100,
      totalContractualAdjustments:
        Math.round(totalContractualAdjustments * 100) / 100,
      totalOtherAdjustments: Math.round(totalOtherAdjustments * 100) / 100,
      totalPlbAdjustments: Math.round(totalPlbAdjustments * 100) / 100,
      reconciledNetPayment,
      balancesWithBpr,
    },
  };
}

export function export835ServiceLinesCsv(doc: Edi835Document): string {
  const headers = [
    "Payment Date",
    "Trace / EFT #",
    "Payer Name",
    "Payee Name",
    "Payee NPI",
    "Claim ID",
    "Payer ICN",
    "Claim Status",
    "Patient Name",
    "Rendering Provider",
    "Rendering NPI",
    "Line #",
    "Service Date",
    "CPT / HCPCS",
    "Modifiers",
    "Units",
    "Line Billed",
    "Line Allowed",
    "Line Paid",
    "CARC Adjustments",
    "RARC Remarks",
  ];

  const rows: Array<Array<string | number>> = [];

  for (const claim of doc.claims) {
    if (claim.serviceLines.length === 0) {
      rows.push([
        doc.payment.effectiveDate,
        doc.payment.traceNumber,
        doc.payer.name,
        doc.payee.name,
        doc.payee.idCode,
        claim.claimId,
        claim.payerControlNumber,
        `${claim.statusCode} - ${claim.statusLabel}`,
        claim.patientName,
        claim.renderingProvider,
        claim.renderingNpi,
        0,
        claim.statementFrom,
        "",
        "",
        0,
        claim.billedAmount.toFixed(2),
        "",
        claim.paidAmount.toFixed(2),
        claim.claimAdjustments
          .map((a) => `${a.groupCode}-${a.reasonCode}: ${a.amount.toFixed(2)}`)
          .join("; "),
        claim.claimRemarks.map((r) => r.code).join("; "),
      ]);
      continue;
    }

    for (const line of claim.serviceLines) {
      rows.push([
        doc.payment.effectiveDate,
        doc.payment.traceNumber,
        doc.payer.name,
        doc.payee.name,
        doc.payee.idCode,
        claim.claimId,
        claim.payerControlNumber,
        `${claim.statusCode} - ${claim.statusLabel}`,
        claim.patientName,
        claim.renderingProvider,
        claim.renderingNpi,
        line.lineNumber,
        line.serviceDate || claim.statementFrom,
        line.procedureCode,
        line.modifiers.join(":"),
        line.units,
        line.billedAmount.toFixed(2),
        line.allowedAmount !== null ? line.allowedAmount.toFixed(2) : "",
        line.paidAmount.toFixed(2),
        line.adjustments
          .map((a) => `${a.groupCode}-${a.reasonCode}: ${a.amount.toFixed(2)}`)
          .join("; "),
        line.remarks.map((r) => r.code).join("; "),
      ]);
    }
  }

  return toCsv(headers, rows, { includeBom: true });
}

export function export835ClaimsCsv(doc: Edi835Document): string {
  const headers = [
    "Payment Date",
    "Trace / EFT #",
    "Payer Name",
    "Payee NPI",
    "Claim ID",
    "Payer ICN",
    "Status Code",
    "Status Label",
    "Patient Name",
    "Rendering Provider",
    "Rendering NPI",
    "Service Lines",
    "Total Billed",
    "Total Paid",
    "Patient Responsibility",
    "CARC Summary",
  ];

  const rows = doc.claims.map((claim) => {
    const allAdj = [
      ...claim.claimAdjustments,
      ...claim.serviceLines.flatMap((s) => s.adjustments),
    ];
    return [
      doc.payment.effectiveDate,
      doc.payment.traceNumber,
      doc.payer.name,
      doc.payee.idCode,
      claim.claimId,
      claim.payerControlNumber,
      claim.statusCode,
      claim.statusLabel,
      claim.patientName,
      claim.renderingProvider,
      claim.renderingNpi,
      claim.serviceLines.length,
      claim.billedAmount.toFixed(2),
      claim.paidAmount.toFixed(2),
      claim.patientResponsibility.toFixed(2),
      allAdj
        .map((a) => `${a.groupCode}-${a.reasonCode} ($${a.amount.toFixed(2)})`)
        .join("; "),
    ];
  });

  return toCsv(headers, rows, { includeBom: true });
}
