import { z } from 'zod';

export const toastVariantSchema = z.enum([
  'success',
  'error',
  'warning',
  'info',
]);

export type ToastVariant = z.infer<typeof toastVariantSchema>;

export const DEFAULT_TOAST_DURATION_MS = 4000;

export const toastConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  title: z.string(),
  description: z.string(),
  variant: toastVariantSchema,
  duration: z.number(),
});

export type ToastConfig = z.infer<typeof toastConfigSchema>;

const requiredText = (message: string) => z.string().trim().min(1, message);

/** Rules for editing a notification (used by the notification settings form). */
export const notificationMetadataSchema = toastConfigSchema
  .omit({ id: true })
  .extend({
    name: requiredText('Enter a notification name.'),
    title: requiredText('Enter a toast title.'),
    duration: z.number().int().positive('Enter a duration greater than 0.'),
  });

export type NotificationMetadata = z.infer<typeof notificationMetadataSchema>;

/**
 * Shape check for notifications loaded from storage. An unknown `variant`
 * falls back to `info`, and a missing/invalid `duration` (saved before it was
 * required, or under an older rule) defaults to the standard duration, so the
 * notification is kept rather than the whole app being discarded.
 */
export const storedToastConfigSchema = toastConfigSchema.extend({
  description: z.string().default(''),
  variant: toastVariantSchema.catch('info'),
  duration: z.number().catch(DEFAULT_TOAST_DURATION_MS),
});
