import { Component, inject } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmToggleGroupImports } from '@neotic/helm/toggle-group';
import { HlmTooltipImports } from '@neotic/helm/tooltip';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideDownload,
  lucideEye,
  lucideMonitor,
  lucidePencil,
  lucidePlus,
  lucideSmartphone,
  lucideSparkles,
  lucideTablet,
  lucideUpload,
} from '@ng-icons/lucide';
import {
  BuilderTab,
  PagesService,
} from '../../../../../../shared/services/pages-service';
import { ViewportSize } from '../../../../../../shared/utils/responsive-helpers';

const VIEWPORTS: { icon: string; label: string; value: ViewportSize }[] = [
  { icon: 'lucideMonitor', label: 'Desktop', value: 'lg' },
  { icon: 'lucideTablet', label: 'Tablet', value: 'md' },
  { icon: 'lucideSmartphone', label: 'Mobile', value: 'sm' },
];

@Component({
  imports: [HlmButtonImports, HlmToggleGroupImports, HlmTooltipImports, NgIcon],
  providers: [
    provideIcons({
      lucideDownload,
      lucideEye,
      lucideMonitor,
      lucidePencil,
      lucidePlus,
      lucideSmartphone,
      lucideSparkles,
      lucideTablet,
      lucideUpload,
    }),
  ],
  selector: 'app-builder-canvas-toolbar',
  styles: ``,
  template: `
    <div
      class="border-border bg-background flex h-11 shrink-0 items-center gap-2 border-b px-3">
      <hlm-toggle-group
        class="bg-muted gap-0.5 rounded-md p-0.5"
        type="single"
        nullable="false"
        [value]="_pagesService.activeTab()"
        (valueChange)="setActiveTab($event)">
        <button
          hlmToggleGroupItem
          value="editor"
          aria-label="Editor"
          class="text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground size-7 rounded-sm data-[state=on]:shadow-sm">
          <ng-icon hlm name="lucidePencil" aria-hidden="true" />
        </button>
        <button
          hlmToggleGroupItem
          value="preview"
          aria-label="Preview"
          class="text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground size-7 rounded-sm data-[state=on]:shadow-sm">
          <ng-icon hlm name="lucideEye" aria-hidden="true" />
        </button>
      </hlm-toggle-group>

      <span class="bg-border h-4 w-px shrink-0"></span>

      <hlm-toggle-group
        class="bg-muted gap-0.5 rounded-md p-0.5"
        type="single"
        nullable="false"
        [value]="_pagesService.viewportSize()"
        (valueChange)="setViewportSize($event)">
        @for (viewport of viewports; track viewport.value) {
          <button
            hlmToggleGroupItem
            [value]="viewport.value"
            [aria-label]="viewport.label"
            class="text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground size-7 rounded-sm data-[state=on]:shadow-sm">
            <ng-icon hlm [name]="viewport.icon" aria-hidden="true" />
          </button>
        }
      </hlm-toggle-group>

      <span class="flex-1"></span>

      <div
        class="border-border bg-muted/40 divide-border flex items-center divide-x overflow-hidden rounded-md border">
        <button
          hlmBtn
          type="button"
          variant="ghost"
          size="icon"
          class="size-7 rounded-none"
          disabled
          hlmTooltip="AI assist — coming soon"
          aria-label="AI assist (coming soon)">
          <ng-icon hlm name="lucideSparkles" aria-hidden="true" />
        </button>
        <button
          hlmBtn
          type="button"
          variant="ghost"
          size="icon"
          class="size-7 rounded-none"
          disabled
          hlmTooltip="Import — coming soon"
          aria-label="Import (coming soon)">
          <ng-icon hlm name="lucideUpload" aria-hidden="true" />
        </button>
        <button
          hlmBtn
          type="button"
          variant="ghost"
          size="icon"
          class="size-7 rounded-none"
          disabled
          hlmTooltip="Export — coming soon"
          aria-label="Export (coming soon)">
          <ng-icon hlm name="lucideDownload" aria-hidden="true" />
        </button>
      </div>

      @if (_pagesService.activeTab() === 'editor') {
        <button
          hlmBtn
          class="h-7 shrink-0 gap-1.5 px-3 text-xs"
          data-cy="add-row"
          (click)="_pagesService.addRow()">
          <ng-icon hlm name="lucidePlus" aria-hidden="true" />
          Add Row
        </button>
      }
    </div>
  `,
})
export class BuilderCanvasToolbar {
  protected readonly _pagesService = inject(PagesService);
  protected readonly viewports = VIEWPORTS;

  protected setActiveTab(
    tab: BuilderTab | BuilderTab[] | null | undefined,
  ): void {
    if (tab === 'editor' || tab === 'preview')
      this._pagesService.activeTab.set(tab);
  }

  protected setViewportSize(
    size: ViewportSize | ViewportSize[] | null | undefined,
  ): void {
    if (typeof size !== 'string') return;
    this._pagesService.viewportSize.set(size);
  }
}
