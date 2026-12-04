import { CdkDrag, CdkDropList } from '@angular/cdk/drag-drop';
import { Component, inject, signal } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmItemImports } from '@neotic/helm/item';
import { HlmScrollAreaImports } from '@neotic/helm/scroll-area';
import { HlmSelectImports } from '@neotic/helm/select';
import { HlmTabsImports } from '@neotic/helm/tabs';
import { HlmTooltipImports } from '@neotic/helm/tooltip';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCalendar,
  lucideCircleDot,
  lucideCode,
  lucideHash,
  lucideHeading,
  lucideInbox,
  lucideKeySquare,
  lucideLayoutTemplate,
  lucideLink,
  lucideList,
  lucideListTree,
  lucideLock,
  lucideMail,
  lucideMinus,
  lucidePhone,
  lucidePilcrow,
  lucidePlus,
  lucideSquare,
  lucideSquareCheck,
  lucideSquareMousePointer,
  lucideStar,
  lucideTable2,
  lucideTag,
  lucideText,
  lucideTextAlignJustify,
  lucideTextCursorInput,
  lucideToggleLeft,
  lucideTrash2,
  lucideUpload,
} from '@ng-icons/lucide';
import { NgScrollbarModule } from 'ngx-scrollbar';
import { FieldTypesService } from '../../../../shared/services/field-types-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { FieldButton } from '../field-button/field-button';

@Component({
  imports: [
    CdkDropList,
    NgIcon,
    HlmButtonImports,
    HlmItemImports,
    HlmSelectImports,
    HlmTooltipImports,
    HlmTabsImports,
    FieldButton,
    HlmScrollAreaImports,
    NgScrollbarModule,
  ],
  providers: [
    provideIcons({
      lucideCalendar,
      lucideCircleDot,
      lucideCode,
      lucideHash,
      lucideHeading,
      lucideInbox,
      lucideKeySquare,
      lucideLayoutTemplate,
      lucideLink,
      lucideList,
      lucideListTree,
      lucideLock,
      lucideMail,
      lucideMinus,
      lucidePhone,
      lucidePilcrow,
      lucidePlus,
      lucideSquare,
      lucideSquareCheck,
      lucideSquareMousePointer,
      lucideStar,
      lucideTable2,
      lucideTag,
      lucideText,
      lucideTextAlignJustify,
      lucideTextCursorInput,
      lucideToggleLeft,
      lucideTrash2,
      lucideUpload,
    }),
  ],
  selector: 'app-builder-left-panel',
  styles: ``,
  template: `
    <div
      class="bg-background border-border flex h-full flex-col overflow-hidden border-r shadow-sm">
      <!-- tabs -->
      <hlm-tabs
        tab="elements"
        class="flex h-full min-h-0 w-full flex-col gap-0">
        <div
          class="border-border flex h-11 shrink-0 items-center border-b px-3">
          <hlm-tabs-list
            aria-label="Select section (elements or pages)"
            class="w-full">
            <button hlmTabsTrigger="elements">Elements</button>
            <button hlmTabsTrigger="pages">Pages</button>
          </hlm-tabs-list>
        </div>
        <div hlmTabsContent="elements" class="flex min-h-0 flex-1 flex-col">
          <!-- a scrollable area must be reachable by keyboard so it can be
               scrolled without a mouse -->
          <ng-scrollbar
            class="flex-1"
            visibility="hover"
            role="region"
            aria-label="Form elements"
            tabindex="0">
            <div class="flex flex-col gap-4 p-4">
              @for (
                fieldGroupType of _fieldGroupTypes;
                track fieldGroupType.type
              ) {
                <div class="flex flex-col gap-2">
                  <h2 class="text-foreground text-xs font-medium">
                    {{ fieldGroupType.label }}
                  </h2>

                  <div
                    class="elements-menu flex flex-col gap-0.5"
                    cdkDropList
                    cdkDropListSortingDisabled="true"
                    [cdkDropListData]="'field-selector'"
                    [cdkDropListEnterPredicate]="noDropAllowed">
                    @for (
                      fieldType of fieldGroupType.fieldTypeDefinitions.values();
                      track fieldType.type
                    ) {
                      <app-field-button [field]="fieldType" />
                    }
                  </div>
                </div>
              }
            </div>
          </ng-scrollbar>
        </div>

        <div hlmTabsContent="pages" class="flex min-h-0 flex-1 flex-col">
          <ng-scrollbar
            class="flex-1"
            visibility="hover"
            role="region"
            aria-label="Pages"
            tabindex="0">
            <ul hlmItemGroup class="gap-2 p-3">
              @for (page of _pagesService.pages(); track page.id) {
                <li
                  hlmItem
                  class="group hover:bg-muted/50 has-[button[aria-current]]:border-primary/40 has-[button[aria-current]]:bg-primary/5 rounded-lg shadow-xs">
                  <div
                    hlmItemMedia
                    class="bg-primary/5 text-primary size-8 rounded-lg">
                    <ng-icon
                      hlm
                      name="lucideLayoutTemplate"
                      class="text-base"
                      aria-hidden="true" />
                  </div>
                  <button
                    hlmItemContent
                    type="button"
                    class="focus-visible:ring-ring min-w-0 cursor-pointer rounded-md text-left outline-none focus-visible:ring-2"
                    [attr.aria-current]="
                      _pagesService.activePage()?.id === page.id ? 'true' : null
                    "
                    (click)="_pagesService.selectPage(page.id)">
                    <span hlmItemTitle class="truncate">
                      {{ page.name }}
                    </span>
                    <span hlmItemDescription class="truncate text-xs">
                      {{ page.title }}
                    </span>
                  </button>
                </li>
              }
            </ul>
          </ng-scrollbar>
        </div>
      </hlm-tabs>
    </div>
  `,
  host: {
    class: 'flex h-full min-h-0 flex-col',
  },
})
export class BuilderLeftPanel {
  protected readonly _pagesService = inject(PagesService);
  protected readonly _fieldTypeService = inject(FieldTypesService);

  protected readonly _activeTab = signal<'elements' | 'pages'>('elements');

  protected readonly _fieldGroupTypes =
    this._fieldTypeService.getAllFieldGroupTypes();

  protected readonly _fieldTypes = this._fieldTypeService.getAllFieldTypes();

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected noDropAllowed(item: CdkDrag<unknown>): boolean {
    return false;
  }

  addPage(): void {
    const id = this._pagesService.addPage();
    this._pagesService.selectPage(id);
  }
}
