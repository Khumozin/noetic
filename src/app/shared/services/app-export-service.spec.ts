import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AngularApp } from '../models/app.schema';
import { ApisService } from './apis-service';
import {
  AppExportService,
  countRedactedSecrets,
  redactSecrets,
} from './app-export-service';
import { AppService } from './app-service';
import { EnvironmentsService } from './environments-service';

describe('AppExportService', () => {
  let service: AppExportService;
  let apps: AppService;
  let apis: ApisService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    service = TestBed.inject(AppExportService);
    apps = TestBed.inject(AppService);
    apis = TestBed.inject(ApisService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const header = (key: string, value: string) => ({
    id: crypto.randomUUID(),
    key,
    value,
  });

  const withHeaders = (headers: ReturnType<typeof header>[]): AngularApp => {
    apis.addApi({ name: 'Secure', headers });
    return apps.activeApp();
  };

  describe('serialize', () => {
    it('should wrap the app in a versioned envelope', () => {
      const parsed = JSON.parse(service.serialize(apps.activeApp()));

      expect(parsed.schemaVersion).toBe(1);
      expect(parsed.app.id).toBe(apps.activeApp().id);
      expect(Object.keys(parsed).sort()).toEqual(['app', 'schemaVersion']);
    });

    it('should pretty-print so the file diffs well', () => {
      expect(service.serialize(apps.activeApp())).toContain('\n  "app"');
    });

    it('should not mutate the app it serializes', () => {
      const app = withHeaders([header('Authorization', 'Bearer abc')]);
      const before = JSON.stringify(app);

      service.serialize(app);

      expect(JSON.stringify(app)).toBe(before);
    });
  });

  describe('redaction', () => {
    it.each([
      'Authorization',
      'authorization',
      'Proxy-Authorization',
      'Cookie',
      'Set-Cookie',
      'X-Api-Key',
      'api-key',
      'apikey',
      'X-Auth-Token',
      'X-Client-Secret',
      'x-password',
      'X-Credentials',
    ])('should blank the value of the %s header', key => {
      const app = redactSecrets(withHeaders([header(key, 'sekret')]));

      expect(app.apis[0].headers[0]).toMatchObject({ key, value: '' });
    });

    it.each(['Content-Type', 'Accept', 'X-Request-Id'])(
      'should keep the value of the %s header',
      key => {
        const app = redactSecrets(withHeaders([header(key, 'keep-me')]));

        expect(app.apis[0].headers[0].value).toBe('keep-me');
      },
    );

    it('should keep the header rows so the importer sees which to refill', () => {
      const app = redactSecrets(
        withHeaders([
          header('Authorization', 'Bearer abc'),
          header('Accept', 'application/json'),
        ]),
      );

      expect(app.apis[0].headers.map(h => h.key)).toEqual([
        'Authorization',
        'Accept',
      ]);
    });

    it('should leave the secret out of the serialized text entirely', () => {
      const text = service.serialize(
        withHeaders([header('Authorization', 'Bearer super-secret-123')]),
      );

      expect(text).not.toContain('super-secret-123');
    });
  });

  describe('countRedactedSecrets', () => {
    it('should count only sensitive headers that have a value', () => {
      const app = withHeaders([
        header('Authorization', 'Bearer abc'),
        header('X-Api-Key', 'k'),
        header('Cookie', ''), // nothing to leak
        header('Accept', 'application/json'),
      ]);

      expect(countRedactedSecrets(app)).toBe(2);
    });

    it('should be zero when no API has headers', () => {
      expect(countRedactedSecrets(apps.activeApp())).toBe(0);
    });

    it('should count across several endpoints', () => {
      apis.addApi({ name: 'A', headers: [header('Authorization', 'a')] });
      apis.addApi({ name: 'B', headers: [header('X-Auth-Token', 'b')] });

      expect(countRedactedSecrets(apps.activeApp())).toBe(2);
    });

    it('should agree with what redactSecrets blanks', () => {
      const app = withHeaders([header('Authorization', 'x')]);

      expect(countRedactedSecrets(redactSecrets(app))).toBe(0);
    });
  });

  describe('auth secrets', () => {
    const withAuth = (authValue: string) => {
      apis.addApi({ name: 'Secure', authScheme: 'bearer', authValue });
      return apps.activeApp();
    };

    it('should blank the auth secret but keep the scheme and header name', () => {
      apis.addApi({
        name: 'Keyed',
        authScheme: 'api-key',
        authValue: 'k-123',
        apiKeyHeader: 'X-Token-Name',
      });

      const [api] = redactSecrets(apps.activeApp()).apis;

      expect(api).toMatchObject({
        authScheme: 'api-key',
        authValue: '',
        apiKeyHeader: 'X-Token-Name',
      });
    });

    it('should leave the auth secret out of the serialized text entirely', () => {
      expect(service.serialize(withAuth('super-secret-456'))).not.toContain(
        'super-secret-456',
      );
    });

    it('should count a filled auth secret', () => {
      expect(countRedactedSecrets(withAuth('abc'))).toBe(1);
    });

    it('should not count an empty auth secret', () => {
      expect(countRedactedSecrets(withAuth(''))).toBe(0);
    });

    it('should count a header secret and an auth secret together', () => {
      apis.addApi({
        name: 'Both',
        authScheme: 'bearer',
        authValue: 'a',
        headers: [header('Cookie', 'c')],
      });

      expect(countRedactedSecrets(apps.activeApp())).toBe(2);
    });

    it('should keep the request body template and mock settings', () => {
      apis.addApi({
        name: 'Body',
        method: 'POST',
        requestBodyTemplate: '{"a":"${x}"}',
        useMock: false,
      });

      const [api] = redactSecrets(apps.activeApp()).apis;

      expect(api).toMatchObject({
        requestBodyTemplate: '{"a":"${x}"}',
        useMock: false,
      });
    });
  });

  describe('for the runtime', () => {
    it('should write a config.json with the app’s environment values and blanks for its secrets', () => {
      TestBed.inject(EnvironmentsService).addEnvironment('Dev', [
        { key: 'base', value: 'http://dev' },
        { key: 'api_token', value: 'sekret' },
      ]);
      apis.addApi({ name: 'Secure', authScheme: 'bearer', authValue: 'tok-1' });

      const config = JSON.parse(service.runtimeConfigText(apps.activeApp()));

      expect(config.environment).toEqual({ base: 'http://dev', api_token: '' });
      expect(Object.values(config.credentials)).toEqual(['']);
      expect(JSON.stringify(config)).not.toContain('sekret');
      expect(JSON.stringify(config)).not.toContain('tok-1');
    });

    describe('downloadForRuntime', () => {
      let clicked: HTMLAnchorElement[];

      beforeEach(() => {
        vi.stubGlobal('URL', {
          createObjectURL: () => 'blob:fake',
          revokeObjectURL: () => undefined,
        });
        clicked = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
          function (this: HTMLAnchorElement) {
            clicked.push(this);
          },
        );
      });

      it('should save app.noetic.json and config.json', () => {
        service.downloadForRuntime(apps.activeApp());

        expect(clicked.map(a => a.download)).toEqual([
          'app.noetic.json',
          'config.json',
        ]);
      });

      it('should write the app without its secrets', () => {
        const texts: string[] = [];
        vi.spyOn(service, 'serialize').mockImplementation(app => {
          texts.push('serialized');
          return JSON.stringify(app);
        });

        service.downloadForRuntime(apps.activeApp());

        expect(texts).toEqual(['serialized']);
      });
    });
  });

  describe('fileName', () => {
    it('should be named after the app slug', () => {
      apps.updateActiveAppMetadata({ slug: 'crm-tool' });

      expect(service.fileName(apps.activeApp())).toBe('crm-tool.noetic.json');
    });

    it('should fall back to a generic name for an empty slug', () => {
      apps.updateActiveAppMetadata({ slug: '' });

      expect(service.fileName(apps.activeApp())).toBe('app.noetic.json');
    });
  });

  describe('download', () => {
    let createObjectURL: ReturnType<typeof vi.fn>;
    let revokeObjectURL: ReturnType<typeof vi.fn>;
    let clicked: HTMLAnchorElement[];

    beforeEach(() => {
      createObjectURL = vi.fn(() => 'blob:fake');
      revokeObjectURL = vi.fn();
      vi.stubGlobal(
        'URL',
        Object.assign(URL, { createObjectURL, revokeObjectURL }),
      );
      clicked = [];
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
        function (this: HTMLAnchorElement) {
          clicked.push(this);
        },
      );
    });

    it('should click a download link named after the app', () => {
      service.download(apps.activeApp());

      expect(clicked).toHaveLength(1);
      expect(clicked[0].download).toBe(service.fileName(apps.activeApp()));
      expect(clicked[0].href).toContain('blob:fake');
    });

    it('should download the serialized JSON', async () => {
      service.download(apps.activeApp());

      const blob: Blob = createObjectURL.mock.calls[0][0];
      expect(blob.type).toBe('application/json');
      expect(await blob.text()).toBe(service.serialize(apps.activeApp()));
    });

    it('should clean up the link and the object URL', () => {
      service.download(apps.activeApp());

      expect(document.body.contains(clicked[0])).toBe(false);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:fake');
    });
  });

  describe('environment secrets', () => {
    const withEnv = (variables: { key: string; value: string }[]) => {
      TestBed.inject(EnvironmentsService).addEnvironment('Dev', variables);
      return apps.activeApp();
    };

    it('should blank a credential-looking environment value and keep the name', () => {
      const app = redactSecrets(
        withEnv([
          { key: 'api_token', value: 'sekret' },
          { key: 'region', value: 'eu' },
        ]),
      );

      const [token, region] = app.environments[0].variables;
      expect(token).toMatchObject({ key: 'api_token', value: '' });
      expect(region.value).toBe('eu');
    });

    it('should keep service addresses', () => {
      const app = redactSecrets(
        withEnv([
          { key: 'account_service_url', value: 'http://localhost:5001' },
        ]),
      );

      expect(app.environments[0].variables[0].value).toBe(
        'http://localhost:5001',
      );
    });

    it('should count them with the other secrets', () => {
      const app = withEnv([
        { key: 'password', value: 'x' },
        { key: 'secretKey', value: '' },
        { key: 'region', value: 'eu' },
      ]);

      expect(countRedactedSecrets(app)).toBe(1);
    });

    it('should leave the secret out of the serialized text', () => {
      expect(
        service.serialize(
          withEnv([{ key: 'client_secret', value: 'top-secret-9' }]),
        ),
      ).not.toContain('top-secret-9');
    });

    it('should keep the active environment', () => {
      const app = redactSecrets(withEnv([]));

      expect(app.activeEnvironmentId).toBe(app.environments[0].id);
    });
  });
});
