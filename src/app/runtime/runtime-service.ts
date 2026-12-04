import { computed, inject, Service, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AngularApp } from '../shared/models/app.schema';
import { ApiDataService } from '../shared/services/api-data-service';
import { AppService } from '../shared/services/app-service';
import { FormStateService } from '../shared/services/form-state-service';
import { PagesService } from '../shared/services/pages-service';
import { pathForPage } from './resolve-run-route';
import { applyRuntimeConfig, RuntimeConfig } from './runtime-config';

/**
 * Runs an app (instead of editing it): shows it read-only, applies the
 * deployment's config, and knows where in the URL space the app lives, so
 * workflows can navigate by page.
 */
@Service()
export class RuntimeService {
  private readonly _app = inject(AppService);
  private readonly _pages = inject(PagesService);
  private readonly _router = inject(Router);
  private readonly _data = inject(ApiDataService);
  private readonly _forms = inject(FormStateService);

  /** The URL the running app starts at: `/run/<slug>` in the builder, '' standalone; null when nothing runs. */
  readonly base = signal<string | null>(null);
  readonly active = computed(() => this.base() !== null);
  readonly signedIn = signal(false);

  /** Config entries that matched nothing in the app. */
  readonly warnings = signal<string[]>([]);

  start(app: AngularApp, config: RuntimeConfig, base: string): void {
    const applied = applyRuntimeConfig(app, config);
    for (const warning of applied.warnings)
      console.warn(`[runtime] ${warning}`);

    this._app.runWith(applied.app);
    this.warnings.set(applied.warnings);
    this.signedIn.set(config.signedIn);
    this.base.set(base.replace(/\/+$/, ''));
    // only a running app has buttons that work, and nothing from the builder carries over
    this._pages.activeTab.set('preview');
    this._data.clear();
    this._forms.clear();
  }

  stop(): void {
    this._app.runWith(null);
    this.base.set(null);
    this.signedIn.set(false);
    this._pages.activeTab.set('editor');
    this._data.clear();
    this._forms.clear();
  }

  /** The URL that opens a page, or null when no route reaches it. */
  urlForPage(pageId: string): string | null {
    const base = this.base();
    if (base === null) return null;
    const path = pathForPage(this._app.activeApp(), pageId);
    if (path === null) return null;
    return `${base}/${path}`.replace(/\/{2,}/g, '/') || '/';
  }

  /** Navigates to a page; false when the app is not running or nothing reaches the page. */
  goToPage(pageId: string): boolean {
    const url = this.urlForPage(pageId);
    if (url === null) return false;
    void this._router.navigateByUrl(url);
    return true;
  }
}
