import { ApiEndpoint, DEFAULT_API_KEY_HEADER } from '../models/api.schema';
import { ResponseMapping } from '../models/workflow.schema';
import { formatValue } from './format-value';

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
  /** What the server said went wrong (its `message` / `error` / `detail` text), when it said anything. */
  message?: string | null;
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
// `${amount:number}`: a type hint, used only when a whole JSON string value is
// one placeholder (see interpolateJson); everywhere else it reads as `${amount}`
const TYPE_HINT = /^(.*?)\s*:\s*(number|boolean|json)$/;

/** Looks a placeholder name up; undefined when there is no such value. */
export type Lookup = (name: string) => string | undefined;

/** Reads a plain variable map, own properties only. */
export function lookupIn(variables: Variables): Lookup {
  return name => (Object.hasOwn(variables, name) ? variables[name] : undefined);
}

function bareName(rawName: string): string {
  const name = rawName.trim();
  return TYPE_HINT.exec(name)?.[1].trim() ?? name;
}

const DATE_STYLES = ['short', 'medium', 'long'];

/**
 * Applies one `|filter:arg:arg` to a value: `currency:ZAR:en-ZA`,
 * `number:en-ZA`, `percent`, `date:long:en-ZA`, `datetime`. An unknown filter
 * leaves the value as it is.
 */
export function applyFilter(value: string, filter: string): string {
  const [name, ...args] = filter.split(':').map(part => part.trim());
  switch (name) {
    case 'currency':
      return formatValue(value, {
        format: 'currency',
        currency: args[0],
        locale: args[1],
      });
    case 'number':
    case 'percent':
      return formatValue(value, { format: name, locale: args[0] });
    case 'date':
    case 'datetime': {
      const style = DATE_STYLES.includes(args[0])
        ? (args[0] as 'short')
        : undefined;
      return formatValue(value, {
        format: name,
        dateStyle: style,
        locale: style ? args[1] : args[0],
      });
    }
    default:
      return value;
  }
}

/**
 * Fills `${name}` placeholders using `lookup`; an unknown name becomes empty.
 * With `encode`, values are URL-encoded (for URLs).
 */
export function interpolateWith(
  text: string,
  lookup: Lookup,
  encode = false,
): string {
  return text.replace(PLACEHOLDER, (_, rawName: string) => {
    const [head, ...filters] = rawName.split('|');
    let value = lookup(bareName(head)) ?? '';
    for (const filter of filters) value = applyFilter(value, filter);
    return encode ? encodeURIComponent(value) : value;
  });
}

/**
 * Fills `${name}` placeholders from workflow variables; an unknown name
 * becomes empty. With `encode`, values are URL-encoded (for URLs).
 */
export function interpolate(
  text: string,
  variables: Variables,
  encode = false,
): string {
  return interpolateWith(text, lookupIn(variables), encode);
}

class BodyError extends Error {}

const WHOLE_TYPED = /^\$\{\s*([^{}:]+?)\s*:\s*(number|boolean|json)\s*\}$/;

/** `"${n:number}"` becomes the number, `${b:boolean}` a boolean, `${j:json}` parsed JSON. */
function typedValue(text: string, variables: Variables): unknown | undefined {
  const match = WHOLE_TYPED.exec(text.trim());
  if (!match) return undefined;
  const [, name, type] = match;
  const raw = (Object.hasOwn(variables, name) ? variables[name] : '').trim();
  if (type === 'number') {
    const n = Number(raw);
    if (raw === '' || !Number.isFinite(n)) {
      throw new BodyError(`"${name}" is not a number (got "${raw}").`);
    }
    return n;
  }
  if (type === 'boolean') {
    if (raw !== 'true' && raw !== 'false') {
      throw new BodyError(`"${name}" is not true or false (got "${raw}").`);
    }
    return raw === 'true';
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new BodyError(`"${name}" is not valid JSON.`);
  }
}

function interpolateJson(value: unknown, variables: Variables): unknown {
  if (typeof value === 'string') {
    const typed = typedValue(value, variables);
    return typed === undefined ? interpolate(value, variables) : typed;
  }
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

export function valueToString(value: unknown): string {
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
    else if (key === '$message') variables[name] = result.message ?? '';
    else variables[name] = valueToString(getByPath(result.data, key));
  }
}

const MESSAGE_KEYS = [
  'message',
  'error',
  'detail',
  'title',
  'error_description',
];

/**
 * The human-readable reason in an error response: the first of `message`,
 * `error`, `detail`, `title` that holds text (a list of messages is joined),
 * or the body itself when it is short plain text. Null when there is none.
 */
export function serverMessage(data: unknown): string | null {
  const asText = (value: unknown): string | null => {
    if (typeof value === 'string') return value.trim() || null;
    if (Array.isArray(value)) {
      const parts = value.map(asText).filter((v): v is string => v !== null);
      return parts.length ? parts.join('; ') : null;
    }
    if (value !== null && typeof value === 'object') {
      return (
        MESSAGE_KEYS.map(k =>
          asText((value as Record<string, unknown>)[k]),
        ).find(v => v !== null) ?? null
      );
    }
    return null;
  };

  if (typeof data === 'string') {
    const text = data.trim();
    // a short plain answer is a message; a page of HTML is not
    return text && text.length <= 300 && !text.startsWith('<') ? text : null;
  }
  return asText(data);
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

const LEADING_PLACEHOLDER = /^\$\{([^{}]+)\}/;

/**
 * Fills placeholders in a URL, URL-encoding their values, except a placeholder
 * the URL starts with: that is the service's base address (an environment
 * value like `http://localhost:5001`), which must stay as written.
 */
function interpolateUrl(url: string, variables: Variables): string {
  const lead = LEADING_PLACEHOLDER.exec(url);
  if (!lead) return interpolate(url, variables, true);
  const base = interpolate(lead[0], variables);
  return base + interpolate(url.slice(lead[0].length), variables, true);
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
    url = new URL(interpolateUrl(api.url.trim(), variables));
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

  for (const param of api.queryParams) {
    const key = interpolate(param.key, variables).trim();
    const value = interpolate(param.value, variables);
    if (key && value !== '') url.searchParams.append(key, value);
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
    try {
      body = JSON.stringify(interpolateJson(parsed, variables));
    } catch (error) {
      if (error instanceof BodyError) {
        return { ok: false, error: error.message };
      }
      throw error;
    }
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
