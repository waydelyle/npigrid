import { describe, expect, it } from "vitest";
import {
  computeNpiCheckDigit,
  validateBulkNpis,
  validateNpi,
} from "@/lib/npi-luhn";

describe("CMS NPI Luhn 80840 verification", () => {
  it("computes official check digits for known CMS NPIs", () => {
    expect(computeNpiCheckDigit("123456789")).toBe(3); // CMS official spec example
    expect(computeNpiCheckDigit("188101820")).toBe(8); // Mayo Clinic
    expect(computeNpiCheckDigit("192209055")).toBe(4); // Spectrum Health Hospitals
    expect(computeNpiCheckDigit("174048039")).toBe(1); // Individual Cardiology MD
    expect(computeNpiCheckDigit("149775854")).toBe(4); // Cleveland Clinic
  });

  it("validates well-formed 10-digit NPIs and tolerates hyphen/space formatting", () => {
    expect(validateNpi("1234567893").isValid).toBe(true);
    expect(validateNpi("188-101-8208").isValid).toBe(true);
    expect(validateNpi(" 1922 090 554 ").cleaned).toBe("1922090554");
    expect(validateNpi("1922 090 554").isValid).toBe(true);
  });

  it("detects check-digit typos and suggests exact corrected 10th digit", () => {
    const res = validateNpi("1881018209");
    expect(res.isValid).toBe(false);
    expect(res.reason).toBe("invalid_check_digit");
    expect(res.expectedCheckDigit).toBe(8);
    expect(res.actualCheckDigit).toBe(9);
    expect(res.suggestedNpi).toBe("1881018208");
  });

  it("flags wrong lengths, non-numeric characters, and non-1/2 prefixes", () => {
    expect(validateNpi("123456789").reason).toBe("wrong_length");
    expect(validateNpi("12345678930").reason).toBe("wrong_length");
    expect(validateNpi("12345678AB").reason).toBe("non_numeric");
    const nonStandard = validateNpi("3000000000");
    expect(nonStandard.isValid).toBe(true);
    expect(nonStandard.cmsPrefixWarning).toBe(true);
  });

  it("validates bulk rosters, tracks duplicates, and caps at 250 entries", () => {
    const bulk = validateBulkNpis(
      "1881018208, 1922090554\n1881018208\n1881018209\n12345"
    );
    expect(bulk.totalParsed).toBe(5);
    expect(bulk.validCount).toBe(3);
    expect(bulk.uniqueValidCount).toBe(2);
    expect(bulk.invalidCount).toBe(2);
    expect(bulk.duplicateCount).toBe(1);
    expect(bulk.truncated).toBe(false);

    const huge = Array.from({ length: 300 }, () => "1234567893").join("\n");
    const capped = validateBulkNpis(huge, 250);
    expect(capped.totalParsed).toBe(250);
    expect(capped.truncated).toBe(true);
  });
});
