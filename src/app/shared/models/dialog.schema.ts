import { z } from 'zod';

export const dialogSizeSchema = z.enum(['sm', 'md', 'lg', 'xl', 'full']);

export type DialogSize = z.infer<typeof dialogSizeSchema>;

export const dialogActionVariantSchema = z.enum([
  'default',
  'outline',
  'destructive',
  'ghost',
]);

export type DialogActionVariant = z.infer<typeof dialogActionVariantSchema>;

export const dialogActionSchema = z.object({
  id: z.string(),
  label: z.string(),
  variant: dialogActionVariantSchema,
  /** `'close'` / `'submit'` are built-in; any other string is a Workflow id. */
  action: z.string(),
  /** For a workflow action: check the dialog's form first and do nothing while it is invalid. */
  submitsForm: z.boolean().optional(),
  /** For a workflow action: close the dialog once the workflow has run to the end (it stays open when a step failed). */
  closeWhenDone: z.boolean().optional(),
});

export type DialogAction = z.infer<typeof dialogActionSchema>;

/**
 * What `DialogAction.action` means. The field is a plain string so stored
 * apps stay valid: `'close'` closes the dialog, and so does the older
 * `'submit'` (there is no form to submit, so it never did more); anything
 * else is the id of a Workflow to run.
 */
export const CLOSE_DIALOG_ACTIONS: readonly string[] = ['close', 'submit'];

export type DialogActionKind = 'close' | 'workflow';

export function dialogActionKind(action: string): DialogActionKind {
  return CLOSE_DIALOG_ACTIONS.includes(action) ? 'close' : 'workflow';
}

export const appDialogSchema = z.object({
  id: z.string(),
  name: z.string(),
  title: z.string(),
  description: z.string(),
  size: dialogSizeSchema,
  /** The page whose rows are rendered as this dialog's content. */
  contentPageId: z.string().nullable(),
  actions: z.array(dialogActionSchema),
});

export type AppDialog = z.infer<typeof appDialogSchema>;

const requiredText = (message: string) => z.string().trim().min(1, message);

/**
 * Rules for editing a dialog's name/title/description/size (used by the
 * dialog settings form). `contentPageId` and `actions` are edited directly,
 * not through this validated form.
 */
export const dialogMetadataSchema = appDialogSchema
  .omit({ id: true, actions: true, contentPageId: true })
  .extend({
    name: requiredText('Enter a dialog name.'),
    title: requiredText('Enter a dialog title.'),
  });

export type DialogMetadata = z.infer<typeof dialogMetadataSchema>;

/**
 * Shape check for a dialog loaded from storage. An unknown `size` falls back
 * to `md`, and a missing/invalid `contentPageId` (e.g. the page was deleted)
 * defaults to `null` rather than invalidating the whole app.
 */
export const storedDialogActionSchema = dialogActionSchema.extend({
  variant: dialogActionVariantSchema.catch('default'),
  submitsForm: z.boolean().optional().catch(undefined),
  closeWhenDone: z.boolean().optional().catch(undefined),
});

export const storedDialogSchema = appDialogSchema.extend({
  description: z.string().default(''),
  size: dialogSizeSchema.catch('md'),
  contentPageId: z.string().nullable().catch(null),
  actions: z.array(storedDialogActionSchema).default([]),
});
