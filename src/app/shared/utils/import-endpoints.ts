import {
  ApiEndpoint,
  AuthScheme,
  DEFAULT_API_KEY_HEADER,
  HttpMethod,
} from '../models/api.schema';

/** A parsed collection, ready to add to an app. Endpoints start mocked. */
export interface ImportedEndpoints {
  source: 'postman' | 'openapi';
  /** The collection's or API's own name, if it has one. */
  title: string;
  endpoints: Omit<ApiEndpoint, 'id'>[];
  /** Collection variables / server URL, as values for an environment. */
  variables: { key: string; value: string }[];
  /** What could not be carried over, in plain words. */
  skipped: string[];
}

export type ParseEndpointsResult =
  { ok: true; value: ImportedEndpoints } | { ok: false; error: string };

export const MAX_ENDPOINT_FILE_BYTES = 5 * 1024 * 1024;

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
// header names whose values are credentials; kept as rows, values dropped
const SENSITIVE_HEADER =
  /^(authorization|proxy-authorization|cookie|x-api-key|api-key|apikey)$|token|secret|password|credential/i;

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const asString = (v: unknown): string => (typeof v === 'string' ? v : '');

/** `{{name}}` (Postman) → `${name}` (noetic). */
export function fromPostmanVariables(text: string): string {
  return text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, '${$1}');
}

/** `{name}` path templates (OpenAPI) → `${name}`. */
function fromOpenApiPath(path: string): string {
  return path.replace(/\{([^{}]+)\}/g, '${$1}');
}

const blankEndpoint = (): Omit<ApiEndpoint, 'id'> => ({
  name: '',
  method: 'GET',
  url: '',
  description: '',
  headers: [],
  mockResponseJson: '',
  useMock: true,
  authScheme: 'none',
  authValue: '',
  apiKeyHeader: DEFAULT_API_KEY_HEADER,
  requestBodyTemplate: '',
  queryParams: [],
});

const rowId = () => crypto.randomUUID();

/** Reads a Postman v2.x collection or an OpenAPI 3 document. */
export function parseEndpoints(text: string): ParseEndpointsResult {
  if (text.length > MAX_ENDPOINT_FILE_BYTES) {
    return { ok: false, error: 'This file is too large to import.' };
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return {
      ok: false,
      error:
        'This is not valid JSON. Paste a Postman collection or an OpenAPI 3 file as JSON.',
    };
  }
  if (!isObject(json)) {
    return { ok: false, error: 'Expected a JSON object.' };
  }
  if (typeof json['openapi'] === 'string') {
    return parseOpenApi(json);
  }
  if (Array.isArray(json['item'])) {
    return parsePostman(json);
  }
  return {
    ok: false,
    error:
      'This does not look like a Postman collection (v2.x) or an OpenAPI 3 file.',
  };
}

// ---------------------------------------------------------------- Postman

function parsePostman(collection: Json): ParseEndpointsResult {
  const skipped: string[] = [];
  const endpoints: Omit<ApiEndpoint, 'id'>[] = [];

  const rootAuth = isObject(collection['auth']) ? collection['auth'] : null;
  walkPostman(
    collection['item'] as unknown[],
    [],
    rootAuth,
    endpoints,
    skipped,
  );

  if (endpoints.length === 0) {
    return { ok: false, error: 'No requests were found in this collection.' };
  }

  const variables = (
    Array.isArray(collection['variable']) ? collection['variable'] : []
  )
    .filter(isObject)
    .map(v => ({ key: asString(v['key']), value: asString(v['value']) }))
    .filter(v => v.key.trim() !== '');

  return {
    ok: true,
    value: {
      source: 'postman',
      title: isObject(collection['info'])
        ? asString(collection['info']['name'])
        : '',
      endpoints,
      variables,
      skipped,
    },
  };
}

