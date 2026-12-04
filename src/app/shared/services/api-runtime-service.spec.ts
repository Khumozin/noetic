import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ApiEndpoint } from '../models/api.schema';
import {
  API_FETCH,
  API_TIMEOUT_MS,
  ApiRuntimeService,
} from './api-runtime-service';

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

function respond(body: string, init: ResponseInit = {}): Response {
  // a 204 (and 205/304) response may not have a body, not even an empty one
  return new Response(body === '' ? null : body, {
    status: 200,
    statusText: 'OK',
    ...init,
  });
}

describe('ApiRuntimeService', () => {
  let fetchStub: ReturnType<typeof vi.fn>;
  let service: ApiRuntimeService;

  function setup(impl: (url: string, init: RequestInit) => Promise<Response>) {
    fetchStub = vi.fn(impl);
    TestBed.configureTestingModule({
      providers: [{ provide: API_FETCH, useValue: fetchStub }],
    });
    service = TestBed.inject(ApiRuntimeService);
  }

  afterEach(() => vi.useRealTimers());

  describe('a successful call', () => {
    it('should send the built request', async () => {
      setup(async () => respond('{}'));

      await service.call(
        endpoint({
          method: 'POST',
          requestBodyTemplate: '{"a":"${v}"}',
          authScheme: 'bearer',
          authValue: 'tok',
        }),
        { v: 'x' },
      );

      const [url, init] = fetchStub.mock.calls[0];
      expect(url).toBe('https://api.example.com/users');
      expect(init.method).toBe('POST');
      expect(init.body).toBe('{"a":"x"}');
      expect(init.headers).toMatchObject({ Authorization: 'Bearer tok' });
      expect(init.credentials).toBe('omit');
      expect(init.signal).toBeInstanceOf(AbortSignal);
    });

    it('should report the status and parsed JSON body', async () => {
      setup(async () =>
        respond('{"name":"Ada"}', { status: 201, statusText: 'Created' }),
      );

      expect(await service.call(endpoint())).toEqual({
        ok: true,
        status: 201,
        statusText: 'Created',
        data: { name: 'Ada' },
        error: null,
        message: null,
        mock: false,
      });
    });

    it('should return a non-JSON body as text', async () => {
      setup(async () => respond('plain text'));

      expect((await service.call(endpoint())).data).toBe('plain text');
    });

    it('should return null data for an empty body', async () => {
      setup(async () => respond('', { status: 204, statusText: 'No Content' }));

      const result = await service.call(endpoint());

      expect(result.ok).toBe(true);
      expect(result.data).toBeNull();
    });

    it('should not mark a real call as a mock', async () => {
      setup(async () => respond('{}'));

      expect((await service.call(endpoint())).mock).toBe(false);
    });
  });

  describe('a response that is not ok', () => {
    it('should report the status as the error, not throw', async () => {
      setup(async () =>
        respond('{"detail":"nope"}', { status: 404, statusText: 'Not Found' }),
      );

      expect(await service.call(endpoint())).toMatchObject({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        error: '404 Not Found',
        data: { detail: 'nope' },
      });
    });

    it('should carry the server’s own message', async () => {
      setup(async () =>
        respond('{"message":"Insufficient funds"}', {
          status: 400,
          statusText: 'Bad Request',
        }),
      );

      expect(await service.call(endpoint())).toMatchObject({
        error: '400 Bad Request',
        message: 'Insufficient funds',
      });
    });

    it('should carry a list of validation messages', async () => {
      setup(async () =>
        respond('{"message":["amount must be a number","id is required"]}', {
          status: 400,
          statusText: 'Bad Request',
        }),
      );

      expect((await service.call(endpoint())).message).toBe(
        'amount must be a number; id is required',
      );
    });

    it('should have no message when the body says nothing useful', async () => {
      setup(async () =>
        respond('<html>Bad gateway</html>', {
          status: 502,
          statusText: 'Bad Gateway',
        }),
      );

      expect((await service.call(endpoint())).message).toBeNull();
    });

    it('should have no message on success', async () => {
      setup(async () =>
        respond('{"message":"all good"}', { status: 200, statusText: 'OK' }),
      );

      expect((await service.call(endpoint())).message).toBeNull();
    });

    it('should cope with a missing status text', async () => {
      setup(async () => respond('', { status: 500, statusText: '' }));

      expect((await service.call(endpoint())).error).toBe('500');
    });
  });

  describe('a request that cannot be sent', () => {
    it.each([
      [{ url: 'not a url' }, 'complete address'],
      [{ url: 'ftp://a.example' }, 'Only http'],
      [{ authScheme: 'bearer' as const, authValue: '' }, 'needs a token'],
      [
        { method: 'POST' as const, requestBodyTemplate: '{bad' },
        'not valid JSON',
      ],
    ])(
      'should fail without sending anything (%o)',
      async (overrides, message) => {
        setup(async () => respond('{}'));

        const result = await service.call(endpoint(overrides));

        expect(result.ok).toBe(false);
        expect(result.status).toBe(0);
        expect(result.error).toContain(message);
        expect(fetchStub).not.toHaveBeenCalled();
      },
    );
  });

  describe('failures on the way', () => {
    it('should explain a network or CORS failure', async () => {
      setup(async () => {
        throw new TypeError('Failed to fetch');
      });

      const result = await service.call(endpoint());

      expect(result).toMatchObject({ ok: false, status: 0 });
      expect(result.error).toContain('could not be reached');
      expect(result.error).toContain('blocked');
    });

    it('should not leak the underlying error message', async () => {
      setup(async () => {
        throw new TypeError('secret-internal-detail');
      });

      expect((await service.call(endpoint())).error).not.toContain(
        'secret-internal-detail',
      );
    });

    it('should report an unexpected error generically', async () => {
      setup(async () => {
        throw new Error('weird');
      });

      expect((await service.call(endpoint())).error).toBe(
        'The request failed.',
      );
    });

    it('should never throw', async () => {
      setup(async () => {
        throw 'a string';
      });

      await expect(service.call(endpoint())).resolves.toMatchObject({
        ok: false,
      });
    });
  });

  describe('timeouts', () => {
    it('should give up after the timeout and say so', async () => {
      vi.useFakeTimers();
      setup(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            );
          }),
      );

      const pending = service.call(endpoint());
      await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS);
      const result = await pending;

      expect(result.ok).toBe(false);
      expect(result.error).toBe('The request timed out after 15 seconds.');
    });

    it('should honour a shorter timeout', async () => {
      vi.useFakeTimers();
      setup(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(new Error('x')),
            );
          }),
      );

      const pending = service.call(endpoint(), {}, 2000);
      await vi.advanceTimersByTimeAsync(2000);

      expect((await pending).error).toBe(
        'The request timed out after 2 seconds.',
      );
    });

    it('should not time out a call that finishes in time', async () => {
      vi.useFakeTimers();
      setup(async () => respond('{}'));

      const pending = service.call(endpoint());
      await vi.advanceTimersByTimeAsync(10);

      expect((await pending).ok).toBe(true);
      expect(vi.getTimerCount()).toBe(0); // the timer was cleared
    });

    it('should clear the timer after a failure too', async () => {
      vi.useFakeTimers();
      setup(async () => {
        throw new TypeError('x');
      });

      await service.call(endpoint());

      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('the default fetch', () => {
    it('should use the global fetch when none is provided', async () => {
      const original = globalThis.fetch;
      const global = vi.fn(async () => respond('{"via":"global"}'));
      globalThis.fetch = global as unknown as typeof fetch;
      try {
        TestBed.configureTestingModule({});
        const result = await TestBed.inject(ApiRuntimeService).call(endpoint());

        expect(global).toHaveBeenCalledOnce();
        expect(result.data).toEqual({ via: 'global' });
      } finally {
        globalThis.fetch = original;
      }
    });
  });
});
