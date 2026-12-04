import { ApiEndpoint, DEFAULT_API_KEY_HEADER } from '../models/api.schema';
import { ResponseMapping } from '../models/workflow.schema';

/** Workflow variables, by name. */
export type Variables = Record<string, string>;

/** What a call to an endpoint came back with, real or mocked. */
export interface ApiCallResult {
  ok: boolean;
  /** HTTP status; 0 when the request never got a response. */
  status: number;
  statusText: string;
  /** The parsed JSON body, or the raw text when it isn't JSON. */
  data: unknown;
  /** Why it failed, for the user; null on success. */
  error: string | null;
  /** The response came from `mockResponseJson`; nothing was sent. */
  mock: boolean;
}

export function failedResult(
  error: string,
  status = 0,
  statusText = '',
): ApiCallResult {
  return { ok: false, status, statusText, data: null, error, mock: false };
}

const PLACEHOLDER = /\$\{([^{}]+)\}/g;

/**
 * Fills `${name}` placeholders from workflow variables; an unknown name
 * becomes empty. With `encode`, values are URL-encoded (for URLs).
 */
export function interpolate(
  text: string,
  variables: Variables,
  encode = false,
): string {
  return text.replace(PLACEHOLDER, (_, rawName: string) => {
    const name = rawName.trim();
    // own properties only: a name like "constructor" must not read the prototype
    const value = Object.hasOwn(variables, name) ? variables[name] : '';
    return encode ? encodeURIComponent(value) : value;
  });
}

function interpolateJson(value: unknown, variables: Variables): unknown {
  if (typeof value === 'string') return interpolate(value, variables);
  if (Array.isArray(value)) {
    return value.map(v => interpolateJson(v, variables));
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, interpolateJson(v, variables)]),
    );
  }
  return value;
}

const FORBIDDEN_PATH_PARTS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Reads `a.b.0.c` out of parsed JSON. Missing parts give undefined, and
 * prototype keys are never followed.
 */
export function getByPath(data: unknown, path: string): unknown {
  const trimmed = path.trim();
  if (!trimmed) return data;

  let current = data;
  for (const part of trimmed.split('.')) {
    if (FORBIDDEN_PATH_PARTS.has(part)) return undefined;
    if (current === null || typeof current !== 'object') return undefined;
    if (Array.isArray(current)) {
      if (!/^\d+$/.test(part)) return undefined;
      current = current[Number(part)];
    } else {
      if (!Object.hasOwn(current, part)) return undefined;
      current = (current as Record<string, unknown>)[part];
    }
  }
  return current;
}

function valueToString(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/** Writes each mapped response value into `variables` (as text). */
export function applyResponseMapping(
  mapping: ResponseMapping[],
  result: ApiCallResult,
  variables: Variables,
): void {
  for (const { variable, path } of mapping) {
    const name = variable.trim();
    if (!name) continue;

    const key = path.trim();
    if (key === '$status') variables[name] = String(result.status);
    else if (key === '$ok') variables[name] = String(result.ok);
    else if (key === '$error') variables[name] = result.error ?? '';
    else variables[name] = valueToString(getByPath(result.data, key));
  }
}

/** The result of a mocked call: `mockResponseJson`, as JSON if it parses. */
export function mockApiResult(api: ApiEndpoint): ApiCallResult {
  const raw = api.mockResponseJson.trim();
  let data: unknown = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
  }
  return {
    ok: true,
    status: 200,
    statusText: 'OK (mock)',
    data,
    error: null,
    mock: true,
  };
}

export type BuiltRequest =
  { ok: true; url: string; init: RequestInit } | { ok: false; error: string };

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const METHODS_WITH_BODY = ['POST', 'PUT', 'PATCH'];

function setHeader(
  headers: Record<string, string>,
  name: string,
  value: string,
): void {
  for (const existing of Object.keys(headers)) {
    if (existing.toLowerCase() === name.toLowerCase()) delete headers[existing];
  }
  headers[name] = value;
}

function hasHeader(headers: Record<string, string>, name: string): boolean {
  return Object.keys(headers).some(k => k.toLowerCase() === name.toLowerCase());
}

/** base64 that also copes with non-Latin-1 text (btoa alone throws on it). */
function base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return btoa(String.fromCharCode(...bytes));
}

/**
 * Turns an endpoint into a request: fills `${var}` placeholders, applies the
 * auth scheme and builds the body. Never sends anything, and refuses what it
 * cannot send safely (a URL that isn't http(s), a bad header name, a body
 * that isn't JSON, auth with no secret).
 */
export function buildApiRequest(
  api: ApiEndpoint,
  variables: Variables,
): BuiltRequest {
  let url: URL;
  try {
    url = new URL(interpolate(api.url.trim(), variables, true));
  } catch {
    return {
      ok: false,
      error:
        'The URL is not a complete address (start it with http:// or https://).',
    };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return {
      ok: false,
      error: 'Only http:// and https:// URLs can be called.',
    };
  }

  const headers: Record<string, string> = {};
  for (const header of api.headers) {
    const name = header.key.trim();
    if (!name) continue;
    if (!HEADER_NAME.test(name)) {
      return { ok: false, error: `"${name}" is not a valid header name.` };
    }
    setHeader(headers, name, interpolate(header.value, variables));
  }

  const secret = api.authValue;
  switch (api.authScheme) {
    case 'bearer':
      if (!secret) return { ok: false, error: 'Bearer auth needs a token.' };
      setHeader(headers, 'Authorization', `Bearer ${secret}`);
      break;
    case 'basic':
      if (!secret) {
        return { ok: false, error: 'Basic auth needs user:password.' };
      }
      setHeader(headers, 'Authorization', `Basic ${base64(secret)}`);
      break;
    case 'api-key': {
      const name = api.apiKeyHeader.trim() || DEFAULT_API_KEY_HEADER;
      if (!HEADER_NAME.test(name)) {
        return { ok: false, error: `"${name}" is not a valid header name.` };
      }
      if (!secret) return { ok: false, error: 'API key auth needs a key.' };
      setHeader(headers, name, secret);
      break;
    }
    case 'none':
      break;
  }

  let body: string | undefined;
  const template = api.requestBodyTemplate.trim();
  if (template && METHODS_WITH_BODY.includes(api.method)) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(template);
    } catch {
      return { ok: false, error: 'The request body is not valid JSON.' };
    }
    body = JSON.stringify(interpolateJson(parsed, variables));
    if (!hasHeader(headers, 'Content-Type')) {
      headers['Content-Type'] = 'application/json';
    }
  }

  return {
    ok: true,
    url: url.toString(),
    init: {
      method: api.method,
      headers,
      body,
      // never send the builder's cookies or its address along
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    },
  };
}
