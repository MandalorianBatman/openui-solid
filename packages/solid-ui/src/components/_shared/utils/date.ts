/** Normalises a stored Date or date string to the "YYYY-MM-DD" a native date input expects. */
export function toInputDate(value: unknown): string {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  }
  // A date still streaming in ("2024-0") is not a value the input accepts yet.
  const date = typeof value === "string" ? value.slice(0, 10) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "";
}
