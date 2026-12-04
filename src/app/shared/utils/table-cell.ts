import { TableColumn } from '../models/table.schema';
import { getByPath } from './api-call';

type Row = Record<string, unknown>;

/** A row's value for a key; `a.b` reads into nested data (from an API) unless the row has a key spelled exactly that. */
export function rowValue(row: Row, key: string): unknown {
  return Object.hasOwn(row, key) ? row[key] : getByPath(row, key);
}

/**
 * Writes a value the way the column says: money (`ZAR` → R 1 234,50), a
 * number, a percentage, a date or a date and time. A value that cannot be
 * read that way (not a number, not a date, an unknown currency) is shown as it
 * is rather than hidden or turned into "NaN".
 */
export function formatValue(value: unknown, column: TableColumn): string {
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

/** The text a cell shows (booleans read as Yes/No, formats applied; missing values are blank). */
export function cellText(row: Row, column: TableColumn): string {
  const value = rowValue(row, column.key);
  if (column.type === 'boolean') return value ? 'Yes' : 'No';
  if (value === undefined || value === null) return '';
  return formatValue(value, column);
}

/** The value as the row holds it, as text: what is copied, and what a badge is looked up by. */
export function cellRaw(row: Row, column: TableColumn): string {
  const value = rowValue(row, column.key);
  return value === undefined || value === null ? '' : String(value);
}

const CSS_LENGTH = /^\d+(\.\d+)?(px|%|rem|em|ch)$/;

/**
 * A column's width as a CSS length, or null for automatic. A bare number
 * means pixels. Anything that isn't a plain length is ignored, so a typo
 * can't produce odd CSS.
 */
export function columnWidth(column: TableColumn): string | null {
  const raw = column.width.trim();
  if (!raw) return null;
  if (/^\d+(\.\d+)?$/.test(raw)) return `${raw}px`;
  return CSS_LENGTH.test(raw) ? raw : null;
}

// only these can be followed: never javascript:, data:, etc.
const SAFE_URL = /^(https?:\/\/|mailto:|tel:|\/|#)/i;

/**
 * Where a `link` cell points, or null when it should show as plain text.
 * With a template, each `{{key}}` is replaced by that key's value from the
 * row, URL-encoded so a value can't change the shape of the URL; unknown keys
 * become empty. With no template the cell's own value is the URL. Only
 * http(s), mailto, tel, absolute-path and fragment URLs are returned.
 */
export function resolveLinkHref(row: Row, column: TableColumn): string | null {
  const template = column.linkTemplate.trim();
  const href = template
    ? template.replace(/\{\{\s*([^{}\s]+)\s*\}\}/g, (_, key: string) => {
        const value = rowValue(row, key);
        return value === undefined || value === null
          ? ''
          : encodeURIComponent(String(value));
      })
    : cellText(row, column).trim();

  return href && SAFE_URL.test(href) ? href : null;
}

const MAX_ROW_DEPTH = 3;

/**
 * A row as workflow variables: each value as `row.<key>` (`row.id`,
 * `row.owner.name`), so a row action's workflow can use `${row.id}`. Values
 * are text; lists become JSON.
 */
export function rowVariables(row: Row): Record<string, string> {
  const variables: Record<string, string> = {};
  const add = (prefix: string, value: unknown, depth: number): void => {
    if (value === undefined || value === null) {
      variables[prefix] = '';
    } else if (Array.isArray(value)) {
      variables[prefix] = JSON.stringify(value);
    } else if (typeof value === 'object') {
      if (depth >= MAX_ROW_DEPTH) {
        variables[prefix] = JSON.stringify(value);
        return;
      }
      for (const [key, inner] of Object.entries(value)) {
        add(`${prefix}.${key}`, inner, depth + 1);
      }
    } else {
      variables[prefix] = String(value);
    }
  };
  for (const [key, value] of Object.entries(row)) add(`row.${key}`, value, 1);
  return variables;
}
