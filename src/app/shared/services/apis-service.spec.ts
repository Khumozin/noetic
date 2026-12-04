import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ApisService } from './apis-service';
import { AppService } from './app-service';

describe('ApisService', () => {
  let service: ApisService;
  let apps: AppService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    TestBed.configureTestingModule({});
    apps = TestBed.inject(AppService);
    service = TestBed.inject(ApisService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('apis', () => {
    it('should start empty', () => {
      expect(service.apis()).toEqual([]);
    });

    it('should reflect the active app apis', () => {
      const id = service.addApi({ name: 'A' });
      expect(service.apis().map(a => a.id)).toEqual([id]);

      apps.createApp('Two');
      expect(service.apis()).toEqual([]); // Two's own, unrelated app

      apps.selectApp(apps.apps()[0].id);
      expect(service.apis().map(a => a.id)).toEqual([id]);
    });
  });

  describe('selectApi / activeApi', () => {
    it('should default to null when nothing is selected', () => {
      service.addApi();

      expect(service.activeApi()).toBeNull();
    });

    it('should select the matching endpoint', () => {
      const id = service.addApi({ name: 'A' });

      service.selectApi(id);

      expect(service.activeApi()?.id).toBe(id);
    });

    it('should not fall back to the first endpoint when the selected one is gone', () => {
      const id = service.addApi({ name: 'A' });
      service.selectApi(id);

      service.deleteApi(id);

      expect(service.activeApi()).toBeNull();
      expect(service.apis()).toEqual([]);
    });
  });

  describe('addApi', () => {
    it('should apply sensible defaults', () => {
      const id = service.addApi();

      expect(service.apis()[0]).toEqual({
        id,
        name: 'New Endpoint',
        method: 'GET',
        url: '',
        description: '',
        headers: [],
        mockResponseJson: '',
        useMock: true,
        authScheme: 'none',
        authValue: '',
        apiKeyHeader: 'X-API-Key',
        requestBodyTemplate: '',
        queryParams: [],
      });
    });

    it('should accept overrides', () => {
      service.addApi({ name: 'List users', method: 'POST' });

      expect(service.apis()[0]).toEqual(
        expect.objectContaining({ name: 'List users', method: 'POST' }),
      );
    });
  });

  describe('updateApi', () => {
    it('should merge the given fields', () => {
      const id = service.addApi({ name: 'A' });

      service.updateApi(id, { name: 'B' });

      expect(service.apis()[0]).toEqual(expect.objectContaining({ name: 'B' }));
    });
  });

  describe('deleteApi', () => {
    it('should remove the endpoint, even if it is the only one', () => {
      const id = service.addApi();

      service.deleteApi(id);

      expect(service.apis()).toEqual([]);
    });

    it('should leave other endpoints untouched', () => {
      const first = service.addApi({ name: 'A' });
      service.addApi({ name: 'B' });

      service.deleteApi(first);

      expect(service.apis()).toHaveLength(1);
      expect(service.apis()[0].name).toBe('B');
    });
  });

  describe('header mutators', () => {
    it('should append an empty header', () => {
      const id = service.addApi();

      service.addHeader(id);

      expect(service.apis()[0].headers).toEqual([
        { id: expect.any(String), key: '', value: '' },
      ]);
    });

    it('should patch only the targeted header', () => {
      const id = service.addApi();
      service.addHeader(id);
      service.addHeader(id);
      const [first, second] = service.apis()[0].headers;

      service.updateHeader(id, second.id, { key: 'Authorization', value: 'x' });

      expect(service.apis()[0].headers[0]).toEqual(
        expect.objectContaining({ id: first.id, key: '' }),
      );
      expect(service.apis()[0].headers[1]).toEqual(
        expect.objectContaining({
          id: second.id,
          key: 'Authorization',
          value: 'x',
        }),
      );
    });

    it('should remove only the targeted header', () => {
      const id = service.addApi();
      service.addHeader(id);
      service.addHeader(id);
      const [first, second] = service.apis()[0].headers;

      service.removeHeader(id, first.id);

      expect(service.apis()[0].headers).toEqual([second]);
    });
  });

  describe('query parameters', () => {
    let id: string;
    beforeEach(() => {
      id = service.addApi({ name: 'A' });
    });
    const params = () => service.apis()[0].queryParams;

    it('should start with none', () => {
      expect(params()).toEqual([]);
    });

    it('should add an empty one', () => {
      service.addQueryParam(id);

      expect(params()).toEqual([
        { id: expect.any(String), key: '', value: '' },
      ]);
    });

    it('should edit one without touching the others', () => {
      service.addQueryParam(id);
      service.addQueryParam(id);
      const [first, second] = params();

      service.updateQueryParam(id, second.id, { key: 'status', value: 'DONE' });

      expect(params()[0]).toEqual(first);
      expect(params()[1]).toMatchObject({ key: 'status', value: 'DONE' });
    });

    it('should remove one', () => {
      service.addQueryParam(id);
      service.removeQueryParam(id, params()[0].id);

      expect(params()).toEqual([]);
    });

    it('should only change the endpoint it was given', () => {
      const other = service.addApi({ name: 'B' });

      service.addQueryParam(id);

      expect(service.apis().find(a => a.id === other)?.queryParams).toEqual([]);
    });
  });

  describe('addMany', () => {
    const endpoint = (name: string) => ({
      name,
      method: 'GET' as const,
      url: '',
      description: '',
      headers: [],
      mockResponseJson: '',
      useMock: true,
      authScheme: 'none' as const,
      authValue: '',
      apiKeyHeader: 'X-API-Key',
      requestBodyTemplate: '',
      queryParams: [],
    });

    it('should add every endpoint and return their ids in order', () => {
      const ids = service.addMany([endpoint('A'), endpoint('B')]);

      expect(service.apis().map(a => a.id)).toEqual(ids);
      expect(service.apis().map(a => a.name)).toEqual(['A', 'B']);
    });

    it('should give each a different id', () => {
      const [a, b] = service.addMany([endpoint('A'), endpoint('B')]);

      expect(a).not.toBe(b);
    });

    it('should keep the endpoints already there', () => {
      service.addApi({ name: 'Existing' });

      service.addMany([endpoint('New')]);

      expect(service.apis().map(a => a.name)).toEqual(['Existing', 'New']);
    });

    it('should be one undo step', () => {
      service.addMany([endpoint('A'), endpoint('B')]);

      TestBed.inject(AppService).undo();

      expect(service.apis()).toEqual([]);
    });

    it('should do nothing for an empty list', () => {
      expect(service.addMany([])).toEqual([]);
    });
  });
});
