import { ApiEndpoint } from '../models/api.schema';
import {
  ApiCallResult,
  applyFilter,
  applyResponseMapping,
  buildApiRequest,
  failedResult,
  getByPath,
  interpolate,
  interpolateWith,
  lookupIn,
  mockApiResult,
  serverMessage,
} from './api-call';

function endpoint(overrides: Partial<ApiEndpoint> = {}): ApiEndpoint {
  return {
    id: 'e1',
    name: 'Users',
    method: 'GET',
    url: 'https://api.example.com/users',
    description: '',
    headers: [],
    mockResponseJson: '',
    useMock: false,
    authScheme: 'none',
    authValue: '',
    apiKeyHeader: 'X-API-Key',
    requestBodyTemplate: '',
    queryParams: [],
    ...overrides,
  };
}

const ok = (data: unknown, status = 200): ApiCallResult => ({
  ok: true,
  status,
  statusText: 'OK',
  data,
  error: null,
  mock: false,
});

describe('interpolate', () => {
  it('should fill a placeholder from a variable', () => {
    expect(interpolate('Hello ${name}!', { name: 'Ada' })).toBe('Hello Ada!');
  });

  it('should fill several, including the same one twice', () => {
    expect(interpolate('${a}-${b}-${a}', { a: '1', b: '2' })).toBe('1-2-1');
  });

  it('should tolerate spaces inside the braces', () => {
    expect(interpolate('${ name }', { name: 'Ada' })).toBe('Ada');
  });

  it('should make an unknown variable empty', () => {
    expect(interpolate('[${nope}]', {})).toBe('[]');
  });

  it('should leave text without placeholders alone', () => {
    expect(interpolate('plain $ { text }', {})).toBe('plain $ { text }');
  });

  it('should not re-expand a value that itself looks like a placeholder', () => {
    expect(interpolate('${a}', { a: '${b}', b: 'secret' })).toBe('${b}');
  });

  it('should URL-encode values when asked', () => {
    expect(interpolate('/q?x=${v}', { v: 'a b&c/d' }, true)).toBe(
      '/q?x=a%20b%26c%2Fd',
    );
  });

  it('should not encode by default', () => {
    expect(interpolate('${v}', { v: 'a b&c' })).toBe('a b&c');
  });

  it.each(['constructor', '__proto__', 'toString', 'hasOwnProperty'])(
    'should not read the prototype through the name "%s"',
    name => {
      expect(interpolate('${' + name + '}', {})).toBe('');
    },
  );

  it('should allow names with dots and dashes', () => {
    expect(
      interpolate('${user.id}/${a-b}', { 'user.id': '7', 'a-b': 'x' }),
    ).toBe('7/x');
  });
});

describe('getByPath', () => {
  const data = {
    user: { name: 'Ada', tags: ['a', 'b'] },
    items: [{ id: 1 }, { id: 2 }],
    zero: 0,
    no: false,
    nothing: null,
  };

  it('should read nested properties', () => {
    expect(getByPath(data, 'user.name')).toBe('Ada');
  });

  it('should read array items by index', () => {
    expect(getByPath(data, 'items.1.id')).toBe(2);
    expect(getByPath(data, 'user.tags.0')).toBe('a');
  });

  it('should return the whole value for an empty path', () => {
    expect(getByPath(data, '')).toBe(data);
    expect(getByPath(data, '   ')).toBe(data);
  });

  it('should keep falsy values rather than treating them as missing', () => {
    expect(getByPath(data, 'zero')).toBe(0);
    expect(getByPath(data, 'no')).toBe(false);
    expect(getByPath(data, 'nothing')).toBeNull();
  });

  it.each([
    'missing',
    'user.missing',
    'items.9',
    'items.x',
    'user.name.deeper',
  ])('should give undefined for %j', path => {
    expect(getByPath(data, path)).toBeUndefined();
  });

  it('should give undefined for a non-object', () => {
    expect(getByPath('text', 'length')).toBeUndefined();
    expect(getByPath(null, 'a')).toBeUndefined();
    expect(getByPath(undefined, 'a')).toBeUndefined();
  });

  it.each([
    '__proto__',
    'constructor',
    'prototype',
    'user.__proto__',
    'user.constructor.name',
    'items.constructor',
  ])('should never follow the prototype chain (%j)', path => {
    expect(getByPath(data, path)).toBeUndefined();
  });

  it('should not read inherited properties of a plain object', () => {
    expect(getByPath({}, 'toString')).toBeUndefined();
  });
});

