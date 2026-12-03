import { describe, expect, it } from "vitest";
import { sanitizeCsvCell, toCsv } from "@/lib/csv";
import {
  export835ClaimsCsv,
  export835ServiceLinesCsv,
  parseEdi835,
} from "@/lib/edi/parse-835";
import {
  export837ClaimsCsv,
  export837ServiceLinesCsv,
  parseEdi837,
} from "@/lib/edi/parse-837";
import { SAMPLE_EDI_835 } from "@/lib/edi/sample-835";
import { SAMPLE_EDI_837P } from "@/lib/edi/sample-837";
import { detectX12Delimiters, formatIcd10Code } from "@/lib/edi/x12-core";

describe("X12 Delimiter Detection & CSV Formula Safety", () => {
  it("auto-detects standard and custom delimiters from ISA header", () => {
    const std = detectX12Delimiters(SAMPLE_EDI_835);
    expect(std.delimiters.detectedFromIsa).toBe(true);
    expect(std.delimiters.elementSeparator).toBe("*");
    expect(std.delimiters.componentSeparator).toBe(":");
    expect(std.delimiters.segmentTerminator).toBe("~");

    const customIsa =
      "ISA|00|          |00|          |ZZ|SENDER         |ZZ|RECEIVER       |261115|0930|^|00501|000000001|0|P|>\nGS|HP|A|B|20261115|0930|1|X|005010X221A1\n";
    const custom = detectX12Delimiters(customIsa);
    expect(custom.delimiters.elementSeparator).toBe("|");
    expect(custom.delimiters.componentSeparator).toBe(">");
    expect(custom.delimiters.segmentTerminator).toBe("\n");
  });

  it("formats ICD-10 codes cleanly and neutralizes CSV formula injection", () => {
    expect(formatIcd10Code("I10")).toBe("I10");
    expect(formatIcd10Code("E119")).toBe("E11.9");
    expect(formatIcd10Code("M1711")).toBe("M17.11");

    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(sanitizeCsvCell("@RISK")).toBe("'@RISK");
    expect(sanitizeCsvCell("-45.20")).toBe("-45.20"); // legitimate negative monetary value stays numeric
    expect(toCsv(["A", "B"], [["hello, world", "=1+1"]])).toContain(
      '"hello, world",\'=1+1'
    );
  });
});

describe("X12 835 ERA Parser", () => {
  it("parses synthetic 835 sample with accurate BPR reconciliation and CARC/RARC lookups", () => {
    const doc = parseEdi835(SAMPLE_EDI_835);
    expect(doc.warnings).toHaveLength(0);
    expect(doc.payment.totalPaid).toBe(418.42);
    expect(doc.payment.paymentMethod).toBe("ACH");
    expect(doc.payment.effectiveDate).toBe("2026-11-18");
    expect(doc.payer.name).toContain("MERIDIAN HEALTH PLAN");
    expect(doc.payee.idCode).toBe("1881018208");

    expect(doc.claims).toHaveLength(3);
    expect(doc.totals.totalBilled).toBe(980);
    expect(doc.totals.totalClaimPaid).toBe(418.42);
    expect(doc.totals.totalPatientResponsibility).toBe(120);
    expect(doc.totals.balancesWithBpr).toBe(true);

    // Multi-triplet CAS on Claim 1 Line 1 (CO-45 + CO-253, PR-1 + PR-2)
    const line1 = doc.claims[0].serviceLines[0];
    expect(line1.procedureCode).toBe("99214");
    expect(line1.allowedAmount).toBe(195);
    expect(line1.adjustments).toHaveLength(4);
    expect(line1.adjustments[0].reasonCode).toBe("45");
    expect(line1.adjustments[1].reasonCode).toBe("253");
    expect(line1.adjustments[2].groupCode).toBe("PR");
    expect(line1.adjustments[2].reasonCode).toBe("1");

    // Denied Claim 3 remarks (M15, N519, MA130)
    const claim3 = doc.claims[2];
    expect(claim3.statusCode).toBe("4");
    expect(claim3.serviceLines[1].remarks.map((r) => r.code)).toEqual([
      "N519",
      "MA130",
    ]);

    const serviceCsv = export835ServiceLinesCsv(doc);
    expect(serviceCsv).toContain("99214");
    expect(serviceCsv).toContain("CO-45: 65.00");
    expect(export835ClaimsCsv(doc)).toContain("CLM-2026-1001");
  });

  it("handles PLB provider adjustments and single-line EDI without newlines", () => {
    const singleLine =
      SAMPLE_EDI_835.replace(/\n/g, "").replace(
        "SE*54*0001~",
        "PLB*1881018208*20261231*WO:OVERPAY123*18.42~SE*55*0001~"
      ).replace("BPR*I*418.42*", "BPR*I*400.00*");

    const doc = parseEdi835(singleLine);
    expect(doc.providerAdjustments).toHaveLength(1);
    expect(doc.totals.totalPlbAdjustments).toBe(18.42);
    expect(doc.totals.reconciledNetPayment).toBe(400);
    expect(doc.totals.balancesWithBpr).toBe(true);
  });
});

