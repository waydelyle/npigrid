/**
 * Official CMS National Provider Identifier (NPI) Luhn Check-Digit Verification
 * Standard: 45 CFR 162.406 / ISO/IEC 7812 with "80840" prefix
 * ("80" = health applications, "840" = United States ISO 3166 numeric code)
 */

export const NPI_LUHN_PREFIX = "80840";
export const NPI_PREFIX_CONSTANT = 24; // Luhn contribution of "80840" at positions 11-15 from right

export interface NpiValidationResult {
  raw: string;
  cleaned: string;
  isValid: boolean;
  reason:
    | "valid"
    | "empty"
    | "non_numeric"
    | "wrong_length"
    | "invalid_check_digit";
  expectedCheckDigit: number | null;
  actualCheckDigit: number | null;
  suggestedNpi: string | null;
  cmsPrefixWarning: boolean;
}

export interface BulkNpiEntry extends NpiValidationResult {
  rowNumber: number;
  isDuplicate: boolean;
  firstSeenRow: number | null;
}

export interface BulkNpiSummary {
  totalParsed: number;
  validCount: number;
  uniqueValidCount: number;
  invalidCount: number;
  duplicateCount: number;
  truncated: boolean;
  maxAllowed: number;
  entries: BulkNpiEntry[];
}

/**
 * Computes the CMS ISO/IEC 7812 Luhn check digit for a 9-digit NPI base
 * by prepending the "80840" health/US identifier prefix.
 */
export function computeNpiCheckDigit(nineDigitBase: string): number {
  if (!/^\d{9}$/.test(nineDigitBase)) {
    throw new Error("NPI base must be exactly 9 ASCII digits");
  }

  // Full 14-digit payload without check digit: "80840" + 9 digits
  // Rightmost digit of the 14-digit payload is at position 2 from right in the final 15-digit number,
  // so every odd-indexed position from the right (0, 2, 4, ..., 8 from the end of nineDigitBase) is doubled.
  let sum = NPI_PREFIX_CONSTANT;
  for (let i = 0; i < 9; i++) {
    const digit = nineDigitBase.charCodeAt(8 - i) - 48;
    if (i % 2 === 0) {
      const doubled = digit * 2;
      sum += doubled > 9 ? doubled - 9 : doubled;
    } else {
      sum += digit;
    }
  }

  return (10 - (sum % 10)) % 10;
}

/**
 * Validates a single NPI string (tolerating spaces or hyphens in user input
 * while flagging non-numeric characters if letters/symbols are present).
 */
export function validateNpi(input: string): NpiValidationResult {
  const raw = input.trim();
  if (!raw) {
    return {
      raw,
      cleaned: "",
      isValid: false,
      reason: "empty",
      expectedCheckDigit: null,
      actualCheckDigit: null,
      suggestedNpi: null,
      cmsPrefixWarning: false,
    };
  }

  // Allow common formatting separators (spaces, hyphens) during normalization
  const stripped = raw.replace(/[\s-]+/g, "");
  if (!/^\d+$/.test(stripped)) {
    return {
      raw,
      cleaned: stripped,
      isValid: false,
      reason: "non_numeric",
      expectedCheckDigit: null,
      actualCheckDigit: null,
      suggestedNpi: null,
      cmsPrefixWarning: false,
    };
  }

  if (stripped.length !== 10) {
    return {
      raw,
      cleaned: stripped,
      isValid: false,
      reason: "wrong_length",
      expectedCheckDigit: null,
      actualCheckDigit: null,
      suggestedNpi: null,
      cmsPrefixWarning: false,
    };
  }

  const base = stripped.slice(0, 9);
  const actualCheckDigit = stripped.charCodeAt(9) - 48;
  const expectedCheckDigit = computeNpiCheckDigit(base);
  const cmsPrefixWarning = stripped[0] !== "1" && stripped[0] !== "2";

  if (actualCheckDigit !== expectedCheckDigit) {
    return {
      raw,
      cleaned: stripped,
      isValid: false,
      reason: "invalid_check_digit",
      expectedCheckDigit,
      actualCheckDigit,
      suggestedNpi: `${base}${expectedCheckDigit}`,
      cmsPrefixWarning,
    };
  }

  return {
    raw,
    cleaned: stripped,
    isValid: true,
    reason: "valid",
    expectedCheckDigit,
    actualCheckDigit,
    suggestedNpi: null,
    cmsPrefixWarning,
  };
}

/**
 * Parses and validates up to `maxAllowed` (default 250) NPIs pasted in any common
 * delimiter format (newlines, commas, semicolons, tabs, or spaces).
 */
export function validateBulkNpis(
  rawInput: string,
  maxAllowed = 250
): BulkNpiSummary {
  const tokens = rawInput
    .split(/[\r\n,;\t]+/)
    .flatMap((chunk) => {
      const trimmed = chunk.trim();
      if (!trimmed) return [];
      // Split space-separated lists (e.g. "1881018208 12345 1922090554") into individual tokens,
      // while preserving single 2- or 3-part space-grouped 10-digit NPIs (e.g. "18810 18208",
      // "1881 018208", "1922 090 554", or "188 101 8208").
      const parts = trimmed.split(/\s+/);
      const joined = parts.join("");
      const isSingleSpacedNpi =
        (parts.length === 2 || parts.length === 3) &&
        parts.every((p) => /^\d{2,6}$/.test(p)) &&
        joined.length === 10 &&
        (validateNpi(joined).isValid ||
          (parts.length === 3 &&
            /^\d{3,4}$/.test(parts[0]) &&
            /^\d{3,4}$/.test(parts[1]) &&
            /^\d{3,4}$/.test(parts[2])));
      if (parts.length > 1 && !isSingleSpacedNpi) {
        return parts;
      }
      return [trimmed];
    })
    .filter(Boolean);

  const truncated = tokens.length > maxAllowed;
  const bounded = tokens.slice(0, maxAllowed);

  const seen = new Map<string, number>();
  let validCount = 0;
  let uniqueValidCount = 0;
  let invalidCount = 0;
  let duplicateCount = 0;

  const entries: BulkNpiEntry[] = bounded.map((token, idx) => {
    const rowNumber = idx + 1;
    const base = validateNpi(token);
    const dedupKey = base.cleaned || base.raw;
    const firstSeenRow = seen.get(dedupKey) ?? null;
    const isDuplicate = firstSeenRow !== null;

    if (!isDuplicate) {
      seen.set(dedupKey, rowNumber);
    } else {
      duplicateCount += 1;
    }

    if (base.isValid) {
      validCount += 1;
      if (!isDuplicate) {
        uniqueValidCount += 1;
      }
    } else {
      invalidCount += 1;
    }

    return {
      ...base,
      rowNumber,
      isDuplicate,
      firstSeenRow,
    };
  });

  return {
    totalParsed: bounded.length,
    validCount,
    uniqueValidCount,
    invalidCount,
    duplicateCount,
    truncated,
    maxAllowed,
    entries,
  };
}

export function formatNpiReason(entry: NpiValidationResult): string {
  switch (entry.reason) {
    case "valid":
      return entry.cmsPrefixWarning
        ? "Valid Luhn (non-1/2 prefix)"
        : "Valid Luhn (80840)";
    case "empty":
      return "Empty value";
    case "non_numeric":
      return "Contains non-numeric characters";
    case "wrong_length":
      return `Expected 10 digits (got ${entry.cleaned.length})`;
    case "invalid_check_digit":
      return `Check digit mismatch (expected ${entry.expectedCheckDigit}, got ${entry.actualCheckDigit})`;
  }
}