describe('applyResponseMapping', () => {
  const map = (
    pairs: [string, string][],
    result: ApiCallResult,
    variables: Record<string, string> = {},
  ) => {
    applyResponseMapping(
      pairs.map(([variable, path], i) => ({ id: String(i), variable, path })),
      result,
      variables,
    );
    return variables;
  };

  it('should copy a value into a variable', () => {
    expect(map([['n', 'user.name']], ok({ user: { name: 'Ada' } }))).toEqual({
      n: 'Ada',
    });
  });

  it('should write numbers and booleans as text', () => {
    expect(
      map(
        [
          ['a', 'n'],
          ['b', 'f'],
        ],
        ok({ n: 42, f: false }),
      ),
    ).toEqual({ a: '42', b: 'false' });
  });

  it('should write objects and arrays as JSON text', () => {
    expect(map([['o', 'user']], ok({ user: { a: 1 } }))).toEqual({
      o: '{"a":1}',
    });
    expect(map([['l', 'list']], ok({ list: [1, 2] }))).toEqual({ l: '[1,2]' });
  });

  it('should write the whole response for an empty path', () => {
    expect(map([['all', '']], ok({ a: 1 }))).toEqual({ all: '{"a":1}' });
  });

  it('should write plain-text responses as they are', () => {
    expect(map([['t', '']], ok('hello'))).toEqual({ t: 'hello' });
  });

  it('should write an empty value for a path that is not there', () => {
    expect(map([['x', 'nope']], ok({}))).toEqual({ x: '' });
  });

  it('should write an empty value for null', () => {
    expect(map([['x', 'a']], ok({ a: null }))).toEqual({ x: '' });
  });

  it('should expose the outcome through $status, $ok and $error', () => {
    const failed = failedResult('boom', 503, 'Unavailable');

    expect(
      map(
        [
          ['s', '$status'],
          ['k', '$ok'],
          ['e', '$error'],
        ],
        failed,
      ),
    ).toEqual({ s: '503', k: 'false', e: 'boom' });
    expect(map([['k', '$ok']], ok({}))).toEqual({ k: 'true' });
  });

  it('should write several mappings in order, later ones winning on a clash', () => {
    expect(
      map(
        [
          ['v', 'a'],
          ['v', 'b'],
        ],
        ok({ a: '1', b: '2' }),
      ),
    ).toEqual({ v: '2' });
  });

  it('should skip a mapping with no variable name', () => {
    expect(
      map(
        [
          ['', 'a'],
          ['  ', 'a'],
        ],
        ok({ a: 1 }),
      ),
    ).toEqual({});
  });

  it('should trim the variable name and the path', () => {
    expect(map([['  n  ', '  a  ']], ok({ a: 'x' }))).toEqual({ n: 'x' });
  });

  it('should leave other variables alone', () => {
    expect(map([['n', 'a']], ok({ a: 'x' }), { keep: 'me' })).toEqual({
      keep: 'me',
      n: 'x',
    });
  });

  it('should not read the prototype through a hostile path', () => {
    expect(map([['x', '__proto__.polluted']], ok({}))).toEqual({ x: '' });
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
  });
});

describe('mockApiResult', () => {
  it('should return the mock body as parsed JSON', () => {
    expect(mockApiResult(endpoint({ mockResponseJson: '{"a":1}' }))).toEqual({
      ok: true,
      status: 200,
      statusText: 'OK (mock)',
      data: { a: 1 },
      error: null,
      mock: true,
    });
  });

  it('should return the raw text when the mock is not JSON', () => {
    expect(mockApiResult(endpoint({ mockResponseJson: 'plain' })).data).toBe(
      'plain',
    );
  });

  it('should return null data for an empty mock', () => {
    expect(mockApiResult(endpoint({ mockResponseJson: '  ' })).data).toBeNull();
  });
});

