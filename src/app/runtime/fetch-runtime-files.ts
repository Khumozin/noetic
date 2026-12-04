import { appExportSchema } from '../shared/models/app-export.schema';
import { AngularApp, storedAppSchema } from '../shared/models/app.schema';
import { validateApp } from '../shared/utils/validate-app';
import {
  EMPTY_RUNTIME_CONFIG,
  parseRuntimeConfig,
  RuntimeConfig,
} from './runtime-config';

export type LoadResult<T> =
  { ok: true; value: T } | { ok: false; error: string };

/**
 * Reads an app from the text of an `app.noetic.json`: the export file the
 * builder writes, or a bare app object.
 */
export function parseAppFile(text: string): LoadResult<AngularApp> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'app.noetic.json is not valid JSON.' };
  }
  const wrapped = appExportSchema.safeParse(json);
  const result = wrapped.success
    ? { success: true as const, data: wrapped.data.app }
    : storedAppSchema.safeParse(json);
  if (!result.success) {
    return {
      ok: false,
      error:
        'app.noetic.json is not a Noetic app (is it an export from the builder?).',
    };
  }
  return { ok: true, value: result.data as AngularApp };
}

/** Loads `app.noetic.json`; the app is required. */
export async function loadAppFile(
  url: string,
  fetcher: typeof fetch = fetch,
): Promise<LoadResult<AngularApp>> {
  let response: Response;
  try {
    response = await fetcher(url);
  } catch {
    return { ok: false, error: `Could not reach ${url}.` };
  }
  if (!response.ok) {
    return {
      ok: false,
      error: `Could not load ${url} (${response.status}). Put the exported app file there.`,
    };
  }
  const parsed = parseAppFile(await response.text());
  if (parsed.ok) {
    const issues = validateApp(parsed.value);
    for (const issue of issues) console.warn(`[runtime] ${issue.message}`);
  }
  return parsed;
}

/**
 * Loads `config.json`. A missing file is fine (the app file's own values are
 * used); one that is there but wrong is an error, so a typo is not silently
 * ignored. With `lenient`, anything that is not JSON also counts as missing:
 * a dev server answers unknown addresses with its index page.
 */
export async function loadConfigFile(
  url: string,
  options: { lenient?: boolean; fetcher?: typeof fetch } = {},
): Promise<LoadResult<RuntimeConfig>> {
  const fetcher = options.fetcher ?? fetch;
  let response: Response;
  try {
    response = await fetcher(url);
  } catch {
    return { ok: true, value: EMPTY_RUNTIME_CONFIG };
  }
  if (response.status === 404) return { ok: true, value: EMPTY_RUNTIME_CONFIG };
  if (!response.ok) {
    return { ok: false, error: `Could not load ${url} (${response.status}).` };
  }
  const text = await response.text();
  const parsed = parseRuntimeConfig(text);
  if (parsed.ok) return { ok: true, value: parsed.config };
  if (options.lenient && !/^\s*[{[]/.test(text)) {
    return { ok: true, value: EMPTY_RUNTIME_CONFIG };
  }
  return { ok: false, error: parsed.error };
}
