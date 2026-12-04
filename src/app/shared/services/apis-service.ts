import { computed, inject, Service, signal } from '@angular/core';
import {
  ApiEndpoint,
  ApiHeader,
  DEFAULT_API_KEY_HEADER,
} from '../models/api.schema';
import { AppService } from './app-service';

@Service()
export class ApisService {
  private readonly _appService = inject(AppService);

  private readonly _activeApiId = signal<string | null>(null);

  readonly apis = computed(() => this._appService.activeApp().apis);

  /**
   * Unlike `PagesService.activePage`, this does NOT fall back to the first
   * endpoint: having zero endpoints, or none selected, are both legitimate
   * states here.
   */
  readonly activeApi = computed<ApiEndpoint | null>(() => {
    const id = this._activeApiId();
    if (!id) return null;
    return this.apis().find(a => a.id === id) ?? null;
  });

  selectApi(id: string | null): void {
    this._activeApiId.set(id);
  }

  addApi(data?: Partial<Omit<ApiEndpoint, 'id'>>): string {
    const id = crypto.randomUUID();
    const api: ApiEndpoint = {
      name: 'New Endpoint',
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
      ...data,
      id,
    };

    this._appService.updateActiveApp(app => ({
      ...app,
      apis: [...app.apis, api],
    }));
    return id;
  }

  updateApi(id: string, data: Partial<Omit<ApiEndpoint, 'id'>>): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      apis: app.apis.map(a => (a.id === id ? { ...a, ...data } : a)),
    }));
  }

  deleteApi(id: string): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      apis: app.apis.filter(a => a.id !== id),
    }));
    if (this._activeApiId() === id) {
      this._activeApiId.set(null);
    }
  }

  addHeader(apiId: string): void {
    const header: ApiHeader = { id: crypto.randomUUID(), key: '', value: '' };
    this._mapHeaders(apiId, headers => [...headers, header]);
  }

  updateHeader(
    apiId: string,
    headerId: string,
    data: Partial<Omit<ApiHeader, 'id'>>,
  ): void {
    this._mapHeaders(apiId, headers =>
      headers.map(h => (h.id === headerId ? { ...h, ...data } : h)),
    );
  }

  removeHeader(apiId: string, headerId: string): void {
    this._mapHeaders(apiId, headers => headers.filter(h => h.id !== headerId));
  }

  addQueryParam(apiId: string): void {
    const param: ApiHeader = { id: crypto.randomUUID(), key: '', value: '' };
    this._mapParams(apiId, params => [...params, param]);
  }

  updateQueryParam(
    apiId: string,
    paramId: string,
    data: Partial<Omit<ApiHeader, 'id'>>,
  ): void {
    this._mapParams(apiId, params =>
      params.map(p => (p.id === paramId ? { ...p, ...data } : p)),
    );
  }

  removeQueryParam(apiId: string, paramId: string): void {
    this._mapParams(apiId, params => params.filter(p => p.id !== paramId));
  }

  private _mapParams(
    apiId: string,
    fn: (params: ApiHeader[]) => ApiHeader[],
  ): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      apis: app.apis.map(a =>
        a.id === apiId ? { ...a, queryParams: fn(a.queryParams) } : a,
      ),
    }));
  }

  /** Adds several endpoints at once as one undoable change; returns their ids. */
  addMany(endpoints: Omit<ApiEndpoint, 'id'>[]): string[] {
    const added = endpoints.map(e => ({ ...e, id: crypto.randomUUID() }));
    this._appService.updateActiveApp(app => ({
      ...app,
      apis: [...app.apis, ...added],
    }));
    return added.map(a => a.id);
  }

  private _mapHeaders(
    apiId: string,
    fn: (headers: ApiHeader[]) => ApiHeader[],
  ): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      apis: app.apis.map(a =>
        a.id === apiId ? { ...a, headers: fn(a.headers) } : a,
      ),
    }));
  }
}
