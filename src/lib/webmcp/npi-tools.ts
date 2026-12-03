import {
  ADJUSTMENT_GROUP_CODES,
  CARC_RARC_DATASET_VERSION,
  lookupCarc,
  lookupRarc,
  type AdjustmentGroupCode,
} from "@/data/carc-rarc-codes";
import { formatNpiReason, validateNpi } from "@/lib/npi-luhn";
import type { WebMcpToolDefinition } from "@/types/webmcp";

type ToolError = { error: string };

const MAX_NPI_INPUT_CHARS = 32;
const MAX_CODE_INPUT_CHARS = 16;

export interface NpiLuhnToolResult {
  npi: string;
  valid: boolean;
  reason: string;
  detail: string;
  expected_check_digit: number | null;
  suggested_npi: string | null;
  non_standard_prefix: boolean;
}

/** Local ISO/IEC 7812 Luhn check with the CMS "80840" prefix. No network, no registry lookup. */
export function validateNpiLuhnForAgent(input: Record<string, unknown>): NpiLuhnToolResult | ToolError {
  const raw = typeof input.npi === "number" ? String(input.npi) : input.npi;
  if (typeof raw !== "string" || raw.trim().length === 0 || raw.length > MAX_NPI_INPUT_CHARS) {
    return { error: `npi must be a 10-digit string (at most ${MAX_NPI_INPUT_CHARS} characters).` };
  }
  const r = validateNpi(raw);
  return {
    npi: r.cleaned,
    valid: r.isValid,
    reason: r.reason,
    detail: formatNpiReason(r),
    expected_check_digit: r.expectedCheckDigit,
    suggested_npi: r.suggestedNpi,
    non_standard_prefix: r.cmsPrefixWarning,
  };
}

export interface CarcRarcToolResult {
  found: boolean;
  dataset_version: string;
  code?: string;
  type?: "CARC" | "RARC";
  title?: string;
  description?: string;
  category?: string;
  typical_groups?: readonly string[];
  recommended_action?: string;
  playbook?: string;
  group?: { code: string; name: string; responsibility: string };
  message?: string;
}

const GROUP_CODES = Object.keys(ADJUSTMENT_GROUP_CODES) as AdjustmentGroupCode[];

/** Local lookup in the bundled X12 CARC/RARC reference list. Accepts "45", "CO-45", "CO45", "N130". */
export function lookupCarcRarcForAgent(input: Record<string, unknown>): CarcRarcToolResult | ToolError {
  const raw = typeof input.code === "number" ? String(input.code) : input.code;
  if (typeof raw !== "string" || raw.trim().length === 0 || raw.length > MAX_CODE_INPUT_CHARS) {
    return { error: `code must be a CARC or RARC code such as 45, CO-45 or N130 (max ${MAX_CODE_INPUT_CHARS} chars).` };
  }
  const type = input.type === undefined ? undefined : String(input.type).toUpperCase();
  if (type !== undefined && type !== "CARC" && type !== "RARC") {
    return { error: "type must be CARC or RARC." };
  }

  let code = raw.trim().toUpperCase().replace(/\s+/g, "");
  let groupCode: AdjustmentGroupCode | undefined;
  const grouped = /^(CO|PR|OA|PI|CR)[-:]?([A-Z0-9]+)$/.exec(code);
  if (grouped && GROUP_CODES.includes(grouped[1] as AdjustmentGroupCode)) {
    groupCode = grouped[1] as AdjustmentGroupCode;
    code = grouped[2];
  }

  const entry =
    type === "RARC" ? lookupRarc(code) : type === "CARC" ? lookupCarc(code) : (lookupCarc(code) ?? lookupRarc(code));
  const group = groupCode
    ? {
        code: groupCode,
        name: ADJUSTMENT_GROUP_CODES[groupCode].name,
        responsibility: ADJUSTMENT_GROUP_CODES[groupCode].defaultResponsibility,
      }
    : undefined;

  if (!entry) {
    return {
      found: false,
      dataset_version: CARC_RARC_DATASET_VERSION,
      code,
      ...(group ? { group } : {}),
      message: "Code not in the bundled reference list of common denial codes. Check the full X12 external code list.",
    };
  }

  return {
    found: true,
    dataset_version: CARC_RARC_DATASET_VERSION,
    code: entry.code,
    type: entry.type,
    title: entry.shortTitle,
    description: entry.officialDescription.slice(0, 300),
    category: entry.category,
    typical_groups: entry.typicalGroups,
    recommended_action: entry.actionType,
    playbook: entry.billingPlaybook.slice(0, 500),
    ...(group ? { group } : {}),
  };
}

export const npiGridWebMcpTools: WebMcpToolDefinition[] = [
  {
    name: "validate_npi_luhn",
    title: "Validate NPI Check Digit",
    description:
      "Checks whether a 10-digit US National Provider Identifier (NPI) has a valid check digit using the CMS ISO/IEC 7812 Luhn algorithm with the 80840 prefix. Runs locally in the browser; it does not query the NPPES registry. Returns the corrected NPI when only the check digit is wrong.",
    inputSchema: {
      type: "object",
      properties: {
        npi: { type: "string", maxLength: MAX_NPI_INPUT_CHARS, description: "10-digit NPI, e.g. 1234567893." },
      },
      required: ["npi"],
    },
    annotations: { readOnlyHint: true },
    execute: (input) => validateNpiLuhnForAgent(input),
  },
  {
    name: "lookup_carc_rarc_code",
    title: "Look Up CARC/RARC Denial Code",
    description:
      "Explains an X12 claim adjustment reason code (CARC) or remittance advice remark code (RARC) from an 835 remittance or EOB: meaning, category, typical group codes and recommended billing action. Accepts forms like 45, CO-45 or N130. Local lookup only.",
    inputSchema: {
      type: "object",
      properties: {
        code: { type: "string", maxLength: MAX_CODE_INPUT_CHARS, description: "Code such as 45, CO-45, PR-1 or N130." },
        type: { type: "string", enum: ["CARC", "RARC"], description: "Optional code type to disambiguate." },
      },
      required: ["code"],
    },
    annotations: { readOnlyHint: true },
    execute: (input) => lookupCarcRarcForAgent(input),
  },
];
