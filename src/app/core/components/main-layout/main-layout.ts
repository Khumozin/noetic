import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmDialogService } from '@neotic/helm/dialog';
import { HlmSidebarImports } from '@neotic/helm/sidebar';
import { HlmTooltipImports } from '@neotic/helm/tooltip';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChevronDown,
  lucideDownload,
  lucideMonitor,
  lucidePlay,
  lucideUpload,
} from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import {
  AppExportService,
  countRedactedHeaders,
} from '../../../shared/services/app-export-service';
import { AppService } from '../../../shared/services/app-service';
import { Breadcrumb } from '../breadcrumb/breadcrumb';
import { ImportDialog } from '../import-dialog/import-dialog';
import { Sidebar } from '../sidebar/sidebar';

@Component({
  imports: [
    Breadcrumb,
    Sidebar,
    NgIcon,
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
      lucidePlay,
      lucideDownload,
      lucideUpload,
    }),
  ],
  selector: 'app-main-layout',
  styles: ``,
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
            <app-breadcrumb />
          </div>

          <div class="flex items-center gap-2 px-4">
            <button hlmBtn variant="outline" size="sm" class="gap-1.5">
              <ng-icon name="lucidePlay" aria-hidden="true" />
              Preview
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
              hlmTooltip="Import app"
              aria-label="Import app"
              data-cy="import-app"
              (click)="openImport()">
              <ng-icon name="lucideUpload" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div class="flex-1 overflow-hidden">
          <main class="bg-background flex h-full" cdkDropListGroup>
            <router-outlet />
          </main>
        </div>
      </main>
    </div>
  `,
})
export default class MainLayout {
  private readonly _dialogService = inject(HlmDialogService);
  private readonly _appService = inject(AppService);
  private readonly _exportService = inject(AppExportService);

  /** Downloads the active app straight away, like the sibling builder. */
  protected exportApp(): void {
    const app = this._appService.activeApp();
    this._exportService.download(app);

    const redacted = countRedactedHeaders(app);
    toast.success(`Exported "${app.metadata.name}"`, {
      description: redacted
        ? `${redacted} credential header value${redacted === 1 ? '' : 's'} left blank.`
        : undefined,
    });
  }

  protected openImport(): void {
    this._dialogService.open(ImportDialog, {
      contentClass: 'sm:min-w-[600px] sm:max-w-[600px] max-h-[80vh]',
    });
  }
}