function walkPostman(
  items: unknown[],
  folders: string[],
  inheritedAuth: Json | null,
  endpoints: Omit<ApiEndpoint, 'id'>[],
  skipped: string[],
): void {
  for (const item of items) {
    if (!isObject(item)) continue;
    const name = asString(item['name']) || 'Request';
    const auth = isObject(item['auth']) ? item['auth'] : inheritedAuth;

    if (Array.isArray(item['item'])) {
      walkPostman(item['item'], [...folders, name], auth, endpoints, skipped);
    } else if (isObject(item['request'])) {
      const label = [...folders, name].join(' / ');
      // auth on the request itself wins over what the folder or collection set
      const requestAuth = isObject(item['request']['auth'])
        ? item['request']['auth']
        : auth;
      const endpoint = postmanRequest(
        item['request'],
        requestAuth,
        label,
        skipped,
      );
      if (endpoint) endpoints.push({ ...endpoint, name: label });
    }
  }
}

function postmanRequest(
  request: Json,
  auth: Json | null,
  label: string,
  skipped: string[],
): Omit<ApiEndpoint, 'id'> | null {
  const method = asString(request['method']).toUpperCase() as HttpMethod;
  if (!METHODS.includes(method)) {
    skipped.push(
      `${label}: ${asString(request['method']) || 'unknown'} requests are not supported.`,
    );
    return null;
  }

  const rawUrl = isObject(request['url'])
    ? asString(request['url']['raw'])
    : asString(request['url']);
  const endpoint: Omit<ApiEndpoint, 'id'> = {
    ...blankEndpoint(),
    method,
    url: fromPostmanVariables(rawUrl.trim()),
    description: asString(request['description']),
  };

  if (Array.isArray(request['header'])) {
    for (const header of request['header'].filter(isObject)) {
      if (header['disabled'] === true) continue;
      const key = asString(header['key']).trim();
      if (!key) continue;
      const secret = SENSITIVE_HEADER.test(key);
      if (secret)
        skipped.push(
          `${label}: the value of the "${key}" header was left blank.`,
        );
      endpoint.headers.push({
        id: rowId(),
        key,
        value: secret ? '' : fromPostmanVariables(asString(header['value'])),
      });
    }
  }

  applyPostmanAuth(endpoint, auth, label, skipped);

  const body = isObject(request['body']) ? request['body'] : null;
  if (body && body['mode'] === 'raw') {
    const raw = fromPostmanVariables(asString(body['raw'])).trim();
    if (raw) {
      try {
        JSON.parse(raw);
        endpoint.requestBodyTemplate = raw;
      } catch {
        skipped.push(
          `${label}: the request body is not plain JSON, so it was left out.`,
        );
      }
    }
  } else if (body && typeof body['mode'] === 'string') {
    skipped.push(`${label}: ${body['mode']} request bodies are not supported.`);
  }

  return endpoint;
}

function applyPostmanAuth(
  endpoint: Omit<ApiEndpoint, 'id'>,
  auth: Json | null,
  label: string,
  skipped: string[],
): void {
  const type = auth ? asString(auth['type']) : 'noauth';
  if (type === 'noauth' || type === '') return;

  const schemes: Record<string, AuthScheme> = {
    bearer: 'bearer',
    basic: 'basic',
    apikey: 'api-key',
  };
  const scheme = schemes[type];
  if (!scheme) {
    skipped.push(`${label}: ${type} authentication is not supported.`);
    return;
  }
  endpoint.authScheme = scheme;
  // the secret itself is never imported
  skipped.push(
    `${label}: set the ${type} credential yourself; it is not imported.`,
  );
  if (scheme === 'api-key' && auth && Array.isArray(auth['apikey'])) {
    const keyName = auth['apikey']
      .filter(isObject)
      .find(entry => entry['key'] === 'key');
    const name = keyName ? asString(keyName['value']).trim() : '';
    if (name) endpoint.apiKeyHeader = name;
  }
}

// ---------------------------------------------------------------- OpenAPI

