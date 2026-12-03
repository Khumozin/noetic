import { z } from 'zod';
import { storedAppSchema } from './app.schema';

/**
 * Bump when the export shape changes in a way old files can't satisfy.
 * Importing a file with a higher version is refused rather than guessed at.
 */
export const APP_EXPORT_SCHEMA_VERSION = 1;

/**
 * The on-disk format of an exported app. The app part reuses the lenient
 * stored schema, so an older export keeps importing after fields are added.
 */
export const appExportSchema = z.object({
  schemaVersion: z.number().int().min(1),
  app: storedAppSchema,
});

export interface AppExportFile {
  schemaVersion: number;
  app: z.infer<typeof storedAppSchema>;
}
