import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmItemImports } from '@neotic/helm/item';
import { HlmTooltipImports } from '@neotic/helm/tooltip';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideAppWindow, lucidePlus, lucideTrash2 } from '@ng-icons/lucide';
import { DialogsService } from '../../../../shared/services/dialogs-service';

@Component({
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmItemImports,
    HlmTooltipImports,
    RouterLink,
  ],
  providers: [provideIcons({ lucideAppWindow, lucidePlus, lucideTrash2 })],
  selector: 'app-dialogs-list',
  styles: ``,
  template: `
    <div class="flex h-full w-full flex-col">
      <div
        class="border-border flex h-12 shrink-0 items-center justify-between border-b px-3">
        <h2
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Dialogs
          <span class="text-muted-foreground/70 ms-1 font-normal">
            {{ _dialogsService.dialogs().length }}
          </span>
        </h2>
        <button
          hlmBtn
          size="icon"
          variant="ghost"
          class="size-7"
          hlmTooltip="Create dialog"
          aria-label="Create dialog"
          data-cy="add-dialog"
          (click)="add()">
          <ng-icon hlm name="lucidePlus" aria-hidden="true" class="text-base" />
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-3">
        <ul hlmItemGroup class="gap-2">
          @for (dialog of _dialogsService.dialogs(); track dialog.id) {
            <li
              hlmItem
              variant="outline"
              [attr.data-cy]="'dialog-item-' + dialog.id"
              class="group hover:bg-muted/50 has-[button[aria-current]]:border-primary/40 has-[button[aria-current]]:bg-primary/5 rounded-lg shadow-xs">
              <div
                hlmItemMedia
                class="bg-primary/5 text-primary size-8 rounded-lg">
                <ng-icon
                  hlm
                  name="lucideAppWindow"
                  class="text-base"
                  aria-hidden="true" />
              </div>
              <button
                hlmItemContent
                type="button"
                class="focus-visible:ring-ring min-w-0 cursor-pointer rounded-md text-left outline-none focus-visible:ring-2"
                [attr.aria-current]="isActive(dialog.id) ? 'true' : null"
                [routerLink]="[
                  './',
                  { outlets: { content: ['detail', dialog.id] } },
                ]"
                (click)="_dialogsService.selectDialog(dialog.id)">
                <span hlmItemTitle class="truncate">
                  {{ dialog.name }}
                </span>
                <span hlmItemDescription class="truncate text-xs">
                  {{ dialog.actions.length }} action{{
                    dialog.actions.length === 1 ? '' : 's'
                  }}
                </span>
              </button>
              <div hlmItemActions>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="text-muted-foreground hover:text-destructive size-7 shrink-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
                  [attr.aria-label]="'Delete ' + dialog.name"
                  data-cy="delete-dialog"
                  (click)="_dialogsService.deleteDialog(dialog.id)">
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
    </div>
  `,
})
export default class DialogsList {
  protected readonly _dialogsService = inject(DialogsService);

  isActive(id: string): boolean {
    return this._dialogsService.activeDialog()?.id === id;
  }

  add(): void {
    this._dialogsService.addDialog();
  }
}
