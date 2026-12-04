import { effect, inject, Service, signal, untracked } from '@angular/core';
import { Variables } from '../utils/api-call';
import { AppService } from './app-service';

/**
 * What a page was opened with: a `navigate` step that passes the clicked row
 * leaves it here for the page it opens (`row.accountId`...). Runtime only; it
 * goes when another app is opened.
 */
@Service()
export class PageArgsService {
  private readonly _app = inject(AppService);
  private readonly _args = signal<Record<string, Variables>>({});
  private _appId = this._app.activeApp().id;

  constructor() {
    effect(() => {
      const id = this._app.activeApp().id;
      untracked(() => {
        if (id === this._appId) return;
        this._appId = id;
        this._args.set({});
      });
    });
  }

  /** The variables a page was opened with; empty when it was opened plainly. */
  variablesFor(pageId: string): Variables {
    return this._args()[pageId] ?? NONE;
  }

  /** Remembers what a page is being opened with, or forgets it (`null`). */
  set(pageId: string, variables: Variables | null): void {
    this._args.update(args => {
      const next = { ...args };
      if (variables && Object.keys(variables).length > 0)
        next[pageId] = variables;
      else delete next[pageId];
      return next;
    });
  }
}

const NONE: Variables = {};
