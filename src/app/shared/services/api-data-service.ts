import { effect, inject, Service, signal, untracked } from '@angular/core';
import { ApiCallResult, mockApiResult, Variables } from '../utils/api-call';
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

/** What a stored response was asked for: its endpoint and the extra variables (a dialog's row). */
interface Asked {
  endpointId: string;
  variables: Variables;
}

/** An endpoint asked for with different extra variables is a different response. */
function keyOf(endpointId: string, variables?: Variables): string {
  if (!variables || Object.keys(variables).length === 0) return endpointId;
  const sorted = Object.keys(variables)
    .sort()
    .map(k => [k, variables[k]]);
  return `${endpointId}#${JSON.stringify(sorted)}`;
}

/**
 * Fetches endpoints for display and keeps their latest responses, so a table
 * and a page's text can share one request. Runtime only: nothing here is
 * saved, exported or undoable, and it is cleared when the app or the
 * environment changes (the data may no longer apply). Fetching for display is
 * quiet: no toasts, and it does not start `api-success`/`api-error` workflows.
 *
 * Extra `variables` (the row a dialog was opened for) are part of what a
 * response is for, so the same endpoint asked for two rows is kept twice.
 */
@Service()
export class ApiDataService {
  private readonly _apis = inject(ApisService);
  private readonly _runtime = inject(ApiRuntimeService);
  private readonly _environments = inject(EnvironmentsService);
  private readonly _forms = inject(FormStateService);
  private readonly _appService = inject(AppService);

  private readonly _entries = signal<Record<string, ApiDataEntry>>({});
  private readonly _asked = new Map<string, Asked>();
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
  entry(
    endpointId: string | null | undefined,
    variables?: Variables,
  ): ApiDataEntry | undefined {
    return endpointId
      ? this._entries()[keyOf(endpointId, variables)]
      : undefined;
  }

  /**
   * Loads an endpoint unless it already has data. `force` fetches again
   * (Refresh). A fetch already running is shared, not repeated.
   */
  load(
    endpointId: string,
    force = false,
    variables?: Variables,
  ): Promise<void> {
    const key = keyOf(endpointId, variables);
    const existing = this._entries()[key];
    if (!force && existing?.status === 'ready') return Promise.resolve();

    const running = this._inflight.get(key);
    if (running) return running;

    const extra = variables ?? {};
    this._asked.set(key, { endpointId, variables: extra });
    const api = this._apis.apis().find(a => a.id === endpointId);
    if (!api) {
      this._set(key, {
        status: 'error',
        data: null,
        error: 'This endpoint no longer exists.',
      });
      return Promise.resolve();
    }

    this._set(key, {
      status: 'loading',
      data: existing?.data ?? null,
      error: null,
    });

    const generation = this._generation;
    const all: Variables = {
      ...this._environments.variables(),
      ...this._forms.values(),
      ...extra,
    };
    const result: Promise<ApiCallResult> = api.useMock
      ? Promise.resolve(mockApiResult(api))
      : this._runtime.call(api, all);

    const promise = result
      .then(outcome => {
        if (generation !== this._generation) return; // cleared meanwhile
        this._set(
          key,
          outcome.ok
            ? {
                status: 'ready',
                data: outcome.data,
                error: null,
              }
            : {
                status: 'error',
                data: this._entries()[key]?.data ?? null,
                error:
                  outcome.message ?? outcome.error ?? 'The request failed.',
              },
        );
      })
      .finally(() => {
        if (generation === this._generation) this._inflight.delete(key);
      });
    this._inflight.set(key, promise);
    return promise;
  }

  /** Fetches an endpoint again for every set of variables it was asked for. */
  reload(endpointId: string): Promise<void> {
    const asked = [...this._asked.values()].filter(
      a => a.endpointId === endpointId,
    );
    const variants = asked.length ? asked.map(a => a.variables) : [{}];
    return Promise.all(variants.map(v => this.load(endpointId, true, v))).then(
      () => undefined,
    );
  }

  /** Forgets every response and ignores any still on the way. */
  clear(): void {
    this._generation++;
    this.epoch.update(n => n + 1);
    this._inflight.clear();
    this._asked.clear();
    this._entries.set({});
  }

  private _currentKey(): string {
    return `${this._appService.activeApp().id}|${this._environments.activeEnvironment()?.id}`;
  }

  private _set(key: string, entry: ApiDataEntry): void {
    this._entries.update(entries => ({ ...entries, [key]: entry }));
  }
}