function parseOpenApi(doc: Json): ParseEndpointsResult {
  const paths = isObject(doc['paths']) ? doc['paths'] : null;
  if (!paths) {
    return { ok: false, error: 'This OpenAPI file has no paths.' };
  }

  const skipped: string[] = [];
  const endpoints: Omit<ApiEndpoint, 'id'>[] = [];
  const variables: { key: string; value: string }[] = [];

  const servers = Array.isArray(doc['servers'])
    ? doc['servers'].filter(isObject)
    : [];
  const server = servers[0]
    ? asString(servers[0]['url']).replace(/\/+$/, '')
    : '';
  if (server) variables.push({ key: 'baseUrl', value: server });
  const base = server ? '${baseUrl}' : '';

  for (const [path, item] of Object.entries(paths)) {
    if (!isObject(item)) continue;
    for (const [verb, operation] of Object.entries(item)) {
      const method = verb.toUpperCase() as HttpMethod;
      if (!isObject(operation)) continue;
      if (!METHODS.includes(method)) {
        if (['HEAD', 'OPTIONS', 'TRACE'].includes(verb.toUpperCase())) {
          skipped.push(
            `${verb.toUpperCase()} ${path}: ${verb.toUpperCase()} requests are not supported.`,
          );
        }
        continue;
      }
      const label = `${method} ${path}`;
      const endpoint: Omit<ApiEndpoint, 'id'> = {
        ...blankEndpoint(),
        name:
          asString(operation['summary']) ||
          asString(operation['operationId']) ||
          label,
        method,
        url: base + fromOpenApiPath(path),
        description: asString(operation['description']),
      };

      const parameters = [
        ...(Array.isArray(item['parameters']) ? item['parameters'] : []),
        ...(Array.isArray(operation['parameters'])
          ? operation['parameters']
          : []),
      ].filter(isObject);
      for (const param of parameters) {
        const name = asString(param['name']).trim();
        if (param['in'] === 'query' && name) {
          endpoint.queryParams.push({
            id: rowId(),
            key: name,
            value: '${' + name + '}',
          });
        } else if (param['in'] === 'header' && name) {
          skipped.push(
            `${label}: the "${name}" header parameter was not imported.`,
          );
        }
      }

      const template = openApiBody(operation['requestBody']);
      if (template === false) {
        skipped.push(`${label}: only JSON request bodies are supported.`);
      } else if (template !== null && METHODS.slice(1, 4).includes(method)) {
        endpoint.requestBodyTemplate = JSON.stringify(template, null, 2);
      }

      endpoints.push(endpoint);
    }
  }

  if (endpoints.length === 0) {
    return {
      ok: false,
      error: 'No operations were found in this OpenAPI file.',
    };
  }

  return {
    ok: true,
    value: {
      source: 'openapi',
      title: isObject(doc['info']) ? asString(doc['info']['title']) : '',
      endpoints,
      variables,
      skipped,
    },
  };
}

/**
 * A JSON body template for an OpenAPI request body: the first example if
 * there is one, else one `${property}` per top-level property (numbers and
 * booleans get a type hint). null: no body. false: not JSON.
 */
function openApiBody(requestBody: unknown): unknown {
  if (!isObject(requestBody) || !isObject(requestBody['content'])) return null;
  const content = requestBody['content'];
  const json = content['application/json'];
  if (!isObject(json)) return Object.keys(content).length ? false : null;
  if (json['example'] !== undefined) return json['example'];

  const schema = isObject(json['schema']) ? json['schema'] : null;
  const properties =
    schema && isObject(schema['properties']) ? schema['properties'] : null;
  if (!properties) return {};

  return Object.fromEntries(
    Object.entries(properties).map(([name, prop]) => {
      const type = isObject(prop) ? asString(prop['type']) : '';
      const hint =
        type === 'integer' || type === 'number'
          ? ':number'
          : type === 'boolean'
            ? ':boolean'
            : '';
      return [name, '${' + name + hint + '}'];
    }),
  );
}
