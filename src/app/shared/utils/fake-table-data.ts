import { TableColumn } from '../models/table.schema';

const FIRST_NAMES = ['Alex', 'Jordan', 'Taylor', 'Morgan', 'Casey'];
const LAST_NAMES = ['Smith', 'Johnson', 'Lee', 'Brown', 'Garcia'];
const CITIES = ['Austin', 'Denver', 'Seattle', 'Boston', 'Miami'];
const STATUSES = ['active', 'pending', 'inactive'];

/** A single, deterministic fake value for one column of one row. */
function fakeValueForColumn(column: TableColumn, rowIndex: number): unknown {
  const key = column.key.toLowerCase();

  if (column.type === 'boolean') return rowIndex % 2 === 0;
  if (column.type === 'number') return (rowIndex + 1) * 10;
  if (column.type === 'date') {
    const date = new Date(2024, 0, rowIndex + 1);
    return date.toISOString().slice(0, 10);
  }
  if (column.type === 'link') {
    const slug = column.key.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'item';
    return `https://example.com/${slug}/${rowIndex + 1}`;
  }
  if (column.type === 'badge') {
    const options = column.badgeMap ? Object.keys(column.badgeMap) : STATUSES;
    return options[rowIndex % options.length];
  }

  if (key.includes('email')) {
    return `${FIRST_NAMES[rowIndex % FIRST_NAMES.length].toLowerCase()}@example.com`;
  }
  if (key.includes('name')) {
    return `${FIRST_NAMES[rowIndex % FIRST_NAMES.length]} ${LAST_NAMES[rowIndex % LAST_NAMES.length]}`;
  }
  if (key.includes('city')) {
    return CITIES[rowIndex % CITIES.length];
  }
  if (key.includes('status')) {
    return STATUSES[rowIndex % STATUSES.length];
  }

  return `${column.header} ${rowIndex + 1}`;
}

/** Generates deterministic placeholder rows for a table's "fake" data source. */
export function generateFakeRows(
  columns: TableColumn[],
  count = 5,
): Record<string, unknown>[] {
  return Array.from({ length: count }, (_, rowIndex) =>
    Object.fromEntries(
      columns.map(column => [column.key, fakeValueForColumn(column, rowIndex)]),
    ),
  );
}
