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
    expect(sanitizeCsvCell("  =HYPERLINK()")).toBe("'  =HYPERLINK()");
    expect(sanitizeCsvCell("＝1+1")).toBe("'＝1+1");
    expect(sanitizeCsvCell("-45.20")).toBe("-45.20");
    expect(toCsv(["A", "B"], [["hello, world", "=1+1"]])).toContain(
      '"hello, world",\'=1+1'
    );
  });
});

describe("X12 835 ERA Parser", () => {
  it("parses synthetic 835 sample with accurate BPR reconciliation, masked BPR display, and CARC/RARC lookups", () => {
    const doc = parseEdi835(SAMPLE_EDI_835);
    expect(doc.warnings).toHaveLength(0);
    expect(doc.payment.totalPaid).toBe(418.42);
    expect(doc.payment.paymentMethod).toBe("ACH");
    expect(doc.payment.effectiveDate).toBe("2026-11-18");
    expect(doc.payer.name).toContain("MERIDIAN HEALTH PLAN");
    expect(doc.payee.npi).toBe("1881018208");

    // P2-2: Raw BPR segment must mask bank routing/account numbers for screen-share safety
    const bprSeg = doc.segments.find((s) => s.tag === "BPR");
    expect(bprSeg?.raw).not.toContain("000123456789");
    expect(bprSeg?.raw).not.toContain("000987654321");
    expect(bprSeg?.raw).toContain("••••6789");

    expect(doc.claims).toHaveLength(3);
    expect(doc.totals.totalBilled).toBe(980);
    expect(doc.totals.totalClaimPaid).toBe(418.42);
    expect(doc.totals.totalPatientResponsibility).toBe(120);
    expect(doc.totals.balancesWithBpr).toBe(true);

    const line1 = doc.claims[0].serviceLines[0];
    expect(line1.procedureCode).toBe("99214");
    expect(line1.allowedAmount).toBe(195);
    expect(line1.adjustments).toHaveLength(4);
    expect(line1.adjustments[0].reasonCode).toBe("45");
    expect(line1.adjustments[1].reasonCode).toBe("253");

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

  it("handles PLB provider adjustments, debit recoupments (BPR03=D), and single-line EDI", () => {
    const singleLine = SAMPLE_EDI_835.replace(/\n/g, "")
      .replace(
        "SE*54*0001~",
        "PLB*1881018208*20261231*WO:OVERPAY123*18.42~SE*55*0001~"
      )
      .replace("BPR*I*418.42*", "BPR*I*400.00*");

    const doc = parseEdi835(singleLine);
    expect(doc.providerAdjustments).toHaveLength(1);
    expect(doc.totals.totalPlbAdjustments).toBe(18.42);
    expect(doc.totals.reconciledNetPayment).toBe(400);
    expect(doc.totals.balancesWithBpr).toBe(true);

    // P2-1: Debit payment (BPR03="D") balances with negative reversal CLP status 22
    const debit835 = [
      "ISA*00*          *00*          *ZZ*PAYER          *ZZ*CLINIC         *261115*0930*^*00501*000000001*0*T*:~",
      "GS*HP*PAYER*CLINIC*20261115*0930*1*X*005010X221A1~",
      "ST*835*0001*005010X221A1~",
      "BPR*D*25.00*D*ACH************20261120~",
      "TRN*1*DEBIT-001*1999999999~",
      "N1*PR*PAYER ONE~",
      "N1*PE*CLINIC ONE*XX*1881018208~",
      "CLP*REV-001*22*100.00*-25.00*0.00*CI*ICN1~",
      "SE*7*0001~",
      "GE*1*1~",
      "IEA*1*000000001~",
    ].join("\n");
    const debitDoc = parseEdi835(debit835);
    expect(debitDoc.payment.signedTotalPaid).toBe(-25);
    expect(debitDoc.totals.balancesWithBpr).toBe(true);
  });

  it("isolates multiple ST/SE remittances so traces, payers, reconciliation, and CSV rows stay distinct (P1-3)", () => {
    const multiSt = [
      "ISA*00*          *00*          *ZZ*PAYER          *ZZ*CLINIC         *261115*0930*^*00501*000000002*0*T*:~",
      "GS*HP*PAYER*CLINIC*20261115*0930*2*X*005010X221A1~",
      "ST*835*0001*005010X221A1~",
      "BPR*I*100.00*C*ACH************20261118~",
      "TRN*1*TRACE1*1111111111~",
      "N1*PR*PAYER ALPHA~",
      "N1*PE*CLINIC ONE*XX*1881018208~",
      "CLP*CLM-A*1*150.00*100.00*0.00*CI*ICNA~",
      "SVC*HC:99213*150.00*100.00**1~",
      "SE*8*0001~",
      "ST*835*0002*005010X221A1~",
      "BPR*I*50.00*C*CHK************20261119~",
      "TRN*1*TRACE2*2222222222~",
      "N1*PR*PAYER BETA~",
      "N1*PE*CLINIC ONE*XX*1881018208~",
      "CLP*CLM-B*1*80.00*50.00*0.00*CI*ICNB~",
      "SVC*HC:99214*80.00*50.00**1~",
      "SE*8*0002~",
      "GE*2*2~",
      "IEA*1*000000002~",
    ].join("\n");

    const doc = parseEdi835(multiSt);
    expect(doc.remittances).toHaveLength(2);
    expect(doc.totals.balancesWithBpr).toBe(true);
    expect(doc.totals.totalBprPaid).toBe(150);
    expect(doc.claims[0].remittanceTraceNumber).toBe("TRACE1");
    expect(doc.claims[0].remittancePayerName).toBe("PAYER ALPHA");
    expect(doc.claims[1].remittanceTraceNumber).toBe("TRACE2");
    expect(doc.claims[1].remittancePayerName).toBe("PAYER BETA");

    const csv = export835ServiceLinesCsv(doc);
    expect(csv).toContain("2026-11-18,TRACE1,PAYER ALPHA");
    expect(csv).toContain("2026-11-19,TRACE2,PAYER BETA");
  });

  it("preserves claim-level CAS adjustments in both CSV exports and flags out-of-balance BPR totals", () => {
    const claimCasOutOfBalance = [
      "ISA*00*          *00*          *ZZ*PAYER          *ZZ*CLINIC         *261115*0930*^*00501*000000003*0*T*:~",
      "GS*HP*PAYER*CLINIC*20261115*0930*3*X*005010X221A1~",
      "ST*835*0001*005010X221A1~",
      "BPR*I*999.00*C*ACH************20261120~",
      "TRN*1*TRACE-DRG*1999999999~",
      "N1*PR*DRG PAYER~",
      "N1*PE*HOSPITAL ONE*XX*1881018208~",
      "CLP*INPAT001*1*1000.00*800.00*0.00*CI*ICN-DRG~",
      "CAS*CO*45*200.00~",
      "SE*8*0001~",
      "GE*1*3~",
      "IEA*1*000000003~",
    ].join("\n");

    const doc = parseEdi835(claimCasOutOfBalance);
    expect(doc.totals.balancesWithBpr).toBe(false);
    expect(doc.totals.reconciledNetPayment).toBe(800);
    expect(doc.totals.totalContractualAdjustments).toBe(200);
    expect(doc.claims[0].claimAdjustments).toHaveLength(1);
    expect(doc.claims[0].claimAdjustments[0].reasonCode).toBe("45");
    expect(export835ClaimsCsv(doc)).toContain("CO-45 ($200.00)");
    expect(export835ServiceLinesCsv(doc)).toContain("CO-45: 200.00");

    // Mixed claim with BOTH claim-level CAS and SVC service lines
    const mixed835 = [
      "ISA*00*          *00*          *ZZ*PAYER          *ZZ*CLINIC         *261115*0930*^*00501*000000004*0*T*:~",
      "GS*HP*PAYER*CLINIC*20261115*0930*4*X*005010X221A1~",
      "ST*835*0001*005010X221A1~",
      "BPR*I*700.00*C*ACH************20261120~",
      "TRN*1*TRACE-MIX*1999999999~",
      "N1*PR*MIXED PAYER~",
      "N1*PE*HOSPITAL ONE*XX*1881018208~",
      "CLP*MIX001*1*1000.00*700.00*0.00*CI*ICN-MIX~",
      "CAS*CO*45*200.00~",
      "SVC*HC:99223*1000.00*700.00**1~",
      "CAS*CO*253*100.00~",
      "SE*10*0001~",
      "GE*1*4~",
      "IEA*1*000000004~",
    ].join("\n");

    const mixedDoc = parseEdi835(mixed835);
    expect(mixedDoc.totals.balancesWithBpr).toBe(true);
    const serviceCsv = export835ServiceLinesCsv(mixedDoc);
    expect(serviceCsv).toContain("CLAIM-LEVEL");
    expect(serviceCsv).toContain("CO-45: 200.00");
    expect(serviceCsv).toContain("99223");
    expect(serviceCsv).toContain("CO-253: 100.00");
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

  it("isolates Loop 2320/2330A secondary insurance, line-level rendering/PA, DTP*431 onset, and validates SV1 pointers (P1-2, P2-3, P2-4, P2-6)", () => {
    const edge837 = [
      "ISA*00*          *00*          *ZZ*CLINIC01       *ZZ*PAYER01        *261115*0900*^*00501*000000101*0*T*:~",
      "GS*HC*CLINIC01*PAYER01*20261115*0900*101*X*005010X222A1~",
      "ST*837*0001*005010X222A1~",
      "BHT*0019*00*B-EDGE-1*20261115*0900*CH~",
      "HL*1**20*1~",
      "NM1*85*2*CLINIC ALPHA*****XX*1881018208~",
      "HL*2*1*22*0~",
      "SBR*P*18*******CI~",
      "NM1*IL*1*DOE*JANE****MI*PRIMARY-ID~",
      "NM1*PR*2*PRIMARY PAYER*****PI*11111~",
      "CLM*CLM-1*200.00***11:B:1*Y*A*Y*Y~",
      "DTP*431*D8*20231201~",
      "REF*G1*CLAIM-PA-1~",
      "HI*ABK:I10*ABF:E119~",
      "NM1*82*1*CLAIMDOC*ALICE****XX*1234567893~",
      "SBR*S*18*******CI~",
      "NM1*IL*1*SMITH*JOHN****MI*OTHER-ID~",
      "NM1*PR*2*SECONDARY PAYER*****PI*22222~",
      "LX*1~",
      "SV1*HC:99214*200.00*UN*1***1:9~",
      "REF*G1*LINE-PA-9~",
      "NM1*82*1*LINEDOC*BOB****XX*1740480391~",
      "CLM*CLM-2*150.00***11:B:1*Y*A*Y*Y~",
      "HI*ABK:I10~",
      "LX*1~",
      "SV1*HC:99213*150.00*UN*1***1~",
      "DTP*472*D8*20261114~",
      "SE*26*0001~",
    ].join("\n");

    const doc = parseEdi837(edge837);
    expect(doc.claims).toHaveLength(2);

    // P1-2: CLM-2 must still belong to JANE DOE / PRIMARY-ID / Primary, NOT JOHN SMITH / Secondary
    expect(doc.claims[1].subscriberName).toBe("JANE DOE");
    expect(doc.claims[1].subscriberId).toBe("PRIMARY-ID");
    expect(doc.claims[1].patientName).toBe("JANE DOE");
    expect(doc.claims[1].payerResponsibility).toBe("Primary");
    expect(doc.claims[0].otherPayers).toHaveLength(1);
    expect(doc.claims[0].otherPayers[0].payerName).toBe("SECONDARY PAYER");

    // P2-4: DTP*431 onset date does NOT become statementDate
    expect(doc.claims[0].onsetDate).toBe("2023-12-01");
    expect(doc.claims[0].statementDate).toBe("");

    // P2-6: Line-level NM1*82 and REF*G1 do NOT overwrite claim-level values
    expect(doc.claims[0].renderingProviderNpi).toBe("1234567893");
    expect(doc.claims[0].priorAuthNumber).toBe("CLAIM-PA-1");
    expect(doc.claims[0].serviceLines[0].lineRenderingProviderNpi).toBe("1740480391");
    expect(doc.claims[0].serviceLines[0].linePriorAuthNumber).toBe("LINE-PA-9");

    // P2-3: Out-of-range pointer 9 emits a warning
    expect(doc.warnings.some((w) => w.includes("pointer 9"))).toBe(true);
  });

  it("parses 837I institutional SV2 lines without inventing linked diagnosis pointers (P2-5)", () => {
    const sample837I = [
      "ISA*00*          *00*          *ZZ*HOSP01         *ZZ*PAYER01        *261115*0900*^*00501*000000100*0*T*:~",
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
    expect(doc.claims[0].serviceLines[0].linkedDiagnoses).toEqual([]);
  });
});
