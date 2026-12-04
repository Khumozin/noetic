import { TableColumn } from '../models/table.schema';

type Row = Record<string, unknown>;

/** The text a cell shows (booleans read as Yes/No; missing values are blank). */
export function cellText(row: Row, column: TableColumn): string {
  const value = row[column.key];
  if (column.type === 'boolean') return value ? 'Yes' : 'No';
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
        const value = row[key];
        return value === undefined || value === null
          ? ''
          : encodeURIComponent(String(value));
      })
    : cellText(row, column).trim();

  return href && SAFE_URL.test(href) ? href : null;
}
