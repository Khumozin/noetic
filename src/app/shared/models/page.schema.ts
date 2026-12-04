import { z } from 'zod';
import { FormRow } from './form';

export const pageTypeSchema = z.enum(['form', 'table', 'custom']);

export type PageType = z.infer<typeof pageTypeSchema>;

// Row/field content isn't validated here: a field's shape depends on its
// FieldType (checked, if at all, by the builder that edits it), not on the
// page it lives on.
const rowsSchema = z
  .custom<FormRow[]>(value => Array.isArray(value))
  .default([]);

/**
 * An endpoint a page loads when it opens. Its response is readable in the
 * page's text and labels as `${name.path}` (e.g. `${account.balance}`).
 */
export const pageDataSourceSchema = z.object({
  id: z.string(),
  /** The name used in `${name.path}`. */
  name: z.string(),
  endpointId: z.string().nullable(),
  /** Load again when the window is focused again. */
  refreshOnFocus: z.boolean().optional(),
  /** Load again every N seconds (empty / 0 = never; at least 5). */
  refreshSeconds: z.number().optional(),
});

export type PageDataSource = z.infer<typeof pageDataSourceSchema>;

export const appPageSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  type: pageTypeSchema,
  title: z.string(),
  rows: rowsSchema,
  /** Which `TableConfig` a `'table'`-type page renders. */
  tableConfigId: z.string().nullable(),
  dataSources: z.array(pageDataSourceSchema),
});

export type AppPage = z.infer<typeof appPageSchema>;

const requiredText = (message: string) => z.string().trim().min(1, message);

/**
 * Rules for editing a page (used by the page detail form). Everything but
 * `id`/`rows`/`tableConfigId` — the table link is edited directly, not
 * through this validated form.
 */
export const pageMetadataSchema = appPageSchema
  .omit({ id: true, rows: true, tableConfigId: true, dataSources: true })
  .extend({
    name: requiredText('Enter a page name.'),
    slug: requiredText('Enter a slug.').pipe(
      z
        .string()
        .regex(
          /^[a-z0-9]+(-[a-z0-9]+)*$/,
          'Use lowercase letters, numbers and hyphens only.',
        ),
    ),
  });

export type PageMetadata = z.infer<typeof pageMetadataSchema>;

/**
 * Shape check for pages loaded from storage. An unknown `type` falls back to
 * `custom`, and a missing `title` (saved before it was required) defaults to
 * `''`, so the page is kept rather than the whole app being discarded.
 */
export const storedPageSchema = appPageSchema.extend({
  type: pageTypeSchema.catch('custom'),
  title: z.string().default(''),
  tableConfigId: z.string().nullable().catch(null),
  dataSources: z
    .array(
      pageDataSourceSchema.extend({
        name: z.string().catch(''),
        endpointId: z.string().nullable().catch(null),
        refreshSeconds: z.number().optional().catch(undefined),
      }),
    )
    .default([]),
});
