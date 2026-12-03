/**
 * Shared ASC X12 005010 Envelope & Delimiter Tokenizer.
 * Designed to run 100% client-side in the browser (zero server upload / HIPAA-safe).
 */

export const MAX_EDI_BYTES = 15 * 1024 * 1024; // 15 MB browser safety guard

export interface X12Delimiters {
  elementSeparator: string;
  componentSeparator: string;
  segmentTerminator: string;
  repetitionSeparator: string;
  detectedFromIsa: boolean;
}

export interface X12Segment {
  index: number;
  tag: string;
  elements: string[]; // elements[0] is tag, elements[1] is element 01, etc.
  raw: string;
}

export interface X12TokenizedFile {
  delimiters: X12Delimiters;
  segments: X12Segment[];
  warnings: string[];
  isaControlNumber: string | null;
  gsFunctionalId: string | null;
  gsVersion: string | null;
  stTransactionSet: string | null;
  stVersion: string | null;
}

export function detectX12Delimiters(rawInput: string): {
  delimiters: X12Delimiters;
  warnings: string[];
} {
  const warnings: string[] = [];
  const cleaned = rawInput.replace(/^\uFEFF/, "").trimStart();

  if (cleaned.startsWith("ISA") && cleaned.length >= 10) {
    const elementSeparator = cleaned[3];
    // Locate the 16th element separator in the ISA segment to accurately find ISA16 + segment terminator
    // even if a user pasted trimmed/unpadded ISA fields.
    let sepCount = 0;
    let pos16 = -1;
    for (let i = 3; i < Math.min(cleaned.length, 200); i++) {
      if (cleaned[i] === elementSeparator) {
        sepCount += 1;
        if (sepCount === 16) {
          pos16 = i;
          break;
        }
      }
    }

    if (pos16 !== -1 && pos16 + 2 < cleaned.length) {
      const componentSeparator = cleaned[pos16 + 1];
      let segmentTerminator = cleaned[pos16 + 2];

      // Handle CRLF segment terminator
      if (segmentTerminator === "\r" && cleaned[pos16 + 3] === "\n") {
        segmentTerminator = "\n";
      }

      // Extract ISA11 (repetition separator) from the 11th element
      const isaPrefix = cleaned.slice(0, pos16 + 2);
      const isaFields = isaPrefix.split(elementSeparator);
      const repetitionSeparator =
        isaFields[11] && isaFields[11].length === 1 && isaFields[11] !== "U"
          ? isaFields[11]
          : "^";

      return {
        delimiters: {
          elementSeparator,
          componentSeparator,
          segmentTerminator,
          repetitionSeparator,
          detectedFromIsa: true,
        },
        warnings,
      };
    }

    // Fallback to strict 106-byte ISA fixed offsets (ISA16 at index 104, terminator at 105)
    if (cleaned.length >= 106) {
      const componentSeparator = cleaned[104];
      const segmentTerminator = cleaned[105] === "\r" ? "\n" : cleaned[105];
      const repetitionSeparator =
        cleaned[82] && cleaned[82] !== "U" ? cleaned[82] : "^";
      return {
        delimiters: {
          elementSeparator,
          componentSeparator,
          segmentTerminator,
          repetitionSeparator,
          detectedFromIsa: true,
        },
        warnings,
      };
    }
  }

  // Fallback for ISA-less snippets (e.g., user pasted ST*835... or CLP*...)
  warnings.push(
    "No complete ISA envelope header detected; using standard X12 delimiters (*, :, ~)."
  );
  const hasTilde = cleaned.includes("~");
  return {
    delimiters: {
      elementSeparator: "*",
      componentSeparator: ":",
      segmentTerminator: hasTilde ? "~" : "\n",
      repetitionSeparator: "^",
      detectedFromIsa: false,
    },
    warnings,
  };
}

export function tokenizeX12(rawInput: string): X12TokenizedFile {
  if (rawInput.length > MAX_EDI_BYTES) {
    throw new Error(
      `EDI payload exceeds browser safety limit (${Math.round(MAX_EDI_BYTES / (1024 * 1024))} MB).`
    );
  }

  const cleaned = rawInput.replace(/^\uFEFF/, "").trim();
  if (!cleaned) {
    return {
      delimiters: {
        elementSeparator: "*",
        componentSeparator: ":",
        segmentTerminator: "~",
        repetitionSeparator: "^",
        detectedFromIsa: false,
      },
      segments: [],
      warnings: ["Input is empty."],
      isaControlNumber: null,
      gsFunctionalId: null,
      gsVersion: null,
      stTransactionSet: null,
      stVersion: null,
    };
  }

  const { delimiters, warnings } = detectX12Delimiters(cleaned);
  const { elementSeparator, segmentTerminator } = delimiters;

  // Normalize CRLF if newline is the segment terminator; otherwise strip CR/LF between segments
  const normalized =
    segmentTerminator === "\n"
      ? cleaned.replace(/\r\n/g, "\n").replace(/\r/g, "\n")
      : cleaned;

  const rawSegments = normalized.split(segmentTerminator);
  const segments: X12Segment[] = [];

  for (const part of rawSegments) {
    const trimmed =
      segmentTerminator === "\n"
        ? part.trim()
        : part.replace(/^[\r\n\s]+|[\r\n\s]+$/g, "");
    if (!trimmed) continue;

    const elements = trimmed.split(elementSeparator);
    const tag = (elements[0] || "").trim().toUpperCase();
    if (!tag) continue;

    segments.push({
      index: segments.length,
      tag,
      elements: elements.map((el) => el.trim()),
      raw: trimmed,
    });
  }

  const isa = segments.find((s) => s.tag === "ISA");
  const gs = segments.find((s) => s.tag === "GS");
  const st = segments.find((s) => s.tag === "ST");

  return {
    delimiters,
    segments,
    warnings,
    isaControlNumber: isa?.elements[13] ?? null,
    gsFunctionalId: gs?.elements[1] ?? null,
    gsVersion: gs?.elements[8] ?? null,
    stTransactionSet: st?.elements[1] ?? null,
    stVersion: st?.elements[3] ?? null,
  };
}

export function parseX12Amount(value: string | undefined): number {
  if (!value) return 0;
  const parsed = Number.parseFloat(value.trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatX12Date(value: string | undefined): string {
  if (!value) return "";
  const clean = value.trim();
  if (/^\d{8}$/.test(clean)) {
    return `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}`;
  }
  if (/^\d{8}-\d{8}$/.test(clean)) {
    const [start, end] = clean.split("-");
    return `${formatX12Date(start)} to ${formatX12Date(end)}`;
  }
  if (/^\d{6}$/.test(clean)) {
    return `20${clean.slice(0, 2)}-${clean.slice(2, 4)}-${clean.slice(4, 6)}`;
  }
  return clean;
}

export function formatIcd10Code(raw: string): string {
  const clean = raw.trim().toUpperCase().replace(/\./g, "");
  if (clean.length <= 3) return clean;
  return `${clean.slice(0, 3)}.${clean.slice(3)}`;
}

export function maskFinancialNumber(value: string | undefined): string {
  if (!value) return "";
  const clean = value.trim();
  if (clean.length <= 4) return "••••";
  return `••••${clean.slice(-4)}`;
}