describe('buildApiRequest', () => {
  const build = (overrides: Partial<ApiEndpoint> = {}, vars = {}) =>
    buildApiRequest(endpoint(overrides), vars);

  const built = (overrides: Partial<ApiEndpoint> = {}, vars = {}) => {
    const request = build(overrides, vars);
    if (!request.ok) throw new Error(request.error);
    return request;
  };

  const failure = (overrides: Partial<ApiEndpoint> = {}, vars = {}) => {
    const request = build(overrides, vars);
    if (request.ok) throw new Error('expected a failure');
    return request.error;
  };

  const headers = (overrides: Partial<ApiEndpoint> = {}, vars = {}) =>
    built(overrides, vars).init.headers as Record<string, string>;

  describe('the URL', () => {
    it('should accept https and http', () => {
      expect(built({ url: 'https://a.example/x' }).url).toBe(
        'https://a.example/x',
      );
      expect(built({ url: 'http://a.example/x' }).url).toBe(
        'http://a.example/x',
      );
    });

    it('should trim it', () => {
      expect(built({ url: '  https://a.example/x  ' }).url).toBe(
        'https://a.example/x',
      );
    });

    it.each(['', '/relative/path', 'a.example/x', 'not a url'])(
      'should refuse %j as not a complete address',
      url => {
        expect(failure({ url })).toContain('complete address');
      },
    );

    it.each([
      'javascript:alert(1)',
      'file:///etc/passwd',
      'ftp://a.example',
      'data:text/plain,hi',
      'blob:https://a.example/x',
    ])('should refuse the scheme of %j', url => {
      expect(failure({ url })).toMatch(/Only http|complete address/);
    });

    it('should fill ${var} placeholders, URL-encoded', () => {
      const request = built(
        { url: 'https://a.example/users/${id}?q=${q}' },
        { id: '7', q: 'a b&c' },
      );

      expect(request.url).toBe('https://a.example/users/7?q=a%20b%26c');
    });

    it('should not let a variable change the host', () => {
      const request = built(
        { url: 'https://a.example/${path}' },
        { path: '@evil.example/x' },
      );

      expect(new URL(request.url).host).toBe('a.example');
    });

    it('should not let a variable add path or query structure', () => {
      const request = built(
        { url: 'https://a.example/x?a=${v}' },
        { v: '1&admin=true#frag' },
      );

      expect(new URL(request.url).searchParams.get('admin')).toBeNull();
      expect(new URL(request.url).hash).toBe('');
    });
  });

  describe('the method and defaults', () => {
    it('should use the endpoint method', () => {
      expect(built({ method: 'DELETE' }).init.method).toBe('DELETE');
    });

    it('should never send cookies or the builder address', () => {
      const init = built().init;

      expect(init.credentials).toBe('omit');
      expect(init.referrerPolicy).toBe('no-referrer');
    });
  });

  describe('headers', () => {
    it('should send the configured headers', () => {
      expect(
        headers({
          headers: [
            { id: '1', key: 'Accept', value: 'application/json' },
            { id: '2', key: 'X-Trace', value: 'abc' },
          ],
        }),
      ).toEqual({ Accept: 'application/json', 'X-Trace': 'abc' });
    });

    it('should skip a header with no name', () => {
      expect(
        headers({ headers: [{ id: '1', key: '  ', value: 'x' }] }),
      ).toEqual({});
    });

    it('should fill ${var} placeholders in values', () => {
      expect(
        headers(
          { headers: [{ id: '1', key: 'X-User', value: 'user-${id}' }] },
          { id: '9' },
        ),
      ).toEqual({ 'X-User': 'user-9' });
    });

    it.each(['bad name', 'bad:name', 'new\nline', 'é'])(
      'should refuse the header name %j',
      key => {
        expect(failure({ headers: [{ id: '1', key, value: 'x' }] })).toContain(
          'not a valid header name',
        );
      },
    );
  });

  describe('auth', () => {
    it('should add nothing for none', () => {
      expect(headers({ authScheme: 'none', authValue: 'ignored' })).toEqual({});
    });

    it('should send a bearer token', () => {
      expect(headers({ authScheme: 'bearer', authValue: 'tok123' })).toEqual({
        Authorization: 'Bearer tok123',
      });
    });

    it('should send basic credentials base64-encoded', () => {
      expect(headers({ authScheme: 'basic', authValue: 'ada:s3cret' })).toEqual(
        { Authorization: `Basic ${btoa('ada:s3cret')}` },
      );
    });

    it('should encode non-Latin-1 basic credentials as UTF-8', () => {
      const header = headers({
        authScheme: 'basic',
        authValue: 'ädä:pässwörd',
      })['Authorization'];

      const decoded = new TextDecoder().decode(
        Uint8Array.from(atob(header.replace('Basic ', '')), c =>
          c.charCodeAt(0),
        ),
      );
      expect(decoded).toBe('ädä:pässwörd');
    });

    it('should send an API key in the configured header', () => {
      expect(
        headers({
          authScheme: 'api-key',
          authValue: 'k1',
          apiKeyHeader: 'X-Token',
        }),
      ).toEqual({ 'X-Token': 'k1' });
    });

    it('should default the API key header name when blank', () => {
      expect(
        headers({ authScheme: 'api-key', authValue: 'k1', apiKeyHeader: '  ' }),
      ).toEqual({ 'X-API-Key': 'k1' });
    });

    it('should refuse an invalid API key header name', () => {
      expect(
        failure({
          authScheme: 'api-key',
          authValue: 'k',
          apiKeyHeader: 'bad name',
        }),
      ).toContain('not a valid header name');
    });

    it.each([
      ['bearer', 'Bearer auth needs a token.'],
      ['basic', 'Basic auth needs user:password.'],
      ['api-key', 'API key auth needs a key.'],
    ] as const)(
      'should refuse %s auth with no secret',
      (authScheme, message) => {
        expect(failure({ authScheme, authValue: '' })).toBe(message);
      },
    );

    it('should let the auth scheme win over a header of the same name, whatever its case', () => {
      const result = headers({
        authScheme: 'bearer',
        authValue: 'real',
        headers: [{ id: '1', key: 'authorization', value: 'Bearer stale' }],
      });

      expect(result).toEqual({ Authorization: 'Bearer real' });
    });

    it('should not fill ${var} placeholders in the secret', () => {
      expect(
        headers({ authScheme: 'bearer', authValue: 'a${x}b' }, { x: 'LEAK' }),
      ).toEqual({ Authorization: 'Bearer a${x}b' });
    });
  });

  describe('the body', () => {
    const post = (
      template: string,
      vars = {},
      extra: Partial<ApiEndpoint> = {},
    ) =>
      built({ method: 'POST', requestBodyTemplate: template, ...extra }, vars);

    it.each(['POST', 'PUT', 'PATCH'] as const)(
      'should send a body for %s',
      method => {
        expect(
          built({ method, requestBodyTemplate: '{"a":1}' }).init.body,
        ).toBe('{"a":1}');
      },
    );

    it.each(['GET', 'DELETE'] as const)(
      'should not send a body for %s',
      method => {
        const request = built({ method, requestBodyTemplate: '{"a":1}' });

        expect(request.init.body).toBeUndefined();
        expect(
          (request.init.headers as Record<string, string>)['Content-Type'],
        ).toBeUndefined();
      },
    );

    it('should send no body when the template is empty', () => {
      expect(post('   ').init.body).toBeUndefined();
    });

    it('should send JSON with a content type', () => {
      const request = post('{"a":1}');

      expect(
        (request.init.headers as Record<string, string>)['Content-Type'],
      ).toBe('application/json');
    });

    it('should keep a content type the user set', () => {
      const request = post(
        '{"a":1}',
        {},
        {
          headers: [
            { id: '1', key: 'content-type', value: 'application/vnd.api+json' },
          ],
        },
      );

      expect(request.init.headers).toEqual({
        'content-type': 'application/vnd.api+json',
      });
    });

    it('should normalize the JSON', () => {
      expect(post('{ "a" :  1 }').init.body).toBe('{"a":1}');
    });

    it('should fill ${var} placeholders inside string values', () => {
      expect(post('{"name":"${who}","n":1}', { who: 'Ada' }).init.body).toBe(
        '{"name":"Ada","n":1}',
      );
    });

    it('should fill placeholders in nested objects and arrays', () => {
      expect(
        post('{"a":{"b":["${x}",{"c":"${x}"}]}}', { x: '1' }).init.body,
      ).toBe('{"a":{"b":["1",{"c":"1"}]}}');
    });

    it('should keep a variable value from breaking out of the JSON', () => {
      const body = post('{"name":"${who}"}', {
        who: '","admin":true,"x":"',
      }).init.body as string;

      expect(JSON.parse(body)).toEqual({ name: '","admin":true,"x":"' });
    });

    it('should leave non-string values alone', () => {
      expect(post('{"n":1,"b":true,"z":null}').init.body).toBe(
        '{"n":1,"b":true,"z":null}',
      );
    });

    it('should not fill placeholders in object keys', () => {
      expect(post('{"${k}":1}', { k: 'x' }).init.body).toBe('{"${k}":1}');
    });

    it('should refuse a template that is not valid JSON', () => {
      expect(() => post('{"a": ${x}}')).toThrow('not valid JSON');
    });
  });
});

