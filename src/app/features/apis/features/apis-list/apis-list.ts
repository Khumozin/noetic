import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmDialogService } from '@neotic/helm/dialog';
import { HlmItemImports } from '@neotic/helm/item';
import { HlmTooltipImports } from '@neotic/helm/tooltip';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucidePlug,
  lucidePlus,
  lucideTrash2,
  lucideUpload,
} from '@ng-icons/lucide';
import { ApisService } from '../../../../shared/services/apis-service';
import { ApiImportDialog } from '../../ui/api-import-dialog/api-import-dialog';
import { EnvironmentEditor } from '../../ui/environment-editor/environment-editor';

@Component({
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmItemImports,
    HlmTooltipImports,
    RouterLink,
    EnvironmentEditor,
  ],
  providers: [
    provideIcons({ lucidePlug, lucidePlus, lucideTrash2, lucideUpload }),
  ],
  selector: 'app-apis-list',
  styles: ``,
  template: `
    <div class="flex h-full w-full flex-col">
      <div
        class="border-border flex h-12 shrink-0 items-center justify-between border-b px-3">
        <h2
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          APIs
          <span class="text-muted-foreground/70 ms-1 font-normal">
            {{ _apisService.apis().length }}
          </span>
        </h2>
        <div class="flex items-center">
          <button
            hlmBtn
            size="icon"
            variant="ghost"
            class="size-7"
            hlmTooltip="Import endpoints"
            aria-label="Import endpoints"
            data-cy="import-apis"
            (click)="openImport()">
            <ng-icon
              hlm
              name="lucideUpload"
              aria-hidden="true"
              class="text-base" />
          </button>
          <button
            hlmBtn
            size="icon"
            variant="ghost"
            class="size-7"
            hlmTooltip="Create endpoint"
            aria-label="Create endpoint"
            data-cy="add-api"
            (click)="add()">
            <ng-icon
              hlm
              name="lucidePlus"
              aria-hidden="true"
              class="text-base" />
          </button>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto p-3">
        <ul hlmItemGroup class="gap-2">
          @for (api of _apisService.apis(); track api.id) {
            <li
              hlmItem
              variant="outline"
              [attr.data-cy]="'api-item-' + api.id"
              class="group hover:bg-muted/50 has-[button[aria-current]]:border-primary/40 has-[button[aria-current]]:bg-primary/5 rounded-lg shadow-xs">
              <div
                hlmItemMedia
                class="bg-primary/5 text-primary size-8 rounded-lg">
                <ng-icon
                  hlm
                  name="lucidePlug"
                  class="text-base"
                  aria-hidden="true" />
              </div>
              <button
                hlmItemContent
                type="button"
                class="focus-visible:ring-ring min-w-0 cursor-pointer rounded-md text-left outline-none focus-visible:ring-2"
                [attr.aria-current]="isActive(api.id) ? 'true' : null"
                [routerLink]="[
                  './',
                  { outlets: { content: ['detail', api.id] } },
                ]"
                (click)="_apisService.selectApi(api.id)">
                <span hlmItemTitle class="truncate">
                  {{ api.name }}
                </span>
                <span hlmItemDescription class="truncate text-xs">
                  {{ api.method }} {{ api.url || '(no URL)' }}
                </span>
              </button>
              <div hlmItemActions>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="text-muted-foreground hover:text-destructive size-7 shrink-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
                  [attr.aria-label]="'Delete ' + api.name"
                  data-cy="delete-api"
                  (click)="_apisService.deleteApi(api.id)">
                  <ng-icon
                    hlm
                    name="lucideTrash2"
                    class="text-base"
                    aria-hidden="true" />
                </button>
              </div>
            </li>
          }
        </ul>
      </div>

      <app-environment-editor />
    </div>
  `,
})
export default class ApisList {
  protected readonly _apisService = inject(ApisService);
  private readonly _dialogService = inject(HlmDialogService);

  isActive(id: string): boolean {
    return this._apisService.activeApi()?.id === id;
  }

  openImport(): void {
    this._dialogService.open(ApiImportDialog, {
      contentClass: 'sm:min-w-[600px] sm:max-w-[600px] max-h-[80vh]',
    });
  }

  add(): void {
    this._apisService.addApi();
  }
}
