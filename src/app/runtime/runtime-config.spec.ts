import { ApiEndpoint } from '../shared/models/api.schema';
import { makeApp } from './make-test-app';
import {
  applyRuntimeConfig,
  EMPTY_RUNTIME_CONFIG,
  parseRuntimeConfig,
  runtimeConfigExample,
} from './runtime-config';

const endpoint = (over: Partial<ApiEndpoint> = {}): ApiEndpoint => ({
  id: 'e1',
  name: 'Accounts',
  method: 'GET',
  url: '${base}/accounts',
  description: '',
  headers: [],
  mockResponseJson: '',
  useMock: false,
  authScheme: 'none',
  authValue: '',
  apiKeyHeader: 'X-API-Key',
  requestBodyTemplate: '',
  queryParams: [],
  ...over,
});

const env = (variables: [string, string][], id = 'dev') => ({
  id,
  name: id,
  variables: variables.map(([key, value], i) => ({ id: `v${i}`, key, value })),
});

const config = (over: Record<string, unknown>) => ({
  ...EMPTY_RUNTIME_CONFIG,
  ...over,
});

describe('parseRuntimeConfig', () => {
  it('should read a full config', () => {
    const result = parseRuntimeConfig(
      JSON.stringify({
        environment: { base: 'http://x' },
        credentials: { e1: 'tok' },
        headers: { e1: { 'X-Gateway': 'k' } },
        signedIn: true,
      }),
    );

    expect(result).toEqual({
      ok: true,
      config: {
        environment: { base: 'http://x' },
        credentials: { e1: 'tok' },
        headers: { e1: { 'X-Gateway': 'k' } },
        signedIn: true,
      },
    });
  });

  it('should default every part', () => {
    expect(parseRuntimeConfig('{}')).toEqual({
      ok: true,
      config: {
        environment: {},
        credentials: {},
        headers: {},
        signedIn: false,
      },
    });
  });

  it('should reject text that is not JSON', () => {
    expect(parseRuntimeConfig('nope')).toEqual({
      ok: false,
      error: 'config.json is not valid JSON.',
    });
  });

  it('should reject values of the wrong kind and say where', () => {
    const result = parseRuntimeConfig('{"environment":{"base":5}}');

    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toContain('environment.base');
  });

  it('should reject a config that is not an object', () => {
    expect(parseRuntimeConfig('[1]').ok).toBe(false);
  });

  it('should ignore keys it does not know (such as the endpoints notes)', () => {
    expect(
      parseRuntimeConfig('{"endpoints":{"e1":"Accounts"},"other":1}').ok,
    ).toBe(true);
  });
});

