import { vi } from 'vitest';
import {
  loadAppFile,
  loadConfigFile,
  parseAppFile,
} from './fetch-runtime-files';
import { makeApp, page } from './make-test-app';

const respond = (body: string, status = 200): typeof fetch =>
  vi.fn(async () => new Response(body, { status })) as never;

const envelope = (app = makeApp()) => JSON.stringify({ schemaVersion: 1, app });

describe('parseAppFile', () => {
  it('should read the export file the builder writes', () => {
    const result = parseAppFile(envelope());

    expect(result.ok && result.value.metadata.name).toBe('Bank');
  });

  it('should read a bare app object', () => {
    const result = parseAppFile(JSON.stringify(makeApp()));

    expect(result.ok && result.value.id).toBe('app');
  });

  it('should fill in what an older export lacks', () => {
    const old = JSON.parse(envelope());
    delete old.app.environments;
    delete old.app.activeEnvironmentId;

    const result = parseAppFile(JSON.stringify(old));

    expect(result.ok && result.value.environments).toEqual([]);
  });

  it('should reject text that is not JSON', () => {
    expect(parseAppFile('nope')).toEqual({
      ok: false,
      error: 'app.noetic.json is not valid JSON.',
    });
  });

  it('should reject JSON that is not an app', () => {
    const result = parseAppFile('{"hello":1}');

    expect(!result.ok && result.error).toContain('not a Noetic app');
  });

  it('should keep the pages and the rest', () => {
    const app = makeApp({ pages: [page({ id: 'a' }), page({ id: 'b' })] });

    const result = parseAppFile(envelope(app));

    expect(result.ok && result.value.pages.map(p => p.id)).toEqual(['a', 'b']);
  });
});

describe('loadAppFile', () => {
  afterEach(() => vi.restoreAllMocks());

  it('should load and parse the app', async () => {
    const result = await loadAppFile('app.noetic.json', respond(envelope()));

    expect(result.ok).toBe(true);
  });

  it('should ask for the address it was given', async () => {
    const fetcher = respond(envelope());

    await loadAppFile('somewhere/app.json', fetcher);

    expect(fetcher).toHaveBeenCalledWith('somewhere/app.json');
  });

  it('should say when the file is missing', async () => {
    const result = await loadAppFile('app.noetic.json', respond('', 404));

    expect(!result.ok && result.error).toBe(
      'Could not load app.noetic.json (404). Put the exported app file there.',
    );
  });

  it('should say when the file cannot be reached at all', async () => {
    const result = await loadAppFile(
      'app.noetic.json',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }) as never,
    );

    expect(!result.ok && result.error).toBe('Could not reach app.noetic.json.');
  });

  it('should reject a file that is not an app', async () => {
    const result = await loadAppFile('app.noetic.json', respond('{"a":1}'));

    expect(result.ok).toBe(false);
  });

  it('should warn, not fail, about references that point nowhere', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const app = makeApp({ homePageId: 'gone' });

    const result = await loadAppFile('app.noetic.json', respond(envelope(app)));

    expect(result.ok).toBe(true);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('home page'));
  });
});

describe('loadConfigFile', () => {
  it('should read a valid config', async () => {
    const result = await loadConfigFile('config.json', {
      fetcher: respond('{"environment":{"a":"1"},"signedIn":true}'),
    });

    expect(result.ok && result.value.environment).toEqual({ a: '1' });
    expect(result.ok && result.value.signedIn).toBe(true);
  });

  it('should treat a missing file as no config', async () => {
    const result = await loadConfigFile('config.json', {
      fetcher: respond('', 404),
    });

    expect(result).toMatchObject({ ok: true, value: { environment: {} } });
  });

  it('should treat an unreachable file as no config', async () => {
    const result = await loadConfigFile('config.json', {
      fetcher: vi.fn(async () => {
        throw new TypeError('Failed');
      }) as never,
    });

    expect(result.ok).toBe(true);
  });

  it('should fail on a server error', async () => {
    const result = await loadConfigFile('config.json', {
      fetcher: respond('', 500),
    });

    expect(!result.ok && result.error).toBe(
      'Could not load config.json (500).',
    );
  });

  it('should fail on a config that is there but wrong, so a typo is not ignored', async () => {
    const result = await loadConfigFile('config.json', {
      fetcher: respond('{"environment":{"a":1}}'),
    });

    expect(result.ok).toBe(false);
  });

  it('should fail on a file that is not JSON', async () => {
    const result = await loadConfigFile('config.json', {
      fetcher: respond('<html>'),
    });

    expect(!result.ok && result.error).toBe('config.json is not valid JSON.');
  });

  describe('leniently', () => {
    it('should treat an HTML page (a dev server’s answer for an unknown address) as no config', async () => {
      const result = await loadConfigFile('/config.json', {
        lenient: true,
        fetcher: respond('<!doctype html><html></html>'),
      });

      expect(result.ok).toBe(true);
    });

    it('should still fail on JSON that is wrong', async () => {
      const result = await loadConfigFile('/config.json', {
        lenient: true,
        fetcher: respond('{"environment":{"a":1}}'),
      });

      expect(result.ok).toBe(false);
    });

    it('should still fail on broken JSON that starts like JSON', async () => {
      const result = await loadConfigFile('/config.json', {
        lenient: true,
        fetcher: respond('{ nope'),
      });

      expect(result.ok).toBe(false);
    });
  });
});
