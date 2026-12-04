import { z } from 'zod';
import { AngularApp } from '../shared/models/app.schema';
import { AppEnvironment } from '../shared/models/environment.schema';
import { redactSecrets } from '../shared/services/app-export-service';

/**
 * What a deployment supplies at startup, in `config.json`, so one build and one
 * app file serve dev, staging and production, and secrets never live in the
 * app file.
 */
export const runtimeConfigSchema = z.object({
  /** Values for `${name}` in endpoint URLs etc., e.g. the service base URLs. */
  environment: z.record(z.string(), z.string()).default({}),
  /** Auth secret per endpoint, by endpoint id or name. */
  credentials: z.record(z.string(), z.string()).default({}),
  /** Extra header values per endpoint (id or name), e.g. a gateway key. */
  headers: z.record(z.string(), z.record(z.string(), z.string())).default({}),
  /**
   * Whether routes guarded by an `auth` guard may be opened. There is no
   * sign-in screen yet, so this stands in for one.
   */
  signedIn: z.boolean().default(false),
});

export type RuntimeConfig = z.infer<typeof runtimeConfigSchema>;

export const EMPTY_RUNTIME_CONFIG: RuntimeConfig = runtimeConfigSchema.parse(
  {},
);

export type ParsedRuntimeConfig =
  { ok: true; config: RuntimeConfig } | { ok: false; error: string };

/** Reads the text of a `config.json`. */
export function parseRuntimeConfig(text: string): ParsedRuntimeConfig {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'config.json is not valid JSON.' };
  }
  const result = runtimeConfigSchema.safeParse(json);
  if (result.success) return { ok: true, config: result.data };
  const problems = result.error.issues
    .map(i => `${i.path.join('.') || 'config'}: ${i.message}`)
    .join('; ');
  return { ok: false, error: `config.json is not valid (${problems}).` };
}

export interface AppliedConfig {
  app: AngularApp;
  /** Things in the config that matched nothing in the app. */
  warnings: string[];
}

/**
 * The app as it will run: secrets in the app file are discarded first (a
 * credential never comes from the file, only from the config), then the
 * config's values are laid over the active environment and the endpoints.
 * Pure: the app passed in is not changed.
 */
export function applyRuntimeConfig(
  source: AngularApp,
  config: RuntimeConfig,
): AppliedConfig {
  const app = redactSecrets(source);
  const warnings: string[] = [];

  let environments = app.environments;
  let activeEnvironmentId = app.activeEnvironmentId;
  const keys = Object.keys(config.environment);

  if (keys.length > 0) {
    let active = environments.find(e => e.id === activeEnvironmentId);
    if (!active) {
      active = { id: 'runtime', name: 'Runtime', variables: [] };
      environments = [...environments, active];
      activeEnvironmentId = active.id;
    }
    const merged = withValues(active, config.environment);
    environments = environments.map(e => (e.id === merged.id ? merged : e));
  }

  const find = (key: string) =>
    app.apis.find(a => a.id === key) ?? app.apis.find(a => a.name === key);

  const apis = app.apis.map(a => ({ ...a }));
  const target = (key: string, what: string) => {
    const api = find(key);
    if (!api) {
      warnings.push(`${what} "${key}" does not match any endpoint.`);
      return null;
    }
    return apis.find(a => a.id === api.id) ?? null;
  };

  for (const [key, secret] of Object.entries(config.credentials)) {
    const api = target(key, 'Credential for');
    if (api) api.authValue = secret;
  }
  for (const [key, headers] of Object.entries(config.headers)) {
    const api = target(key, 'Headers for');
    if (!api) continue;
    api.headers = [...api.headers];
    for (const [name, value] of Object.entries(headers)) {
      const index = api.headers.findIndex(
        h => h.key.toLowerCase() === name.toLowerCase(),
      );
      if (index >= 0) api.headers[index] = { ...api.headers[index], value };
      else api.headers.push({ id: crypto.randomUUID(), key: name, value });
    }
  }

  return {
    app: { ...app, environments, activeEnvironmentId, apis },
    warnings,
  };
}

function withValues(
  environment: AppEnvironment,
  values: Record<string, string>,
): AppEnvironment {
  const variables = environment.variables.map(v => ({ ...v }));
  for (const [key, value] of Object.entries(values)) {
    const existing = variables.find(v => v.key.trim() === key);
    if (existing) existing.value = value;
    else variables.push({ id: crypto.randomUUID(), key, value });
  }
  return { ...environment, variables };
}

/**
 * A `config.json` to start from: every environment value the app uses (with
 * its current value, except credential-looking ones), and a blank secret for
 * every endpoint that authenticates or carries a credential header.
 */
export function runtimeConfigExample(app: AngularApp): RuntimeConfig & {
  endpoints: Record<string, string>;
} {
  const environment: Record<string, string> = {};
  const env = app.environments.find(e => e.id === app.activeEnvironmentId);
  const redacted = redactSecrets(app);
  const redactedEnv = redacted.environments.find(
    e => e.id === app.activeEnvironmentId,
  );
  for (const v of redactedEnv?.variables ?? env?.variables ?? []) {
    if (v.key.trim()) environment[v.key.trim()] = v.value;
  }

  const credentials: Record<string, string> = {};
  const headers: Record<string, Record<string, string>> = {};
  const endpoints: Record<string, string> = {};
  app.apis.forEach((api, index) => {
    if (api.authScheme !== 'none') {
      credentials[api.id] = '';
      endpoints[api.id] = `${api.name} (${api.authScheme})`;
    }
    const blanked = redacted.apis[index].headers.filter(
      (h, i) => h.value === '' && api.headers[i].value !== '',
    );
    if (blanked.length > 0) {
      headers[api.id] = Object.fromEntries(blanked.map(h => [h.key, '']));
      endpoints[api.id] = endpoints[api.id] ?? api.name;
    }
  });

  return { environment, credentials, headers, signedIn: false, endpoints };
}
