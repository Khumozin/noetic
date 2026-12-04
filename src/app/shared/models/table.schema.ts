import { z } from 'zod';

export const tableDataSourceTypeSchema = z.enum(['static', 'fake', 'api']);

export type TableDataSourceType = z.infer<typeof tableDataSourceTypeSchema>;

export const tableColumnTypeSchema = z.enum([
  'text',
  'number',
  'date',
  'boolean',
  'badge',
  'link',
]);

export type TableColumnType = z.infer<typeof tableColumnTypeSchema>;

export const tableRowActionSchema = z.object({
  id: z.string(),
  label: z.string(),
  /** An app icon name, shown beside the label in a menu. */
  icon: z.string().optional(),
  workflowId: z.string().nullable(),
});

/** A button above the table (e.g. "Add New") that runs a workflow. */
export const tableToolbarActionSchema = z.object({
  id: z.string(),
  label: z.string(),
  icon: z.string().optional(),
  variant: z.enum(['default', 'outline', 'ghost']).optional(),
  workflowId: z.string().nullable(),
});

export type TableToolbarAction = z.infer<typeof tableToolbarActionSchema>;

/**
 * A facet above the table: pick values of one column (e.g. a status). Client
 * filters hide rows that are already loaded; server filters put the choice in
 * a variable named `param` (so an endpoint's query parameter `${param}` sends
 * it) and load the table again.
 */
export const tableFilterSchema = z.object({
  id: z.string(),
  columnKey: z.string(),
  label: z.string(),
  mode: z.enum(['client', 'server']),
  /** For server filters: the variable the choice is stored in. */
  param: z.string(),
});

export type TableFilter = z.infer<typeof tableFilterSchema>;

export const columnFormatSchema = z.enum([
  'none',
  'currency',
  'number',
  'percent',
  'date',
  'datetime',
]);

export type ColumnFormat = z.infer<typeof columnFormatSchema>;

export const BADGE_VARIANT_NAMES = [
  'default',
  'secondary',
  'outline',
  'destructive',
  'success',
  'warning',
  'info',
] as const;

export type TableRowAction = z.infer<typeof tableRowActionSchema>;

export const tableColumnSchema = z.object({
  id: z.string(),
  key: z.string(),
  header: z.string(),
  type: tableColumnTypeSchema,
  sortable: z.boolean(),
  /** Show a filter box under the column header. */
  filterable: z.boolean(),
  /** Keep the column's data but don't show it. */
  hidden: z.boolean(),
  /** A CSS length such as `120px` or `20%`; a bare number means pixels. Empty = automatic. */
  width: z.string(),
  /**
   * For `link` columns: where the cell links to. `{{key}}` is replaced with
   * that key's value from the row. Empty = the cell's own value is the URL.
   */
  linkTemplate: z.string(),
  /** For `badge` columns: how each value looks, by value → badge variant. */
  badgeMap: z.record(z.string(), z.string()).optional(),
  /** For `badge` columns: an app icon name per value. */
  badgeIcons: z.record(z.string(), z.string()).optional(),
  /** How a value is written: money, a number, a percentage, a date. */
  format: columnFormatSchema.optional(),
  /** For `currency`: an ISO code such as `ZAR`. */
  currency: z.string().optional(),
  /** A locale such as `en-ZA`; empty = the browser's. */
  locale: z.string().optional(),
  /** For `date` / `datetime`. */
  dateStyle: z.enum(['short', 'medium', 'long']).optional(),
  /** Show a button in each cell that copies the value. */
  copyable: z.boolean().optional(),
});

export type TableColumn = z.infer<typeof tableColumnSchema>;

export const tableConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  dataSourceType: tableDataSourceTypeSchema,
  staticData: z.array(z.record(z.string(), z.unknown())),
  /** For `api` tables: the endpoint whose response supplies the rows. */
  endpointId: z.string().nullable(),
  /** For `api` tables: where the list of rows is in the response (`data.items`); empty = the response itself. */
  rowsPath: z.string(),
  columns: z.array(tableColumnSchema),
  rowActions: z.array(tableRowActionSchema),
  paginated: z.boolean(),
  pageSize: z.number(),
  searchable: z.boolean(),
  /** A menu to show and hide columns. */
  columnMenu: z.boolean().optional(),
  /** A "rows per page" choice (10 / 20 / 50 / All). */
  pageSizeSelector: z.boolean().optional(),
  /** "N of M rows" under the table. */
  rowCount: z.boolean().optional(),
  /** First / last page buttons next to previous / next. */
  edgePageButtons: z.boolean().optional(),
  /** Show how many rows each value of a filter matches. */
  facetCounts: z.boolean().optional(),
  /** A checkbox column to select rows. */
  selectable: z.boolean().optional(),
  toolbarActions: z.array(tableToolbarActionSchema).optional(),
  /** Row actions as buttons (default) or tucked into a "⋯" menu. */
  rowActionStyle: z.enum(['buttons', 'menu']).optional(),
  filters: z.array(tableFilterSchema).optional(),
  /** For api tables: load again when the window is focused again. */
  refreshOnFocus: z.boolean().optional(),
  /** For api tables: load again every N seconds (0 or empty = never; at least 5). */
  refreshSeconds: z.number().optional(),
});

export type TableConfig = z.infer<typeof tableConfigSchema>;

const requiredText = (message: string) => z.string().trim().min(1, message);

/** Rules for editing a table's name (used by the table settings form). */
export const tableMetadataSchema = tableConfigSchema
  .pick({ name: true })
  .extend({
    name: requiredText('Enter a table name.'),
  });

export type TableMetadata = z.infer<typeof tableMetadataSchema>;

/**
 * Shape check for a column loaded from storage. An unknown `type` falls back
 * to `text`, so the column is kept rather than the whole app being discarded.
 */
export const storedTableColumnSchema = tableColumnSchema.extend({
  type: tableColumnTypeSchema.catch('text'),
  sortable: z.boolean().default(false),
  // columns saved before these existed get the old behaviour
  filterable: z.boolean().default(false),
  hidden: z.boolean().default(false),
  width: z.string().default(''),
  linkTemplate: z.string().default(''),
  format: columnFormatSchema.optional().catch(undefined),
  dateStyle: z.enum(['short', 'medium', 'long']).optional().catch(undefined),
});

export const storedTableRowActionSchema = tableRowActionSchema.extend({
  workflowId: z.string().nullable().catch(null),
});

export const storedTableConfigSchema = tableConfigSchema.extend({
  dataSourceType: tableDataSourceTypeSchema.catch('static'),
  staticData: z.array(z.record(z.string(), z.unknown())).default([]),
  endpointId: z.string().nullable().catch(null),
  rowsPath: z.string().default(''),
  columns: z.array(storedTableColumnSchema).default([]),
  rowActions: z.array(storedTableRowActionSchema).default([]),
  paginated: z.boolean().default(true),
  pageSize: z.number().catch(10),
  searchable: z.boolean().default(false),
  rowActionStyle: z.enum(['buttons', 'menu']).optional().catch(undefined),
  refreshSeconds: z.number().optional().catch(undefined),
});
