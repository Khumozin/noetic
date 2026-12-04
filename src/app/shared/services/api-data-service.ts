import { effect, inject, Service, signal, untracked } from '@angular/core';
import { ApiCallResult, mockApiResult } from '../utils/api-call';
import { ApiRuntimeService } from './api-runtime-service';
import { ApisService } from './apis-service';
import { AppService } from './app-service';
import { EnvironmentsService } from './environments-service';
import { FormStateService } from './form-state-service';

export type ApiDataStatus = 'loading' | 'ready' | 'error';

/** The latest response of one endpoint, as tables and page text read it. */
export interface ApiDataEntry {
  status: ApiDataStatus;
  /** The parsed response; kept while a refresh is loading so a list doesn't blank out. */
  data: unknown;
  error: string | null;
}

/**
 * Fetches endpoints for display and keeps their latest responses, so a table
 * and a page's text can share one request. Runtime only: nothing here is
 * saved, exported or undoable, and it is cleared when the app or the
 * environment changes (the data may no longer apply). Fetching for display is
 * quiet: no toasts, and it does not start `api-success`/`api-error` workflows.
 */
@Service()
export class ApiDataService {
  private readonly _apis = inject(ApisService);
  private readonly _runtime = inject(ApiRuntimeService);
  private readonly _environments = inject(EnvironmentsService);
  private readonly _forms = inject(FormStateService);
  private readonly _appService = inject(AppService);

  private readonly _entries = signal<Record<string, ApiDataEntry>>({});
  private readonly _inflight = new Map<string, Promise<void>>();
  private _generation = 0;
  private _key = this._currentKey();

  /** Goes up whenever everything is cleared, so views know to load again. */
  readonly epoch = signal(0);

  constructor() {
    effect(() => {
      const key = this._currentKey();
      untracked(() => {
        if (key === this._key) return;
        this._key = key;
        this.clear();
      });
    });
  }

  /** The latest response of an endpoint; undefined until it has been asked for. */
  entry(endpointId: string | null | undefined): ApiDataEntry | undefined {
    return endpointId ? this._entries()[endpointId] : undefined;
  }

  /**
   * Loads an endpoint unless it already has data. `force` fetches again
   * (Refresh). A fetch already running is shared, not repeated.
   */
  load(endpointId: string, force = false): Promise<void> {
    const existing = this._entries()[endpointId];
    if (!force && existing?.status === 'ready') return Promise.resolve();

    const running = this._inflight.get(endpointId);
    if (running) return running;

    const api = this._apis.apis().find(a => a.id === endpointId);
    if (!api) {
      this._set(endpointId, {
        status: 'error',
        data: null,
        error: 'This endpoint no longer exists.',
      });
      return Promise.resolve();
    }

    this._set(endpointId, {
      status: 'loading',
      data: existing?.data ?? null,
      error: null,
    });

    const generation = this._generation;
    const variables = {
      ...this._environments.variables(),
      ...this._forms.values(),
    };
    const result: Promise<ApiCallResult> = api.useMock
      ? Promise.resolve(mockApiResult(api))
      : this._runtime.call(api, variables);

    const promise = result
      .then(outcome => {
        if (generation !== this._generation) return; // cleared meanwhile
        this._set(
          endpointId,
          outcome.ok
            ? { status: 'ready', data: outcome.data, error: null }
            : {
                status: 'error',
                data: this._entries()[endpointId]?.data ?? null,
                error: outcome.error ?? 'The request failed.',
              },
        );
      })
      .finally(() => {
        if (generation === this._generation) this._inflight.delete(endpointId);
      });
    this._inflight.set(endpointId, promise);
    return promise;
  }

  /** Forgets every response and ignores any still on the way. */
  clear(): void {
    this._generation++;
    this.epoch.update(n => n + 1);
    this._inflight.clear();
    this._entries.set({});
  }

  private _currentKey(): string {
    return `${this._appService.activeApp().id}|${this._environments.activeEnvironment()?.id}`;
  }

  private _set(endpointId: string, entry: ApiDataEntry): void {
    this._entries.update(entries => ({ ...entries, [endpointId]: entry }));
  }
}
