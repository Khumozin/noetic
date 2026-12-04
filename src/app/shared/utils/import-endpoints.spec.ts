import { ImportedEndpoints, parseEndpoints } from './import-endpoints';

const ok = (value: unknown): ImportedEndpoints => {
  const result = parseEndpoints(JSON.stringify(value));
  if (!result.ok) throw new Error(result.error);
  return result.value;
};
const fail = (text: string) => {
  const result = parseEndpoints(text);
  if (result.ok) throw new Error('expected a failure');
  return result.error;
};

const postman = (item: unknown[], extra: Record<string, unknown> = {}) => ({
  info: {
    name: 'Bank',
    schema:
      'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  item,
  ...extra,
});
const request = (name: string, req: Record<string, unknown>) => ({
  name,
  request: req,
});

describe('parseEndpoints', () => {
  describe('input checks', () => {
    it('should reject text that is not JSON', () => {
      expect(fail('nope')).toContain('not valid JSON');
    });

    it('should reject JSON that is not an object', () => {
      expect(fail('[1]')).toBe('Expected a JSON object.');
    });

    it('should reject JSON that is neither Postman nor OpenAPI', () => {
      expect(fail('{"a":1}')).toContain('does not look like');
    });

    it('should reject a file that is too large', () => {
      expect(fail(' '.repeat(5 * 1024 * 1024 + 1))).toContain('too large');
    });
  });

  describe('Postman', () => {
    it('should read method, url and name', () => {
      const result = ok(
        postman([
          request('List', { method: 'GET', url: { raw: 'http://x/api' } }),
        ]),
      );

      expect(result.source).toBe('postman');
      expect(result.title).toBe('Bank');
      expect(result.endpoints[0]).toMatchObject({
        name: 'List',
        method: 'GET',
        url: 'http://x/api',
      });
    });

    it('should accept a url given as a plain string', () => {
      expect(
        ok(postman([request('A', { method: 'GET', url: 'http://x/a' })]))
          .endpoints[0].url,
      ).toBe('http://x/a');
    });

    it('should turn {{var}} into ${var} in urls, headers and bodies', () => {
      const e = ok(
        postman([
          request('A', {
            method: 'POST',
            url: '{{base}}/a/{{ id }}',
            header: [{ key: 'X-T', value: '{{t}}' }],
            body: { mode: 'raw', raw: '{"a":"{{x}}"}' },
          }),
        ]),
      ).endpoints[0];

      expect(e.url).toBe('${base}/a/${id}');
      expect(e.headers[0].value).toBe('${t}');
      expect(e.requestBodyTemplate).toBe('{"a":"${x}"}');
    });

    it('should prefix a name with its folders', () => {
      const e = ok(
        postman([
          {
            name: 'Account',
            item: [
              {
                name: 'Admin',
                item: [request('Get', { method: 'GET', url: 'u' })],
              },
            ],
          },
        ]),
      ).endpoints[0];

      expect(e.name).toBe('Account / Admin / Get');
    });

    it('should start every endpoint mocked, unauthenticated and without params', () => {
      expect(
        ok(postman([request('A', { method: 'GET', url: 'u' })])).endpoints[0],
      ).toMatchObject({
        useMock: true,
        authScheme: 'none',
        authValue: '',
        queryParams: [],
        mockResponseJson: '',
      });
    });

    it('should skip disabled and unnamed headers', () => {
      const e = ok(
        postman([
          request('A', {
            method: 'GET',
            url: 'u',
            header: [
              { key: 'A', value: '1', disabled: true },
              { key: ' ', value: '2' },
              { key: 'B', value: '3' },
            ],
          }),
        ]),
      ).endpoints[0];

      expect(e.headers.map(h => h.key)).toEqual(['B']);
    });

    it('should keep a credential header but blank its value, and say so', () => {
      const result = ok(
        postman([
          request('A', {
            method: 'GET',
            url: 'u',
            header: [{ key: 'Authorization', value: 'Bearer s3cret' }],
          }),
        ]),
      );

      expect(result.endpoints[0].headers[0]).toMatchObject({
        key: 'Authorization',
        value: '',
      });
      expect(result.skipped.join(' ')).toContain('"Authorization" header');
      expect(JSON.stringify(result)).not.toContain('s3cret');
    });

    it('should map bearer, basic and api-key auth without importing secrets', () => {
      const withAuth = (type: string, extra: Record<string, unknown> = {}) =>
        ok(
          postman([request('A', { method: 'GET', url: 'u' })], {
            auth: {
              type,
              [type]: [{ key: 'token', value: 'topsecret' }],
              ...extra,
            },
          }),
        );

      expect(withAuth('bearer').endpoints[0]).toMatchObject({
        authScheme: 'bearer',
        authValue: '',
      });
      expect(withAuth('basic').endpoints[0].authScheme).toBe('basic');
      expect(withAuth('apikey').endpoints[0].authScheme).toBe('api-key');
      expect(JSON.stringify(withAuth('bearer'))).not.toContain('topsecret');
    });

    it('should read the api-key header name', () => {
      const e = ok(
        postman([request('A', { method: 'GET', url: 'u' })], {
          auth: { type: 'apikey', apikey: [{ key: 'key', value: 'X-Mine' }] },
        }),
      ).endpoints[0];

      expect(e.apiKeyHeader).toBe('X-Mine');
    });

    it('should let a request override the collection auth', () => {
      const e = ok(
        postman(
          [
            {
              name: 'A',
              request: { method: 'GET', url: 'u', auth: { type: 'noauth' } },
            },
          ],
          { auth: { type: 'bearer' } },
        ),
      ).endpoints[0];

      expect(e.authScheme).toBe('none');
    });

    it('should report an unsupported auth type', () => {
      const result = ok(
        postman([request('A', { method: 'GET', url: 'u' })], {
          auth: { type: 'oauth2' },
        }),
      );

      expect(result.endpoints[0].authScheme).toBe('none');
      expect(result.skipped.join(' ')).toContain('oauth2 authentication');
    });

    it('should leave out a body that is not plain JSON, and say so', () => {
      const result = ok(
        postman([
          request('A', {
            method: 'POST',
            url: 'u',
            body: { mode: 'raw', raw: '{"a": {{x}} }' },
          }),
        ]),
      );

      expect(result.endpoints[0].requestBodyTemplate).toBe('');
      expect(result.skipped.join(' ')).toContain('not plain JSON');
    });

    it('should report body modes that are not supported', () => {
      const result = ok(
        postman([
          request('A', {
            method: 'POST',
            url: 'u',
            body: { mode: 'formdata' },
          }),
        ]),
      );

      expect(result.skipped.join(' ')).toContain('formdata request bodies');
    });

    it('should skip a method noetic cannot send', () => {
      const result = ok(
        postman([
          request('Head', { method: 'HEAD', url: 'u' }),
          request('Get', { method: 'GET', url: 'u' }),
        ]),
      );

      expect(result.endpoints.map(e => e.name)).toEqual(['Get']);
      expect(result.skipped.join(' ')).toContain('HEAD requests');
    });

    it('should read collection variables', () => {
      const result = ok(
        postman([request('A', { method: 'GET', url: 'u' })], {
          variable: [
            { key: 'base', value: 'http://localhost:5001' },
            { key: '  ', value: 'x' },
          ],
        }),
      );

      expect(result.variables).toEqual([
        { key: 'base', value: 'http://localhost:5001' },
      ]);
    });

    it('should fail when there are no requests', () => {
      expect(fail(JSON.stringify(postman([])))).toBe(
        'No requests were found in this collection.',
      );
    });
  });

  describe('OpenAPI', () => {
    const doc = (paths: unknown, extra: Record<string, unknown> = {}) => ({
      openapi: '3.0.3',
      info: { title: 'Accounts' },
      paths,
      ...extra,
    });

    it('should list each operation', () => {
      const result = ok(
        doc({
          '/accounts': {
            get: { summary: 'List accounts' },
            post: { operationId: 'createAccount' },
          },
        }),
      );

      expect(result.source).toBe('openapi');
      expect(result.title).toBe('Accounts');
      expect(result.endpoints.map(e => [e.name, e.method, e.url])).toEqual([
        ['List accounts', 'GET', '/accounts'],
        ['createAccount', 'POST', '/accounts'],
      ]);
    });

    it('should name an operation by method and path when it has no name', () => {
      expect(ok(doc({ '/a': { get: {} } })).endpoints[0].name).toBe('GET /a');
    });

    it('should turn the first server into a baseUrl variable', () => {
      const result = ok(
        doc(
          { '/a': { get: {} } },
          { servers: [{ url: 'http://localhost:5001/' }] },
        ),
      );

      expect(result.variables).toEqual([
        { key: 'baseUrl', value: 'http://localhost:5001' },
      ]);
      expect(result.endpoints[0].url).toBe('${baseUrl}/a');
    });

    it('should turn {id} path parameters into ${id}', () => {
      expect(
        ok(doc({ '/accounts/{id}/balance': { get: {} } })).endpoints[0].url,
      ).toBe('/accounts/${id}/balance');
    });

    it('should add query parameters as ${name} placeholders', () => {
      const e = ok(
        doc({
          '/t': {
            get: {
              parameters: [
                { in: 'query', name: 'status' },
                { in: 'path', name: 'x' },
              ],
            },
          },
        }),
      ).endpoints[0];

      expect(e.queryParams.map(p => [p.key, p.value])).toEqual([
        ['status', '${status}'],
      ]);
    });

    it('should report header parameters as skipped', () => {
      const result = ok(
        doc({
          '/t': { get: { parameters: [{ in: 'header', name: 'X-Tenant' }] } },
        }),
      );

      expect(result.skipped.join(' ')).toContain('"X-Tenant" header parameter');
    });

    it('should build a body template from the schema, with type hints', () => {
      const e = ok(
        doc({
          '/t': {
            post: {
              requestBody: {
                content: {
                  'application/json': {
                    schema: {
                      properties: {
                        ownerName: { type: 'string' },
                        initialBalance: { type: 'number' },
                        active: { type: 'boolean' },
                        count: { type: 'integer' },
                      },
                    },
                  },
                },
              },
            },
          },
        }),
      ).endpoints[0];

      expect(JSON.parse(e.requestBodyTemplate)).toEqual({
        ownerName: '${ownerName}',
        initialBalance: '${initialBalance:number}',
        active: '${active:boolean}',
        count: '${count:number}',
      });
    });

    it('should use a body example when there is one', () => {
      const e = ok(
        doc({
          '/t': {
            post: {
              requestBody: {
                content: { 'application/json': { example: { a: 1 } } },
              },
            },
          },
        }),
      ).endpoints[0];

      expect(JSON.parse(e.requestBodyTemplate)).toEqual({ a: 1 });
    });

    it('should not give a GET a body', () => {
      const e = ok(
        doc({
          '/t': {
            get: {
              requestBody: {
                content: { 'application/json': { example: { a: 1 } } },
              },
            },
          },
        }),
      ).endpoints[0];

      expect(e.requestBodyTemplate).toBe('');
    });

    it('should report a body that is not JSON', () => {
      const result = ok(
        doc({
          '/t': { post: { requestBody: { content: { 'text/xml': {} } } } },
        }),
      );

      expect(result.skipped.join(' ')).toContain('only JSON request bodies');
    });

    it('should skip operations noetic cannot send', () => {
      const result = ok(doc({ '/t': { get: {}, options: {} } }));

      expect(result.endpoints).toHaveLength(1);
      expect(result.skipped.join(' ')).toContain('OPTIONS');
    });

    it('should fail without paths or operations', () => {
      expect(fail(JSON.stringify({ openapi: '3.0.0' }))).toContain('no paths');
      expect(fail(JSON.stringify(doc({})))).toContain('No operations');
    });
  });
});
