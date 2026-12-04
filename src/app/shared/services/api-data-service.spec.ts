import { TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ApiDataService } from './api-data-service';
import { API_FETCH } from './api-runtime-service';
import { ApisService } from './apis-service';
import { AppService } from './app-service';
import { EnvironmentsService } from './environments-service';
import { FormStateService } from './form-state-service';

describe('ApiDataService', () => {
  let data: ApiDataService;
  let apis: ApisService;
  let fetchStub: ReturnType<typeof vi.fn>;

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      statusText: status === 200 ? 'OK' : 'Error',
    });

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    fetchStub = vi.fn(async () => json({ items: [{ id: 1 }] }));
    TestBed.configureTestingModule({
      providers: [{ provide: API_FETCH, useValue: fetchStub }],
    });
    data = TestBed.inject(ApiDataService);
    apis = TestBed.inject(ApisService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const real = (over = {}) =>
    apis.addApi({
      name: 'Items',
      url: 'https://api.test/items',
      useMock: false,
      ...over,
    });

  it('should know nothing before an endpoint is asked for', () => {
    expect(data.entry('e')).toBeUndefined();
    expect(data.entry(null)).toBeUndefined();
  });

  describe('load', () => {
    it('should fetch a real endpoint and keep the response', async () => {
      const id = real();

      await data.load(id);

      expect(fetchStub).toHaveBeenCalledOnce();
      expect(data.entry(id)).toEqual({
        status: 'ready',
        data: { items: [{ id: 1 }] },
        error: null,
      });
    });

    it('should show loading while the request is out', async () => {
      const id = real();
      let release!: (r: Response) => void;
      fetchStub.mockImplementation(
        () => new Promise<Response>(r => (release = r)),
      );

      const loading = data.load(id);
      expect(data.entry(id)?.status).toBe('loading');
      release(json({}));
      await loading;

      expect(data.entry(id)?.status).toBe('ready');
    });

    it('should not fetch again once it has data', async () => {
      const id = real();
      await data.load(id);

      await data.load(id);

      expect(fetchStub).toHaveBeenCalledOnce();
    });

    it('should fetch again when forced', async () => {
      const id = real();
      await data.load(id);

      await data.load(id, true);

      expect(fetchStub).toHaveBeenCalledTimes(2);
    });

    it('should share one request between callers at the same moment', async () => {
      const id = real();

      await Promise.all([data.load(id), data.load(id), data.load(id)]);

      expect(fetchStub).toHaveBeenCalledOnce();
    });

    it('should use the mock response for a mocked endpoint, without any request', async () => {
      const id = apis.addApi({
        name: 'M',
        url: 'https://x.test/',
        useMock: true,
        mockResponseJson: '{"a":1}',
      });

      await data.load(id);

      expect(fetchStub).not.toHaveBeenCalled();
      expect(data.entry(id)).toMatchObject({ status: 'ready', data: { a: 1 } });
    });

    it('should record a failed request as an error', async () => {
      const id = real();
      fetchStub.mockImplementation(async () => json({}, 500));

      await data.load(id);

      expect(data.entry(id)).toMatchObject({ status: 'error' });
      expect(data.entry(id)?.error).toContain('500');
    });

    it('should keep the previous data while an error or refresh is showing', async () => {
      const id = real();
      await data.load(id);
      fetchStub.mockImplementation(async () => json({}, 500));

      await data.load(id, true);

      expect(data.entry(id)?.data).toEqual({ items: [{ id: 1 }] });
    });

    it('should recover on a later successful load', async () => {
      const id = real();
      fetchStub.mockImplementationOnce(async () => json({}, 500));
      await data.load(id);

      await data.load(id);

      expect(data.entry(id)?.status).toBe('ready');
    });

    it('should report an endpoint that no longer exists', async () => {
      await data.load('gone');

      expect(data.entry('gone')).toMatchObject({
        status: 'error',
        error: 'This endpoint no longer exists.',
      });
    });

    it('should be quiet: no toasts', async () => {
      const info = vi.spyOn(toast, 'info');
      const error = vi.spyOn(toast, 'error');
      const id = real();
      fetchStub.mockImplementation(async () => json({}, 500));

      await data.load(id);

      expect(info).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
    });

    it('should send environment and form values into the request', async () => {
      TestBed.inject(EnvironmentsService).addEnvironment('Dev', [
        { key: 'base', value: 'http://dev.test' },
      ]);
      TestBed.inject(FormStateService).set('accountId', 'a1');
      const id = real({ url: '${base}/accounts/${accountId}' });

      await data.load(id);

      expect(fetchStub.mock.calls[0][0]).toBe('http://dev.test/accounts/a1');
    });
  });

  describe('clear', () => {
    it('should forget every response', async () => {
      const id = real();
      await data.load(id);

      data.clear();

      expect(data.entry(id)).toBeUndefined();
    });

    it('should tell views to load again', () => {
      const before = data.epoch();

      data.clear();

      expect(data.epoch()).toBe(before + 1);
    });

    it('should ignore a response that arrives after it', async () => {
      const id = real();
      let release!: (r: Response) => void;
      fetchStub.mockImplementation(
        () => new Promise<Response>(r => (release = r)),
      );
      const loading = data.load(id);

      data.clear();
      release(json({ late: true }));
      await loading;

      expect(data.entry(id)).toBeUndefined();
    });

    it('should let a fresh load run after a clear', async () => {
      const id = real();
      await data.load(id);
      data.clear();

      await data.load(id);

      expect(fetchStub).toHaveBeenCalledTimes(2);
    });

    it('should happen when another app is opened', async () => {
      const id = real();
      await data.load(id);
      TestBed.tick();

      TestBed.inject(AppService).createApp('Other');
      TestBed.tick();

      expect(data.entry(id)).toBeUndefined();
    });

    it('should happen when the environment changes', async () => {
      const env = TestBed.inject(EnvironmentsService);
      env.addEnvironment('Dev');
      const id = real();
      await data.load(id);
      TestBed.tick();

      env.addEnvironment('Staging');
      TestBed.tick();

      expect(data.entry(id)).toBeUndefined();
    });

    it('should not happen for an unrelated edit', async () => {
      const id = real();
      await data.load(id);
      TestBed.tick();

      apis.updateApi(id, { description: 'x' });
      TestBed.tick();

      expect(data.entry(id)?.status).toBe('ready');
    });
  });

  describe('with extra variables (what a dialog was opened for)', () => {
    const rowEndpoint = () =>
      apis.addApi({
        name: 'History',
        url: 'https://api.test/accounts/${row.id}/history',
        useMock: false,
      });

    it('should send them to the endpoint', async () => {
      const id = rowEndpoint();

      await data.load(id, false, { 'row.id': 'a1' });

      expect(fetchStub.mock.calls[0][0]).toBe(
        'https://api.test/accounts/a1/history',
      );
    });

    it('should keep one response per set of variables', async () => {
      const id = rowEndpoint();
      fetchStub.mockImplementationOnce(async () => json({ for: 'a1' }));
      fetchStub.mockImplementationOnce(async () => json({ for: 'a2' }));

      await data.load(id, false, { 'row.id': 'a1' });
      await data.load(id, false, { 'row.id': 'a2' });

      expect(data.entry(id, { 'row.id': 'a1' })?.data).toEqual({ for: 'a1' });
      expect(data.entry(id, { 'row.id': 'a2' })?.data).toEqual({ for: 'a2' });
      expect(data.entry(id)).toBeUndefined();
    });

    it('should not load again for the same variables', async () => {
      const id = rowEndpoint();

      await data.load(id, false, { 'row.id': 'a1' });
      await data.load(id, false, { 'row.id': 'a1' });

      expect(fetchStub).toHaveBeenCalledOnce();
    });

    it('should treat the order of the variables as irrelevant', async () => {
      const id = rowEndpoint();

      await data.load(id, false, { a: '1', b: '2' });
      await data.load(id, false, { b: '2', a: '1' });

      expect(fetchStub).toHaveBeenCalledOnce();
    });

    it('should let them win over a form value of the same name', async () => {
      TestBed.inject(FormStateService).set('row.id', 'from-form');
      const id = rowEndpoint();

      await data.load(id, false, { 'row.id': 'from-dialog' });

      expect(fetchStub.mock.calls[0][0]).toContain('from-dialog');
    });
  });

  describe('reload', () => {
    it('should fetch every variant of an endpoint again', async () => {
      const id = apis.addApi({
        name: 'H',
        url: 'https://api.test/${row.id}',
        useMock: false,
      });
      await data.load(id, false, { 'row.id': 'a1' });
      await data.load(id, false, { 'row.id': 'a2' });
      fetchStub.mockClear();

      await data.reload(id);

      expect(fetchStub).toHaveBeenCalledTimes(2);
    });

    it('should fetch an endpoint that was never loaded', async () => {
      const id = real();

      await data.reload(id);

      expect(fetchStub).toHaveBeenCalledOnce();
    });
  });

  describe('error messages', () => {
    it('should use what the server said', async () => {
      const id = real();
      fetchStub.mockImplementation(async () =>
        json({ message: 'Account locked' }, 423),
      );

      await data.load(id);

      expect(data.entry(id)?.error).toBe('Account locked');
    });
  });
});