describe("X12 837P & 837I Claim Parser", () => {
  it("parses synthetic 837P sample, validates NPIs, and resolves ICD-10 diagnosis pointers", () => {
    const doc = parseEdi837(SAMPLE_EDI_837P);
    expect(doc.warnings).toHaveLength(0);
    expect(doc.transactionFormat).toBe("837P (Professional)");
    expect(doc.claims).toHaveLength(2);
    expect(doc.totals.totalBilled).toBe(765);
    expect(doc.totals.serviceLineCount).toBe(4);

    const claim1 = doc.claims[0];
    expect(claim1.billingProviderNpi).toBe("1881018208");
    expect(claim1.billingProviderNpiValid).toBe(true);
    expect(claim1.renderingProviderNpi).toBe("1234567893");
    expect(claim1.renderingProviderNpiValid).toBe(true);
    expect(claim1.diagnoses.map((d) => d.formattedCode)).toEqual([
      "I10",
      "E11.9",
      "R07.9",
    ]);
    expect(claim1.serviceLines[0].linkedDiagnoses).toEqual(["I10", "E11.9"]);
    expect(claim1.serviceLines[1].linkedDiagnoses).toEqual(["I10", "R07.9"]);

    const csv = export837ServiceLinesCsv(doc);
    expect(csv).toContain("E11.9");
    expect(csv).toContain("99214");
    expect(export837ClaimsCsv(doc)).toContain("M17.11");
  });

  it("parses 837I institutional SV2 lines with revenue codes", () => {
    const sample837I = [
      "ISA*00*          *00*          *ZZ*HOSP01         *ZZ*PAYER01        *261115*0900*^*00501|000000100*0*T*:~".replace("|", "*"),
      "GS*HC*HOSP01*PAYER01*20261115*0900*100*X*005010X223A2~",
      "ST*837*0001*005010X223A2~",
      "HL*1**20*1~",
      "NM1*85*2*GENERAL HOSPITAL*****XX*1922090554~",
      "HL*2*1*22*0~",
      "NM1*IL*1*TEST*PATIENT***MI*ID123~",
      "NM1*PR*2*MEDICARE*****PI*00123~",
      "CLM*INST-001*1250.00***13:A:1*Y*A*Y*Y~",
      "HI*ABK:J189~",
      "LX*1~",
      "SV2*0450*HC:99284*1250.00*UN*1~",
      "DTP*472*D8*20261110~",
      "SE*11*0001~",
    ].join("\n");

    const doc = parseEdi837(sample837I);
    expect(doc.transactionFormat).toBe("837I (Institutional)");
    expect(doc.claims[0].serviceLines[0].serviceType).toBe("SV2");
    expect(doc.claims[0].serviceLines[0].revenueCode).toBe("0450");
    expect(doc.claims[0].serviceLines[0].procedureCode).toBe("99284");
  });
});
