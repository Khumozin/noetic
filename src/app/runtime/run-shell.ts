import { Component, computed, effect, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmSidebarImports } from '@neotic/helm/sidebar';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideBlocks,
  lucideChevronRight,
  lucideLock,
  lucideSearchX,
} from '@ng-icons/lucide';
import { filter, map, startWith } from 'rxjs';
import { ThemeToggle } from '../core/components/theme-toggle/theme-toggle';
import { AppService } from '../shared/services/app-service';
import {
  buildRunNav,
  normalizePath,
  resolveRunPath,
} from './resolve-run-route';
import { RunNav } from './run-nav';
import { RunPage } from './run-page';
import { RuntimeService } from './runtime-service';

/**
 * The frame around a running app: sidebar from its routes, breadcrumb, theme
 * toggle, and the page the URL points at. Works the same under `/run/<slug>`
 * in the builder and at the root of a standalone deployment.
 */
@Component({
  imports: [
    HlmButtonImports,
    HlmSidebarImports,
    NgIcon,
    RouterLink,
    RunNav,
    RunPage,
    ThemeToggle,
  ],
  providers: [
    provideIcons({
      lucideBlocks,
      lucideChevronRight,
      lucideLock,
      lucideSearchX,
    }),
  ],
  selector: 'app-run-shell',
  styles: ``,
  template: `
    <div hlmSidebarWrapper class="h-svh overflow-hidden" data-cy="run-shell">
      <hlm-sidebar [collapsible]="'icon'" data-cy="run-sidebar">
        <div hlmSidebarHeader>
          <a
            [routerLink]="homeUrl()"
            class="flex items-center gap-2 p-2"
            data-cy="run-app-name">
            <span
              class="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
              <ng-icon name="lucideBlocks" aria-hidden="true" />
            </span>
            <span class="grid text-left leading-tight">
              <span class="truncate text-sm font-semibold">
                {{ app().metadata.name }}
              </span>
              <span class="text-muted-foreground truncate text-xs">
                v{{ app().metadata.version }}
              </span>
            </span>
          </a>
        </div>
        <div hlmSidebarContent>
          <app-run-nav
            [items]="nav()"
            [base]="base()"
            [currentPath]="currentPath()" />
        </div>
      </hlm-sidebar>

      <main hlmSidebarInset class="flex flex-1 flex-col">
        <header
          class="bg-background border-border flex h-16 shrink-0 items-center justify-between gap-2 border-b px-4">
          <div class="flex min-w-0 items-center gap-2">
            <button hlmSidebarTrigger class="-ml-1">
              <span class="sr-only"></span>
            </button>
            <h1 class="sr-only" data-cy="run-page-title">{{ pageTitle() }}</h1>
            <nav aria-label="Breadcrumb" class="min-w-0">
              <ol
                class="text-muted-foreground flex items-center gap-1.5 text-sm"
                data-cy="run-breadcrumb">
                <li class="truncate">{{ app().metadata.name }}</li>
                @for (step of trail(); track step.path; let last = $last) {
                  <li aria-hidden="true">
                    <ng-icon name="lucideChevronRight" />
                  </li>
                  <li
                    class="truncate"
                    [class.text-foreground]="last"
                    [attr.aria-current]="last ? 'page' : null">
                    {{ step.name }}
                  </li>
                }
              </ol>
            </nav>
          </div>
          <app-theme-toggle />
        </header>

        <div class="flex-1 overflow-y-auto">
          @switch (resolution().kind) {
            @case ('page') {
              @if (pageId(); as id) {
                <!-- the page renderers (every field type, the table) load on
                     demand, keeping the first download small -->
                @defer {
                  <app-run-page [pageId]="id" />
                } @placeholder {
                  <p class="text-muted-foreground p-6 text-sm" role="status">
                    Loading…
                  </p>
                }
              }
            }
            @case ('forbidden') {
              <div
                class="flex h-full flex-col items-center justify-center gap-2 p-6 text-center"
                role="alert"
                data-cy="run-forbidden">
                <ng-icon
                  name="lucideLock"
                  class="text-3xl"
                  aria-hidden="true" />
                <h2 class="text-lg font-semibold">You can't open this page</h2>
                <p class="text-muted-foreground text-sm">
                  It needs you to be signed in.
                </p>
              </div>
            }
            @case ('not-found') {
              <div
                class="flex h-full flex-col items-center justify-center gap-3 p-6 text-center"
                data-cy="run-not-found">
                <ng-icon
                  name="lucideSearchX"
                  class="text-3xl"
                  aria-hidden="true" />
                <h2 class="text-lg font-semibold">Page not found</h2>
                <p class="text-muted-foreground text-sm">
                  Nothing lives at this address.
                </p>
                <a hlmBtn variant="outline" [routerLink]="homeUrl()">
                  Go to the home page
                </a>
              </div>
            }
          }
        </div>
      </main>
    </div>
  `,
})
export class RunShell {
  private readonly _appService = inject(AppService);
  private readonly _runtime = inject(RuntimeService);
  private readonly _router = inject(Router);
  private readonly _title = inject(Title);

  /** The URL the app starts at. */
  base = input('');

  protected readonly app = this._appService.activeApp;
  protected readonly nav = computed(() => buildRunNav(this.app()));

  private readonly _url = toSignal(
    this._router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      map(() => this._router.url),
      startWith(this._router.url),
    ),
    { initialValue: this._router.url },
  );

  /** The path below the base: what the routes are matched against. */
  protected readonly path = computed(() => {
    const url = this._url().split(/[?#]/)[0];
    const base = this.base();
    return normalizePath(
      base && url.startsWith(base) ? url.slice(base.length) : url,
    );
  });

  protected readonly resolution = computed(() =>
    resolveRunPath(this.app(), this.path(), this._runtime.signedIn()),
  );

  protected readonly pageId = computed(() => {
    const r = this.resolution();
    return r.kind === 'page' ? r.pageId : null;
  });

  protected readonly currentPath = computed(() => {
    const r = this.resolution();
    return r.kind === 'page' ? r.path : null;
  });

  protected readonly trail = computed(() => {
    const r = this.resolution();
    return r.kind === 'page' ? r.trail : [];
  });

  protected readonly pageTitle = computed(() => {
    const id = this.pageId();
    const page = this.app().pages.find(p => p.id === id);
    return page ? page.title || page.name : this.app().metadata.name;
  });

  protected readonly homeUrl = computed(
    () => `${this.base()}/`.replace(/\/{2,}/g, '/') || '/',
  );

  constructor() {
    // a redirect changes the address, replacing the one that was asked for so
    // the back button does not return to it
    effect(() => {
      const r = this.resolution();
      if (r.kind !== 'redirect') return;
      const url = `${this.base()}/${r.to}`.replace(/\/{2,}/g, '/') || '/';
      void this._router.navigateByUrl(url, { replaceUrl: true });
    });

    effect(() => {
      this._title.setTitle(`${this.pageTitle()} · ${this.app().metadata.name}`);
    });
  }
}
