const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

/**
 * Escapes a single value for CSV / Excel spreadsheets and neutralizes formula injection.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  let text = String(value);
  const trimmedStart = text.trimStart();
  if (trimmedStart.length > 0 && FORMULA_PREFIXES.includes(trimmedStart[0])) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

/**
 * Builds a UTF-8 BOM CSV string compatible with Microsoft Excel and Google Sheets.
 */
export function buildSpreadsheetCsv(
  headers: readonly string[],
  rows: readonly (readonly unknown[])[]
): string {
  const headerLine = headers.map((header) => escapeCsvCell(header)).join(",");
  const rowLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(","));
  return `\uFEFF${[headerLine, ...rowLines].join("\r\n")}`;
}

/**
 * Triggers a browser file download of the generated spreadsheet CSV.
 */
export function downloadSpreadsheetCsv(
  filename: string,
  headers: readonly string[],
  rows: readonly (readonly unknown[])[]
): void {
  const csv = buildSpreadsheetCsv(headers, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
