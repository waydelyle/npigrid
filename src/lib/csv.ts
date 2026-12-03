/**
 * RFC-4180 CSV serializer with OWASP CSV formula-injection protection.
 * Runs 100% client-side for HIPAA-safe local exports.
 */

// Neutralizes standard and full-width formula triggers, including after leading whitespace/control chars
const FORMULA_TRIGGER = /^[\s\u200B-\u200D\uFEFF]*[=+\-@\t\r\n＝＋－＠]/;
const PURE_SIGNED_NUMBER = /^[+-]?\d+(\.\d+)?$/;

export function sanitizeCsvCell(
  value: string | number | boolean | null | undefined
): string {
  if (value === null || value === undefined) return "";
  const str = String(value);

  // Neutralize spreadsheet formula triggers while keeping legitimate signed numbers (e.g., "-45.20") readable
  const neutralized =
    FORMULA_TRIGGER.test(str) && !PURE_SIGNED_NUMBER.test(str)
      ? `'${str}`
      : str;

  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function toCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
  options?: { includeBom?: boolean }
): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(",");
  const bodyLines = rows.map((row) =>
    row.map((cell) => sanitizeCsvCell(cell)).join(",")
  );
  const content = [headerLine, ...bodyLines].join("\r\n") + "\r\n";
  return options?.includeBom ? `\uFEFF${content}` : content;
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
