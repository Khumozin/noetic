import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ApiDataService } from './api-data-service';
import { API_FETCH } from './api-runtime-service';
import { ApisService } from './apis-service';
import { EnvironmentsService } from './environments-service';
import { FormStateService } from './form-state-service';
import { PageContextService } from './page-context-service';
import { PagesService } from './pages-service';

describe('PageContextService', () => {
  let context: PageContextService;
  let pages: PagesService;
  let apis: ApisService;
  let data: ApiDataService;
  let fetchStub: ReturnType<typeof vi.fn>;
  let pageId: string;
  let endpointId: string;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    fetchStub = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            owner: { name: 'Ada' },
            balance: 12.5,
            tags: ['a'],
          }),
          { status: 200, statusText: 'OK' },
        ),
    );
    TestBed.configureTestingModule({
      providers: [{ provide: API_FETCH, useValue: fetchStub }],
    });
    context = TestBed.inject(PageContextService);
    pages = TestBed.inject(PagesService);
    apis = TestBed.inject(ApisService);
    data = TestBed.inject(ApiDataService);

    pageId = pages.addPage({ name: 'P' });
    endpointId = apis.addApi({
      name: 'Acct',
      url: 'https://x.test/a',
      useMock: false,
    });
    const sourceId = pages.addDataSource(pageId);
    pages.updateDataSource(pageId, sourceId, { name: 'acct', endpointId });
  });

  afterEach(() => vi.unstubAllGlobals());

  describe('loadPage', () => {
    it('should fetch each data source', async () => {
      await context.loadPage(pageId);

      expect(fetchStub).toHaveBeenCalledOnce();
      expect(data.entry(endpointId)?.status).toBe('ready');
    });

    it('should fetch an endpoint used twice only once', async () => {
      const second = pages.addDataSource(pageId);
      pages.updateDataSource(pageId, second, { name: 'again', endpointId });

      await context.loadPage(pageId);

      expect(fetchStub).toHaveBeenCalledOnce();
    });

    it('should ignore a source with no endpoint', async () => {
      pages.addDataSource(pageId);

      await context.loadPage(pageId);

      expect(fetchStub).toHaveBeenCalledOnce();
    });

    it('should fetch again when forced', async () => {
      await context.loadPage(pageId);
      await context.loadPage(pageId, true);

      expect(fetchStub).toHaveBeenCalledTimes(2);
    });

    it('should do nothing for an unknown page', async () => {
      await context.loadPage('nope');

      expect(fetchStub).not.toHaveBeenCalled();
    });
  });

  describe('status', () => {
    it('should be idle before anything was loaded', () => {
      expect(context.status(pageId)).toEqual({ state: 'idle', error: null });
    });

    it('should be idle for a page with no data sources', () => {
      expect(context.status(pages.addPage({ name: 'Empty' })).state).toBe(
        'idle',
      );
    });

    it('should be idle for no page', () => {
      expect(context.status(null).state).toBe('idle');
    });

    it('should say loading while a request is out', () => {
      fetchStub.mockImplementation(() => new Promise(() => undefined));
      context.loadPage(pageId);

      expect(context.status(pageId).state).toBe('loading');
    });

    it('should say ready once loaded', async () => {
      await context.loadPage(pageId);

      expect(context.status(pageId)).toEqual({ state: 'ready', error: null });
    });

    it('should report the first error', async () => {
      fetchStub.mockImplementation(
        async () => new Response('', { status: 503 }),
      );
      await context.loadPage(pageId);

      const status = context.status(pageId);
      expect(status.state).toBe('error');
      expect(status.error).toContain('503');
    });
  });

  describe('lookup', () => {
    beforeEach(async () => {
      await context.loadPage(pageId);
    });

    it('should read a field of a data source', () => {
      expect(context.lookup(pageId)('acct.owner.name')).toBe('Ada');
    });

    it('should write numbers as text', () => {
      expect(context.lookup(pageId)('acct.balance')).toBe('12.5');
    });

    it('should write a list as JSON', () => {
      expect(context.lookup(pageId)('acct.tags')).toBe('["a"]');
    });

    it('should be empty for a path that is not in the response', () => {
      expect(context.lookup(pageId)('acct.nope')).toBe('');
    });

    it('should be undefined for an unknown data source', () => {
      expect(context.lookup(pageId)('other.x')).toBeUndefined();
    });

    it('should not read the data sources of another page', () => {
      const other = pages.addPage({ name: 'Other' });

      expect(context.lookup(other)('acct.owner.name')).toBeUndefined();
    });

    it('should not follow prototype keys', () => {
      expect(context.lookup(pageId)('acct.constructor')).toBe('');
      expect(context.lookup(pageId)('acct.__proto__')).toBe('');
    });

    it('should read a form value', () => {
      TestBed.inject(FormStateService).set('ownerName', 'Bob');

      expect(context.lookup(pageId)('ownerName')).toBe('Bob');
    });

    it('should read an environment value', () => {
      TestBed.inject(EnvironmentsService).addEnvironment('Dev', [
        { key: 'region', value: 'eu' },
      ]);

      expect(context.lookup(pageId)('region')).toBe('eu');
    });

    it('should prefer a form value to an environment value', () => {
      TestBed.inject(EnvironmentsService).addEnvironment('Dev', [
        { key: 'x', value: 'env' },
      ]);
      TestBed.inject(FormStateService).set('x', 'form');

      expect(context.lookup(pageId)('x')).toBe('form');
    });

    it('should be undefined for a name nobody has', () => {
      expect(context.lookup(pageId)('nothing')).toBeUndefined();
    });

    it('should not read inherited properties of the value maps', () => {
      expect(context.lookup(pageId)('toString')).toBeUndefined();
    });

    it('should be undefined for a source that has not loaded yet', () => {
      data.clear();

      expect(context.lookup(pageId)('acct.owner.name')).toBeUndefined();
    });
  });

  describe('with the variables a dialog was opened with', () => {
    it('should read them by name', () => {
      expect(
        context.lookup(pageId, { 'row.accountId': 'a1' })('row.accountId'),
      ).toBe('a1');
    });

    it('should prefer them to a form value', () => {
      TestBed.inject(FormStateService).set('x', 'form');

      expect(context.lookup(pageId, { x: 'dialog' })('x')).toBe('dialog');
    });

    it('should prefer them to a page data source of the same name', () => {
      expect(
        context.lookup(pageId, { 'acct.owner': 'row' })('acct.owner'),
      ).toBe('row');
    });

    it('should read a data source loaded for them', async () => {
      const apis = TestBed.inject(ApisService);
      const endpoint = apis.addApi({
        name: 'H',
        url: 'https://x.test/${row.id}',
        useMock: false,
      });
      const source = pages.addDataSource(pageId);
      pages.updateDataSource(pageId, source, {
        name: 'hist',
        endpointId: endpoint,
      });

      await context.loadPage(pageId, false, { 'row.id': 'a1' });

      expect(
        context.lookup(pageId, { 'row.id': 'a1' })('hist.owner.name'),
      ).toBe('Ada');
      expect(context.lookup(pageId)('hist.owner.name')).toBeUndefined();
    });

    it('should report the status of data loaded for them', async () => {
      const apis = TestBed.inject(ApisService);
      const endpoint = apis.addApi({
        name: 'H',
        url: 'https://x.test/${row.id}',
        useMock: false,
      });
      const source = pages.addDataSource(pageId);
      pages.updateDataSource(pageId, source, {
        name: 'hist',
        endpointId: endpoint,
      });
      const vars = { 'row.id': 'a1' };

      await context.loadPage(pageId, false, vars);

      expect(context.status(pageId, vars).state).toBe('ready');
    });
  });
});
