import { DOCUMENT } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmDialogService } from '@neotic/helm/dialog';
import { HlmSidebarImports } from '@neotic/helm/sidebar';
import { HlmTooltipImports } from '@neotic/helm/tooltip';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChevronDown,
  lucideDownload,
  lucideMonitor,
  lucidePackage,
  lucidePlay,
  lucideRedo2,
  lucideUndo2,
  lucideUpload,
} from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import { runtimeConfigExample } from '../../../runtime/runtime-config';
import {
  AppExportService,
  countRedactedSecrets,
} from '../../../shared/services/app-export-service';
import { AppService } from '../../../shared/services/app-service';
import { HistoryService } from '../../../shared/services/history-service';
import { Breadcrumb, BreadcrumbService } from '../breadcrumb/breadcrumb';
import { ImportDialog } from '../import-dialog/import-dialog';
import { Sidebar } from '../sidebar/sidebar';
import { ThemeToggle } from '../theme-toggle/theme-toggle';

@Component({
  imports: [
    Breadcrumb,
    Sidebar,
    NgIcon,
    ThemeToggle,
    RouterOutlet,
    HlmSidebarImports,
    HlmSidebarImports,
    HlmButtonImports,
    HlmTooltipImports,
  ],
  providers: [
    provideIcons({
      lucideChevronDown,
      lucideMonitor,
      lucidePackage,
      lucidePlay,
      lucideDownload,
      lucideRedo2,
      lucideUndo2,
      lucideUpload,
    }),
  ],
  selector: 'app-main-layout',
  styles: ``,
  host: { '(window:keydown)': 'onKeydown($event)' },
  template: `
    <div hlmSidebarWrapper class="h-svh overflow-hidden">
      <app-sidebar />
      <main hlmSidebarInset class="flex flex-1 flex-col">
        <header
          class="bg-background border-border flex h-16 shrink-0 items-center justify-between gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
          <div class="flex items-center gap-2 px-4">
            <button hlmSidebarTrigger class="-ml-1">
              <span class="sr-only"></span>
            </button>
            <!-- the visible page title is the breadcrumb; this names the
                 page for assistive tech and gives it a level-one heading -->
            <h1 class="sr-only" data-cy="page-title">{{ pageTitle() }}</h1>
            <app-breadcrumb />
          </div>

          <div class="flex items-center gap-2 px-4">
            <button
              hlmBtn
              variant="outline"
              size="icon"
              [hlmTooltip]="undoTooltip()"
              aria-label="Undo"
              aria-keyshortcuts="Control+Z Meta+Z"
              data-cy="undo-app"
              [disabled]="!_history.canUndo()"
              (click)="_appService.undo()">
              <ng-icon name="lucideUndo2" aria-hidden="true" />
            </button>
            <button
              hlmBtn
              variant="outline"
              size="icon"
              [hlmTooltip]="redoTooltip()"
              aria-label="Redo"
              aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
              data-cy="redo-app"
              [disabled]="!_history.canRedo()"
              (click)="_appService.redo()">
              <ng-icon name="lucideRedo2" aria-hidden="true" />
            </button>
            <button
              hlmBtn
              variant="outline"
              size="sm"
              class="gap-1.5"
              data-cy="run-app"
              hlmTooltip="Run the app in a new tab"
              (click)="runApp()">
              <ng-icon name="lucidePlay" aria-hidden="true" />
              Run
            </button>
            <button
              hlmBtn
              variant="outline"
              size="icon"
              hlmTooltip="Export app"
              aria-label="Export app"
              data-cy="export-app"
              (click)="exportApp()">
              <ng-icon name="lucideDownload" aria-hidden="true" />
            </button>
            <button
              hlmBtn
              variant="outline"
              size="icon"
              hlmTooltip="Export for runtime"
              aria-label="Export for runtime"
              data-cy="export-runtime"
              (click)="exportForRuntime()">
              <ng-icon name="lucidePackage" aria-hidden="true" />
            </button>
            <button
              hlmBtn
              variant="outline"
              size="icon"
              hlmTooltip="Import app"
              aria-label="Import app"
              data-cy="import-app"
              (click)="openImport()">
              <ng-icon name="lucideUpload" aria-hidden="true" />
            </button>
            <app-theme-toggle />
          </div>
        </header>

        <div class="flex-1 overflow-hidden">
          <div class="bg-background flex h-full" cdkDropListGroup>
            <router-outlet />
          </div>
        </div>
      </main>
    </div>
  `,
})
export default class MainLayout {
  private readonly _dialogService = inject(HlmDialogService);
  private readonly _document = inject(DOCUMENT);
  private readonly _exportService = inject(AppExportService);
  private readonly _router = inject(Router);
  protected readonly _appService = inject(AppService);
  protected readonly _history = inject(HistoryService);
  private readonly _breadcrumbs = inject(BreadcrumbService);