describe('interpolateWith and type hints', () => {
  it('should fill from any lookup', () => {
    expect(
      interpolateWith('${a.b}!', name => (name === 'a.b' ? 'x' : undefined)),
    ).toBe('x!');
  });

  it('should make a name the lookup does not know empty', () => {
    expect(interpolateWith('[${nope}]', () => undefined)).toBe('[]');
  });

  it('should read plain variables, own properties only', () => {
    const lookup = lookupIn({ a: '1' });
    expect(lookup('a')).toBe('1');
    expect(lookup('toString')).toBeUndefined();
    expect(lookup('constructor')).toBeUndefined();
  });

  it('should treat ${name:number} in text like ${name}', () => {
    expect(interpolate('n=${n:number}', { n: '5' })).toBe('n=5');
  });

  it('should allow dotted names in a plain variable map (row.id)', () => {
    expect(interpolate('${row.id}', { 'row.id': '7' })).toBe('7');
  });
});

describe('buildApiRequest: query parameters, typed values and base URLs', () => {
  const param = (key: string, value: string) => ({
    id: key,
    key,
    value,
  });
  const run = (overrides: Partial<ApiEndpoint>, vars = {}) =>
    buildApiRequest(endpoint(overrides), vars);
  const url = (overrides: Partial<ApiEndpoint>, vars = {}) => {
    const r = run(overrides, vars);
    if (!r.ok) throw new Error(r.error);
    return r.url;
  };
  const body = (template: string, vars = {}) => {
    const r = run({ method: 'POST', requestBodyTemplate: template }, vars);
    return r.ok ? JSON.parse(r.init.body as string) : r.error;
  };

  describe('query parameters', () => {
    it('should add each parameter to the URL', () => {
      expect(
        url({ queryParams: [param('status', 'DONE'), param('page', '2')] }),
      ).toBe('https://api.example.com/users?status=DONE&page=2');
    });

    it('should fill variables in names and values', () => {
      expect(
        url({ queryParams: [param('${k}', '${v}')] }, { k: 'q', v: 'a b' }),
      ).toBe('https://api.example.com/users?q=a+b');
    });

    it('should leave out a parameter whose value is empty', () => {
      expect(
        url({ queryParams: [param('status', '${status}'), param('a', '1')] }),
      ).toBe('https://api.example.com/users?a=1');
    });

    it('should leave out a parameter with no name', () => {
      expect(url({ queryParams: [param('  ', 'x')] })).toBe(
        'https://api.example.com/users',
      );
    });

    it('should keep a query string already in the URL', () => {
      expect(
        url({
          url: 'https://api.example.com/users?x=1',
          queryParams: [param('y', '2')],
        }),
      ).toBe('https://api.example.com/users?x=1&y=2');
    });

    it('should encode characters that could change the query', () => {
      expect(url({ queryParams: [param('q', 'a&b=c#d')] })).toBe(
        'https://api.example.com/users?q=a%26b%3Dc%23d',
      );
    });

    it('should send every parameter with the same name', () => {
      expect(url({ queryParams: [param('t', 'a'), param('t', 'b')] })).toBe(
        'https://api.example.com/users?t=a&t=b',
      );
    });
  });

  describe('a base URL placeholder', () => {
    it('should keep the whole base address when the URL starts with a placeholder', () => {
      expect(
        url({ url: '${base}/api/users' }, { base: 'http://localhost:5001' }),
      ).toBe('http://localhost:5001/api/users');
    });

    it('should still encode placeholders after the base', () => {
      expect(
        url(
          { url: '${base}/api/users/${id}' },
          { base: 'http://localhost:5001', id: 'a/b' },
        ),
      ).toBe('http://localhost:5001/api/users/a%2Fb');
    });

    it('should encode a placeholder that is not at the start', () => {
      expect(url({ url: 'https://x.test/${p}' }, { p: 'a:b' })).toBe(
        'https://x.test/a%3Ab',
      );
    });

    it('should refuse a base that is not http(s)', () => {
      const r = run({ url: '${base}/x' }, { base: 'javascript:alert(1)//' });
      expect(r.ok).toBe(false);
    });

    it('should report an unset base as an incomplete address', () => {
      const r = run({ url: '${base}/x' });
      expect(r.ok).toBe(false);
    });
  });

  describe('typed body values', () => {
    it('should send ${n:number} as a number', () => {
      expect(body('{"amount":"${n:number}"}', { n: '200.50' })).toEqual({
        amount: 200.5,
      });
    });

    it('should send ${b:boolean} as a boolean', () => {
      expect(body('{"on":"${b:boolean}"}', { b: 'true' })).toEqual({
        on: true,
      });
      expect(body('{"on":"${b:boolean}"}', { b: 'false' })).toEqual({
        on: false,
      });
    });

    it('should send ${j:json} as parsed JSON', () => {
      expect(body('{"tags":"${j:json}"}', { j: '["a","b"]' })).toEqual({
        tags: ['a', 'b'],
      });
    });

    it('should type values inside nested objects and lists', () => {
      expect(body('{"a":{"b":["${n:number}"]}}', { n: '3' })).toEqual({
        a: { b: [3] },
      });
    });

    it('should refuse a number that is not one, without sending anything', () => {
      expect(body('{"amount":"${n:number}"}', { n: 'abc' })).toBe(
        '"n" is not a number (got "abc").',
      );
    });

    it('should refuse an empty number', () => {
      expect(body('{"amount":"${n:number}"}')).toContain('is not a number');
    });

    it('should refuse Infinity', () => {
      expect(body('{"a":"${n:number}"}', { n: 'Infinity' })).toContain(
        'is not a number',
      );
    });

    it('should refuse a boolean that is neither', () => {
      expect(body('{"a":"${b:boolean}"}', { b: 'yes' })).toContain(
        'is not true or false',
      );
    });

    it('should refuse invalid JSON for ${j:json}', () => {
      expect(body('{"a":"${j:json}"}', { j: '{nope' })).toBe(
        '"j" is not valid JSON.',
      );
    });

    it('should keep ${x:number} inside longer text as text', () => {
      expect(body('{"a":"id-${n:number}"}', { n: '5' })).toEqual({ a: 'id-5' });
    });

    it('should not let a typed value break the body shape', () => {
      expect(body('{"a":"${j:json}"}', { j: '{"admin":true}' })).toEqual({
        a: { admin: true },
      });
    });
  });

  describe('serverMessage', () => {
    it.each([
      ['message', { message: 'Insufficient funds' }, 'Insufficient funds'],
      ['error', { error: 'Bad thing' }, 'Bad thing'],
      ['detail', { detail: 'Not found' }, 'Not found'],
      ['title', { title: 'Validation failed' }, 'Validation failed'],
      [
        'error_description',
        { error_description: 'Token expired' },
        'Token expired',
      ],
    ])('should read %s', (_name, body, expected) => {
      expect(serverMessage(body)).toBe(expected);
    });

    it('should prefer message to the others', () => {
      expect(serverMessage({ error: 'x', message: 'y' })).toBe('y');
    });

    it('should join a list of messages (as validation libraries send)', () => {
      expect(
        serverMessage({ message: ['a must be a number', 'b is required'] }),
      ).toBe('a must be a number; b is required');
    });

    it('should read a message nested in an error object', () => {
      expect(serverMessage({ error: { message: 'Deep' } })).toBe('Deep');
    });

    it('should use a short plain-text body', () => {
      expect(serverMessage('Account not found')).toBe('Account not found');
    });

    it('should not use a page of HTML as a message', () => {
      expect(serverMessage('<html><body>Bad gateway</body></html>')).toBeNull();
    });

    it('should not use a very long text', () => {
      expect(serverMessage('x'.repeat(400))).toBeNull();
    });

    it.each([
      null,
      undefined,
      5,
      true,
      [],
      {},
      { message: '' },
      { message: '   ' },
      '',
    ])('should be null for %j', body => {
      expect(serverMessage(body)).toBeNull();
    });

    it('should skip empty entries in a list', () => {
      expect(serverMessage({ message: ['', 'real'] })).toBe('real');
    });
  });

  describe('$message in a response mapping', () => {
    it('should map the server’s message', () => {
      const variables: Record<string, string> = {};
      applyResponseMapping(
        [{ id: 'm', variable: 'why', path: '$message' }],
        { ...ok({}), ok: false, message: 'Insufficient funds' },
        variables,
      );

      expect(variables).toEqual({ why: 'Insufficient funds' });
    });

    it('should map empty when there is none', () => {
      const variables: Record<string, string> = {};
      applyResponseMapping(
        [{ id: 'm', variable: 'why', path: '$message' }],
        ok({}),
        variables,
      );

      expect(variables).toEqual({ why: '' });
    });
  });

  describe('${value|filter} in text', () => {
    const run = (text: string, vars: Record<string, string> = {}) =>
      interpolate(text, vars);

    it('should write money in the given currency and locale', () => {
      expect(run('${b|currency:ZAR:en-ZA}', { b: '1250.5' })).toBe(
        new Intl.NumberFormat('en-ZA', {
          style: 'currency',
          currency: 'ZAR',
        }).format(1250.5),
      );
    });

    it('should default the currency to dollars', () => {
      expect(run('${b|currency::en-US}', { b: '5' })).toBe('$5.00');
    });

    it('should group digits of a number', () => {
      expect(run('${n|number:en-US}', { n: '1234567' })).toBe('1,234,567');
    });

    it('should write a percentage', () => {
      expect(run('${n|percent:en-US}', { n: '0.256' })).toBe('25.6%');
    });

    it('should write a date in a style', () => {
      const date = new Date(2026, 0, 5, 12).toISOString();

      expect(run('${d|date:long:en-US}', { d: date })).toBe(
        new Intl.DateTimeFormat('en-US', { dateStyle: 'long' }).format(
          new Date(date),
        ),
      );
    });

    it('should take a locale without a style for a date', () => {
      const date = new Date(2026, 0, 5, 12).toISOString();

      expect(run('${d|date:en-US}', { d: date })).toBe(
        new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(
          new Date(date),
        ),
      );
    });

    it('should write a date and time', () => {
      const date = new Date(2026, 0, 5, 12, 30).toISOString();

      expect(run('${d|datetime:short:en-US}', { d: date })).toBe(
        new Intl.DateTimeFormat('en-US', {
          dateStyle: 'short',
          timeStyle: 'short',
        }).format(new Date(date)),
      );
    });

    it('should apply filters left to right, each seeing the text the one before wrote', () => {
      // "1,234.5" is no longer a number, so the currency filter leaves it alone
      expect(run('${n|number:en-US|currency:USD:en-US}', { n: '1234.5' })).toBe(
        '1,234.5',
      );
    });

    it('should leave a value that cannot be formatted as it is', () => {
      expect(run('${n|currency:ZAR}', { n: 'abc' })).toBe('abc');
      expect(run('${d|date}', { d: 'soon' })).toBe('soon');
    });

    it('should leave an empty value empty', () => {
      expect(run('[${n|currency:ZAR}]')).toBe('[]');
    });

    it('should ignore an unknown filter', () => {
      expect(run('${n|shout}', { n: 'hi' })).toBe('hi');
    });

    it('should tolerate spaces around the pieces', () => {
      expect(run('${ n | number : en-US }', { n: '1234' })).toBe('1,234');
    });

    it('should work next to a type hint on the name', () => {
      expect(run('${n:number|number:en-US}', { n: '1234' })).toBe('1,234');
    });

    it('should read dotted names', () => {
      expect(
        run('${row.balance|number:en-US}', { 'row.balance': '1500' }),
      ).toBe('1,500');
    });

    it('should be encoded after it is formatted, in a URL', () => {
      expect(interpolate('/x/${n|number:en-US}', { n: '1234' }, true)).toBe(
        '/x/1%2C234',
      );
    });
  });

  describe('applyFilter', () => {
    it('should pass a value through for an unknown filter', () => {
      expect(applyFilter('x', 'nope')).toBe('x');
    });

    it('should read a filter written with extra colons', () => {
      expect(applyFilter('5', 'currency:ZAR:en-ZA:extra')).toContain('5');
    });
  });
});
