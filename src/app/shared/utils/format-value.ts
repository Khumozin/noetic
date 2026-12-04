/** How a value is written: the part of a table column (or a block) that says so. */
export interface FormatSpec {
  format?: 'none' | 'currency' | 'number' | 'percent' | 'date' | 'datetime';
  /** For `currency`: an ISO code such as `ZAR`. */
  currency?: string;
  /** A locale such as `en-ZA`; empty = the browser's. */
  locale?: string;
  dateStyle?: 'short' | 'medium' | 'long';
}

/**
 * Writes a value the way the column says: money (`ZAR` → R 1 234,50), a
 * number, a percentage, a date or a date and time. A value that cannot be
 * read that way (not a number, not a date, an unknown currency) is shown as it
 * is rather than hidden or turned into "NaN".
 */
export function formatValue(value: unknown, column: FormatSpec): string {
  const raw = String(value);
  const format = column.format ?? 'none';
  const locale = column.locale?.trim() || undefined;
  try {
    switch (format) {
      case 'currency':
      case 'number':
      case 'percent': {
        if (raw.trim() === '') return raw;
        const n = Number(value);
        if (!Number.isFinite(n)) return raw;
        return new Intl.NumberFormat(
          locale,
          format === 'currency'
            ? { style: 'currency', currency: column.currency?.trim() || 'USD' }
            : format === 'percent'
              ? { style: 'percent', maximumFractionDigits: 2 }
              : {},
        ).format(n);
      }
      case 'date':
      case 'datetime': {
        const date = new Date(typeof value === 'number' ? value : raw);
        if (Number.isNaN(date.getTime())) return raw;
        return new Intl.DateTimeFormat(locale, {
          dateStyle: column.dateStyle ?? 'medium',
          ...(format === 'datetime' ? { timeStyle: 'short' as const } : {}),
        }).format(date);
      }
      default:
        return raw;
    }
  } catch {
    return raw; // an unknown currency code or locale
  }
}
