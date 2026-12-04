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
  icon: z.string().optional(),
  workflowId: z.string().nullable(),
});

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
  badgeMap: z.record(z.string(), z.string()).optional(),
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
});
