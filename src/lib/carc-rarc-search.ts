import type {
  AdjustmentGroupCode,
  CarcRarcEntry,
  CodeCategory,
} from "@/data/carc-rarc-codes";

export interface CarcRarcFilterOptions {
  query: string;
  codeType: "ALL" | "CARC" | "RARC";
  groupFilter: "" | AdjustmentGroupCode;
  categoryFilter: "" | CodeCategory;
}

const GROUP_PREFIX_WITH_SEP =
  /^(co|pr|oa|pi|cr)[-\s:]+(\d{1,3}[a-z]?|[a-z]{1,2}\d{1,4})$/i;
const GROUP_PREFIX_COMPACT = /^(co|pr|oa|pi|cr)(\d+[a-z]?)$/i;
const GROUP_ONLY = /^(co|pr|oa|pi|cr)[-\s:]*$/i;

export function filterCarcRarcCodes(
  entries: readonly CarcRarcEntry[],
  options: CarcRarcFilterOptions
): CarcRarcEntry[] {
  const { query, codeType, groupFilter, categoryFilter } = options;

  const base = entries.filter((entry) => {
    if (codeType !== "ALL" && entry.type !== codeType) return false;
    if (groupFilter && !entry.typicalGroups.includes(groupFilter)) return false;
    if (categoryFilter && entry.category !== categoryFilter) return false;
    return true;
  });

  const trimmed = query.trim();
  if (!trimmed) return base;

  const groupedMatch =
    GROUP_PREFIX_WITH_SEP.exec(trimmed) ?? GROUP_PREFIX_COMPACT.exec(trimmed);
  if (groupedMatch) {
    const parsedGroup = groupedMatch[1].toUpperCase() as AdjustmentGroupCode;
    const parsedCode = groupedMatch[2].toLowerCase();
    const inGroup = base.filter((entry) =>
      entry.typicalGroups.includes(parsedGroup)
    );
    const exact = inGroup.filter(
      (entry) => entry.code.toLowerCase() === parsedCode
    );
    const prefixMatches =
      exact.length > 0
        ? exact
        : inGroup.filter((entry) =>
            entry.code.toLowerCase().startsWith(parsedCode)
          );
    if (prefixMatches.length > 0) {
      return prefixMatches;
    }
  }

  const groupOnlyMatch = GROUP_ONLY.exec(trimmed);
  if (groupOnlyMatch) {
    const parsedGroup = groupOnlyMatch[1].toUpperCase() as AdjustmentGroupCode;
    return base.filter((entry) => entry.typicalGroups.includes(parsedGroup));
  }

  const lower = trimmed.toLowerCase();
  const exactCode = base.filter((entry) => entry.code.toLowerCase() === lower);
  if (exactCode.length > 0) {
    return exactCode;
  }

  const compact = lower.replace(/[-\s]+/g, "");
  const matchesField = (value: string): boolean => {
    const normalized = value.toLowerCase();
    if (normalized.includes(lower)) return true;
    return (
      compact.length >= 4 &&
      normalized.replace(/[-\s]+/g, "").includes(compact)
    );
  };

  return base.filter(
    (entry) =>
      matchesField(entry.code) ||
      matchesField(entry.shortTitle) ||
      matchesField(entry.officialDescription) ||
      matchesField(entry.billingPlaybook) ||
      matchesField(entry.actionType) ||
      matchesField(entry.category)
  );
}