  /** The current page, e.g. "Workflows"; the app name before routing settles. */
  protected readonly pageTitle = computed(
    () => this._breadcrumbs.breadcrumbs().at(-1)?.label ?? 'Noetic',
  );

  private readonly _isMac = /Mac|iPhone|iPad/.test(
    this._document.defaultView?.navigator.platform ?? '',
  );

  protected readonly undoTooltip = computed(() =>
    this._tooltip('Undo', this._history.undoLabel(), 'Z'),
  );
  protected readonly redoTooltip = computed(() =>
    this._tooltip('Redo', this._history.redoLabel(), 'Shift+Z'),
  );

  /**
   * Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z (or Ctrl+Y) redoes. Left alone while
   * typing in a field or while a dialog is open, so the browser's own text
   * undo keeps working there.
   */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey) return;
    if (!(event.ctrlKey || event.metaKey)) return;

    const key = event.key.toLowerCase();
    const redo =
      (key === 'z' && event.shiftKey) || (key === 'y' && !event.shiftKey);
    const undo = key === 'z' && !event.shiftKey;
    if (!undo && !redo) return;

    if (this._isEditing(event.target)) return;
    if (this._document.querySelector('[role="dialog"]')) return;

    const available = redo ? this._history.canRedo() : this._history.canUndo();
    if (!available) return;

    event.preventDefault();
    if (redo) this._appService.redo();
    else this._appService.undo();
  }

  /** Downloads the active app straight away, like the sibling builder. */
  protected exportApp(): void {
    const app = this._appService.activeApp();
    this._exportService.download(app);

    const redacted = countRedactedSecrets(app);
    toast.success(`Exported "${app.metadata.name}"`, {
      description: redacted
        ? `${redacted} credential${redacted === 1 ? '' : 's'} left blank.`
        : undefined,
    });
  }

  /** Opens the app, running, in a new tab. */
  protected runApp(): void {
    const slug = this._appService.activeApp().metadata.slug;
    const url = this._router.serializeUrl(
      this._router.createUrlTree(['/run', slug]),
    );
    this._document.defaultView?.open(url, '_blank', 'noopener');
  }

  /** Downloads app.noetic.json and a config.json for a standalone runtime. */
  protected exportForRuntime(): void {
    const app = this._appService.activeApp();
    this._exportService.downloadForRuntime(app);

    const config = runtimeConfigExample(app);
    const needed =
      Object.keys(config.credentials).length +
      Object.keys(config.headers).length;
    toast.success('Exported for the runtime', {
      description: needed
        ? `Fill in ${needed} credential${needed === 1 ? '' : 's'} in config.json.`
        : 'Put app.noetic.json and config.json beside the runtime build.',
    });
  }

  protected openImport(): void {
    this._dialogService.open(ImportDialog, {
      contentClass: 'sm:min-w-[600px] sm:max-w-[600px] max-h-[80vh]',
    });
  }

  private _tooltip(action: string, label: string | null, key: string): string {
    const shortcut = `${this._isMac ? '⌘' : 'Ctrl+'}${key}`;
    return label
      ? `${action}: ${label} (${shortcut})`
      : `${action} (${shortcut})`;
  }

  private _isEditing(target: EventTarget | null): boolean {
    return (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.closest(
          'input, textarea, select, [contenteditable=""], [contenteditable="true"]',
        ) !== null)
    );
  }
}
