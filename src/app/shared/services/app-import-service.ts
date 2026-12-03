import { inject, Service } from '@angular/core';
import { z } from 'zod';
import {
  APP_EXPORT_SCHEMA_VERSION,
  appExportSchema,
} from '../models/app-export.schema';
import { AngularApp } from '../models/app.schema';
import { AppIssue, validateApp } from '../utils/validate-app';
import { AppService } from './app-service';

/** Larger files are refused before they are read; apps are small JSON. */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

const MAX_REPORTED_ERRORS = 10;

const NOT_AN_EXPORT =
  "This doesn't look like a Noetic app (no schemaVersion or app found).";

export type ImportParseResult =
  | {
      ok: true;
      app: AngularApp;
      /** References to resources the file doesn't contain. */
      issues: AppIssue[];
      /** An app with the same id is already in this browser. */
      collision: boolean;
    }
  | { ok: false; errors: string[] };

export type ImportMode = 'replace' | 'copy';

function formatZodIssues(error: z.ZodError): string[] {
  const lines = error.issues.map(issue => {
    const path = issue.path.join('.');
    return path ? `${path}: ${issue.message}` : issue.message;
  });
  if (lines.length <= MAX_REPORTED_ERRORS) return lines;
  const hidden = lines.length - MAX_REPORTED_ERRORS;
  return [
    ...lines.slice(0, MAX_REPORTED_ERRORS),
    `…and ${hidden} more problem${hidden === 1 ? '' : 's'}.`,
  ];
}

@Service()
export class AppImportService {
  private readonly _appService = inject(AppService);

  /**
   * Checks an import file's text without touching any state. The file is
   * untrusted: it is parsed, version-checked and validated against the
   * lenient stored schema before anything reaches the app.
   */
  parse(text: string): ImportParseResult {
    if (text.length > MAX_IMPORT_BYTES) {
      return { ok: false, errors: ['This file is too large to import.'] };
    }

    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return { ok: false, errors: ["This file isn't valid JSON."] };
    }

    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      return { ok: false, errors: [NOT_AN_EXPORT] };
    }

    // a bare app object (pasted by hand, no envelope) is read as the
    // current format; anything else without a schemaVersion is not ours
    if (!('schemaVersion' in raw)) {
      if (!('metadata' in raw && 'id' in raw)) {
        return { ok: false, errors: [NOT_AN_EXPORT] };
      }
      raw = { schemaVersion: APP_EXPORT_SCHEMA_VERSION, app: raw };
    }

    const version = (raw as { schemaVersion: unknown }).schemaVersion;
    if (typeof version === 'number' && version > APP_EXPORT_SCHEMA_VERSION) {
      return {
        ok: false,
        errors: [
          `This file was exported by a newer version of Noetic (format ${version}); this version reads up to ${APP_EXPORT_SCHEMA_VERSION}.`,
        ],
      };
    }

    const result = appExportSchema.safeParse(raw);
    if (!result.success) {
      return { ok: false, errors: formatZodIssues(result.error) };
    }

    const app = result.data.app as AngularApp;
    return {
      ok: true,
      app,
      issues: validateApp(app),
      collision: this._appService.apps().some(a => a.id === app.id),
    };
  }

  /**
   * Adds the parsed app and selects it. On an id collision, `replace`
   * overwrites the existing app; `copy` imports it under a new id with a
   * "(copy)" name and slug so both stay. Returns the resulting app id.
   */
  import(app: AngularApp, mode: ImportMode): string {
    const collision = this._appService.apps().some(a => a.id === app.id);

    if (collision && mode === 'replace') {
      return this._appService.importApp(app, true);
    }

    const toAdd = collision
      ? {
          ...app,
          id: crypto.randomUUID(),
          metadata: {
            ...app.metadata,
            name: `${app.metadata.name} (copy)`,
            slug: `${app.metadata.slug}-copy`,
          },
        }
      : app;
    return this._appService.importApp(toAdd);
  }
}