describe('applyRuntimeConfig', () => {
  describe('environment values', () => {
    it('should override a value of the active environment', () => {
      const app = makeApp({
        environments: [env([['base', 'http://dev']])],
        activeEnvironmentId: 'dev',
      });

      const { app: applied } = applyRuntimeConfig(
        app,
        config({ environment: { base: 'http://prod' } }),
      );

      expect(applied.environments[0].variables[0].value).toBe('http://prod');
    });

    it('should add a value the environment did not have', () => {
      const app = makeApp({
        environments: [env([['a', '1']])],
        activeEnvironmentId: 'dev',
      });

      const { app: applied } = applyRuntimeConfig(
        app,
        config({ environment: { b: '2' } }),
      );

      expect(
        applied.environments[0].variables.map(v => [v.key, v.value]),
      ).toEqual([
        ['a', '1'],
        ['b', '2'],
      ]);
    });

    it('should only touch the active environment', () => {
      const app = makeApp({
        environments: [
          env([['base', 'dev']], 'dev'),
          env([['base', 'stage']], 'stage'),
        ],
        activeEnvironmentId: 'dev',
      });

      const { app: applied } = applyRuntimeConfig(
        app,
        config({ environment: { base: 'prod' } }),
      );

      expect(applied.environments[1].variables[0].value).toBe('stage');
    });

    it('should create and activate a Runtime environment when there is none', () => {
      const { app: applied } = applyRuntimeConfig(
        makeApp(),
        config({ environment: { base: 'http://x' } }),
      );

      expect(applied.activeEnvironmentId).toBe('runtime');
      expect(applied.environments[0]).toMatchObject({
        id: 'runtime',
        name: 'Runtime',
      });
      expect(applied.environments[0].variables[0]).toMatchObject({
        key: 'base',
        value: 'http://x',
      });
    });

    it('should leave environments alone when the config has no values', () => {
      const app = makeApp({
        environments: [env([['a', '1']])],
        activeEnvironmentId: 'dev',
      });

      expect(
        applyRuntimeConfig(app, EMPTY_RUNTIME_CONFIG).app.environments,
      ).toEqual(app.environments);
    });

    it('should fill in a credential-named value the file had blanked', () => {
      const app = makeApp({
        environments: [env([['api_token', 'from-the-file']])],
        activeEnvironmentId: 'dev',
      });

      const { app: applied } = applyRuntimeConfig(
        app,
        config({ environment: { api_token: 'from-config' } }),
      );

      expect(applied.environments[0].variables[0].value).toBe('from-config');
    });
  });

  describe('secrets', () => {
    it('should never use a secret that is in the app file', () => {
      const app = makeApp({
        apis: [
          endpoint({
            authScheme: 'bearer',
            authValue: 'from-the-file',
            headers: [
              { id: 'h', key: 'Authorization', value: 'Bearer leaked' },
            ],
          }),
        ],
        environments: [env([['client_secret', 'leaked-too']])],
        activeEnvironmentId: 'dev',
      });

      const { app: applied } = applyRuntimeConfig(app, EMPTY_RUNTIME_CONFIG);

      expect(JSON.stringify(applied)).not.toContain('from-the-file');
      expect(JSON.stringify(applied)).not.toContain('leaked');
    });

    it('should set a credential by endpoint id', () => {
      const app = makeApp({ apis: [endpoint({ authScheme: 'bearer' })] });

      const { app: applied } = applyRuntimeConfig(
        app,
        config({ credentials: { e1: 'tok' } }),
      );

      expect(applied.apis[0].authValue).toBe('tok');
    });

    it('should set a credential by endpoint name', () => {
      const app = makeApp({ apis: [endpoint({ authScheme: 'bearer' })] });

      const { app: applied } = applyRuntimeConfig(
        app,
        config({ credentials: { Accounts: 'tok' } }),
      );

      expect(applied.apis[0].authValue).toBe('tok');
    });

    it('should prefer an id to a name', () => {
      const app = makeApp({
        apis: [
          endpoint({ id: 'a', name: 'b' }),
          endpoint({ id: 'b', name: 'other' }),
        ],
      });

      const { app: applied } = applyRuntimeConfig(
        app,
        config({ credentials: { b: 'tok' } }),
      );

      expect(applied.apis.map(a => a.authValue)).toEqual(['', 'tok']);
    });

    it('should warn about a credential for an endpoint that does not exist', () => {
      const { warnings } = applyRuntimeConfig(
        makeApp({ apis: [endpoint()] }),
        config({ credentials: { nope: 'x' } }),
      );

      expect(warnings).toEqual([
        'Credential for "nope" does not match any endpoint.',
      ]);
    });

    it('should set a header value, replacing one that exists (any case)', () => {
      const app = makeApp({
        apis: [
          endpoint({ headers: [{ id: 'h', key: 'x-gateway', value: '' }] }),
        ],
      });

      const { app: applied } = applyRuntimeConfig(
        app,
        config({ headers: { e1: { 'X-Gateway': 'k' } } }),
      );

      expect(applied.apis[0].headers).toEqual([
        { id: 'h', key: 'x-gateway', value: 'k' },
      ]);
    });

    it('should add a header the endpoint did not have', () => {
      const { app: applied } = applyRuntimeConfig(
        makeApp({ apis: [endpoint()] }),
        config({ headers: { e1: { 'X-Gateway': 'k' } } }),
      );

      expect(applied.apis[0].headers).toEqual([
        { id: expect.any(String), key: 'X-Gateway', value: 'k' },
      ]);
    });

    it('should warn about headers for an unknown endpoint', () => {
      const { warnings } = applyRuntimeConfig(
        makeApp(),
        config({ headers: { nope: { A: 'b' } } }),
      );

      expect(warnings).toEqual([
        'Headers for "nope" does not match any endpoint.',
      ]);
    });
  });

  it('should not change the app it was given', () => {
    const app = makeApp({
      apis: [endpoint({ authValue: 'secret' })],
      environments: [env([['base', 'x']])],
      activeEnvironmentId: 'dev',
    });
    const before = JSON.stringify(app);

    applyRuntimeConfig(
      app,
      config({ environment: { base: 'y' }, credentials: { e1: 'z' } }),
    );

    expect(JSON.stringify(app)).toBe(before);
  });
});

describe('runtimeConfigExample', () => {
  it('should list the active environment values', () => {
    const example = runtimeConfigExample(
      makeApp({
        environments: [
          env([
            ['base', 'http://dev'],
            [' ', 'x'],
          ]),
        ],
        activeEnvironmentId: 'dev',
      }),
    );

    expect(example.environment).toEqual({ base: 'http://dev' });
  });

  it('should leave credential-named values blank', () => {
    const example = runtimeConfigExample(
      makeApp({
        environments: [env([['api_token', 'secret']])],
        activeEnvironmentId: 'dev',
      }),
    );

    expect(example.environment).toEqual({ api_token: '' });
  });

  it('should ask for a credential for each endpoint that authenticates', () => {
    const example = runtimeConfigExample(
      makeApp({
        apis: [
          endpoint({ id: 'a', name: 'A', authScheme: 'bearer' }),
          endpoint({ id: 'b', name: 'B', authScheme: 'none' }),
        ],
      }),
    );

    expect(example.credentials).toEqual({ a: '' });
    expect(example.endpoints).toEqual({ a: 'A (bearer)' });
  });

  it('should ask for headers whose value is a credential', () => {
    const example = runtimeConfigExample(
      makeApp({
        apis: [
          endpoint({
            headers: [
              { id: '1', key: 'X-Api-Key', value: 'secret' },
              { id: '2', key: 'Accept', value: 'json' },
            ],
          }),
        ],
      }),
    );

    expect(example.headers).toEqual({ e1: { 'X-Api-Key': '' } });
  });

  it('should never contain a secret from the app', () => {
    const example = runtimeConfigExample(
      makeApp({
        apis: [endpoint({ authScheme: 'bearer', authValue: 'top-secret' })],
      }),
    );

    expect(JSON.stringify(example)).not.toContain('top-secret');
  });

  it('should be a config the runtime accepts', () => {
    const example = runtimeConfigExample(
      makeApp({ apis: [endpoint({ authScheme: 'bearer' })] }),
    );

    expect(parseRuntimeConfig(JSON.stringify(example)).ok).toBe(true);
  });

  it('should start signed out', () => {
    expect(runtimeConfigExample(makeApp()).signedIn).toBe(false);
  });
});
