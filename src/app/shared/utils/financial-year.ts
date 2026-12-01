import { SearchableSelectOption } from '../components/searchable-select/searchable-select.component';

/** How many years the Financial Year filter offers: the current one and the two before it. */
const YEARS_SHOWN = 3;

/**
 * KSB's financial year runs January to December, so it is the calendar year. The list is
 * worked out from today's date, so it moves on by itself in January (2024-2026 becomes
 * 2025-2027) without any release.
 */
export function financialYearOptions(today: Date = new Date()): SearchableSelectOption[] {
  const current = today.getFullYear();
  return Array.from({ length: YEARS_SHOWN }, (_, index) => {
    const year = current - (YEARS_SHOWN - 1) + index;
    return { id: year, label: String(year) };
  });
}

/** Reads a dropdown value back as a year, or null when the filter was cleared. */
export function toFinancialYear(value: unknown): number | null {
  const year = Number(value);
  return Number.isInteger(year) && year > 0 ? year : null;
}
