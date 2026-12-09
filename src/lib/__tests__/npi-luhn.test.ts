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

  it("splits space-separated bulk lists even when tokens are shorter than 8 chars, while keeping single spaced NPIs intact", () => {
    const mixed = validateBulkNpis("1881018208 12345 1922090554");
    expect(mixed.totalParsed).toBe(3);
    expect(mixed.validCount).toBe(2);
    expect(mixed.invalidCount).toBe(1);
    expect(mixed.entries.map((e) => e.cleaned)).toEqual([
      "1881018208",
      "12345",
      "1922090554",
    ]);
    expect(mixed.entries[1].reason).toBe("wrong_length");

    const withLetters = validateBulkNpis("1881018208 abc 1922090554");
    expect(withLetters.totalParsed).toBe(3);
    expect(withLetters.validCount).toBe(2);
    expect(withLetters.entries[1].reason).toBe("non_numeric");

    const twoShort = validateBulkNpis("12345 67890");
    expect(twoShort.totalParsed).toBe(2);
    expect(twoShort.invalidCount).toBe(2);

    const singleSpaced = validateBulkNpis("1922 090 554\n188 101 8209");
    expect(singleSpaced.totalParsed).toBe(2);
    expect(singleSpaced.entries[0].isValid).toBe(true);
    expect(singleSpaced.entries[0].cleaned).toBe("1922090554");
    expect(singleSpaced.entries[1].isValid).toBe(false);
    expect(singleSpaced.entries[1].suggestedNpi).toBe("1881018208");
  });

  it("preserves valid 2-part and 3-part space-grouped NPIs while splitting invalid 2-part short lists", () => {
    const twoPartFiveFive = validateBulkNpis("18810 18208");
    expect(twoPartFiveFive.totalParsed).toBe(1);
    expect(twoPartFiveFive.validCount).toBe(1);
    expect(twoPartFiveFive.entries[0].cleaned).toBe("1881018208");

    const twoPartFourSix = validateBulkNpis("1881 018208");
    expect(twoPartFourSix.totalParsed).toBe(1);
    expect(twoPartFourSix.validCount).toBe(1);
    expect(twoPartFourSix.entries[0].cleaned).toBe("1881018208");

    const threePartThreeFourThree = validateBulkNpis("188 1018 208");
    expect(threePartThreeFourThree.totalParsed).toBe(1);
    expect(threePartThreeFourThree.validCount).toBe(1);
    expect(threePartThreeFourThree.entries[0].cleaned).toBe("1881018208");

    const threePartInvalidCheckDigit = validateBulkNpis("123 456 7890");
    expect(threePartInvalidCheckDigit.totalParsed).toBe(1);
    expect(threePartInvalidCheckDigit.invalidCount).toBe(1);
    expect(threePartInvalidCheckDigit.entries[0].reason).toBe(
      "invalid_check_digit"
    );
    expect(threePartInvalidCheckDigit.entries[0].suggestedNpi).toBe(
      "1234567893"
    );

    const twoPartInvalid = validateBulkNpis("12345 67890");
    expect(twoPartInvalid.totalParsed).toBe(2);
    expect(twoPartInvalid.invalidCount).toBe(2);
    expect(twoPartInvalid.entries.map((e) => e.cleaned)).toEqual([
      "12345",
      "67890",
    ]);
  });
});
