import { inject, Service } from '@angular/core';
import { getByPath, Lookup, valueToString, Variables } from '../utils/api-call';
import { ApiDataService } from './api-data-service';
import { EnvironmentsService } from './environments-service';
import { FormStateService } from './form-state-service';
import { PagesService } from './pages-service';

export interface PageDataStatus {
  state: 'idle' | 'loading' | 'error' | 'ready';
  /** The first problem, when `state` is `error`. */
  error: string | null;
}

/**
 * What a previewed page's text can read: its data sources as
 * `${name.path}`, then form values, then environment values.
 */
@Service()
export class PageContextService {
  private readonly _pages = inject(PagesService);
  private readonly _data = inject(ApiDataService);
  private readonly _forms = inject(FormStateService);
  private readonly _environments = inject(EnvironmentsService);

  /** Fetches the page's data sources (again, with `force`). */
  async loadPage(
    pageId: string,
    force = false,
    variables?: Variables,
  ): Promise<void> {
    const page = this._pages.pages().find(p => p.id === pageId);
    if (!page) return;
    const ids = new Set(
      page.dataSources
        .map(s => s.endpointId)
        .filter((id): id is string => !!id),
    );
    await Promise.all(
      [...ids].map(id => this._data.load(id, force, variables)),
    );
  }

  /** Reads loading/error state across the page's data sources. */
  status(pageId: string | null, variables?: Variables): PageDataStatus {
    const page = this._pages.pages().find(p => p.id === pageId);
    const entries = (page?.dataSources ?? [])
      .map(s => this._data.entry(s.endpointId, variables))
      .filter(e => e !== undefined);
    if (entries.length === 0) return { state: 'idle', error: null };

    const failed = entries.find(e => e.status === 'error');
    if (failed) return { state: 'error', error: failed.error };
    if (entries.some(e => e.status === 'loading')) {
      return { state: 'loading', error: null };
    }
    return { state: 'ready', error: null };
  }

  /** Looks a `${name}` up for the given page; undefined when nothing has it. */
  lookup(pageId: string | null, variables?: Variables): Lookup {
    return name => {
      // what the surface was opened with (a dialog's row) comes first
      if (variables && Object.hasOwn(variables, name)) return variables[name];
      const dot = name.indexOf('.');
      if (dot > 0) {
        const page = this._pages.pages().find(p => p.id === pageId);
        const source = page?.dataSources.find(
          s => s.name === name.slice(0, dot) && s.endpointId,
        );
        const entry = this._data.entry(source?.endpointId, variables);
        if (entry && entry.data !== null && entry.data !== undefined) {
          return valueToString(getByPath(entry.data, name.slice(dot + 1)));
        }
        return undefined;
      }
      const forms = this._forms.values();
      if (Object.hasOwn(forms, name)) return forms[name];
      const env = this._environments.variables();
      return Object.hasOwn(env, name) ? env[name] : undefined;
    };
  }
}
