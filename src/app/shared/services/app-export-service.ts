import { DOCUMENT } from '@angular/common';
import { inject, Service } from '@angular/core';
import { runtimeConfigExample } from '../../runtime/runtime-config';
import {
  APP_EXPORT_SCHEMA_VERSION,
  AppExportFile,
} from '../models/app-export.schema';
import { AngularApp } from '../models/app.schema';

// header names (or fragments) whose values are credentials
const SENSITIVE_HEADER =
  /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key|api-key|apikey)$|token|secret|password|passwd|credential/i;

/** How many secrets (header values, API credentials, secret-looking environment values) `redactSecrets` would blank. */
export function countRedactedSecrets(app: AngularApp): number {
  const headers = app.apis
    .flatMap(api => api.headers)
    .filter(h => h.value !== '' && SENSITIVE_HEADER.test(h.key.trim())).length;
  const credentials = app.apis.filter(api => api.authValue !== '').length;
  const environments = app.environments
    .flatMap(e => e.variables)
    .filter(v => v.value !== '' && SENSITIVE_HEADER.test(v.key.trim())).length;
  return headers + credentials + environments;
}

/**
 * Blanks the secrets in an app so an exported file can be shared or
 * committed without leaking them: the value of every credential-looking API
 * header, every endpoint's auth token/key/password and every
 * credential-named environment value. The rows and the chosen auth scheme
 * stay, so the importer sees what to fill in again.
 */
export function redactSecrets(app: AngularApp): AngularApp {
  return {
    ...app,
    environments: app.environments.map(environment => ({
      ...environment,
      variables: environment.variables.map(variable =>
        SENSITIVE_HEADER.test(variable.key.trim())
          ? { ...variable, value: '' }
          : variable,
      ),
    })),
    apis: app.apis.map(api => ({
      ...api,
      authValue: '',
      headers: api.headers.map(header =>
        SENSITIVE_HEADER.test(header.key.trim())
          ? { ...header, value: '' }
          : header,
      ),
    })),
  };
}

@Service()
export class AppExportService {
  private readonly _document = inject(DOCUMENT);

  /** The app as versioned, pretty-printed JSON, secrets redacted. */
  serialize(app: AngularApp): string {
    const file: AppExportFile = {
      schemaVersion: APP_EXPORT_SCHEMA_VERSION,
      app: redactSecrets(app),
    };
    return JSON.stringify(file, null, 2);
  }

  fileName(app: AngularApp): string {
    return `${app.metadata.slug || 'app'}.noetic.json`;
  }

  /** Saves the export through a temporary download link. */
  download(app: AngularApp): void {
    this._save(this.serialize(app), this.fileName(app));
  }

  /** What `config.json` should contain for this app: its values, and blanks for its secrets. */
  runtimeConfigText(app: AngularApp): string {
    return JSON.stringify(runtimeConfigExample(app), null, 2);
  }

  /**
   * Saves the two files a standalone runtime needs: the app as
   * `app.noetic.json` (secrets blanked) and a `config.json` to fill in.
   */
  downloadForRuntime(app: AngularApp): void {
    this._save(this.serialize(app), 'app.noetic.json');
    this._save(this.runtimeConfigText(app), 'config.json');
  }

  private _save(text: string, fileName: string): void {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = this._document.createElement('a');
    link.href = url;
    link.download = fileName;
    this._document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
}
