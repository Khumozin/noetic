import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { Component, inject, input, output, signal } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChevronDown,
  lucideChevronUp,
  lucideTrash2,
} from '@ng-icons/lucide';
import { FormRow } from '../../../../../../shared/models/form';
import { PagesService } from '../../../../../../shared/services/pages-service';
import { FormFieldItem } from '../form-field/form-field';

export interface FieldDropEvent {
  rowId: string;
  event: CdkDragDrop<string>;
}

@Component({
  imports: [CdkDrag, CdkDropList, FormFieldItem, HlmButtonImports, NgIcon],
  providers: [
    provideIcons({ lucideChevronDown, lucideChevronUp, lucideTrash2 }),
  ],
  selector: 'app-form-editor',
  styles: ``,
  template: `
    <div class="mx-auto flex w-full max-w-3xl flex-col gap-4">
      @for (row of rows(); track row.id; let first = $first; let last = $last) {
        <div
          [style.view-transition-name]="'row-' + row.id"
          class="border-border bg-background relative rounded-lg border border-dashed p-5 ps-10">
          <div class="mb-2 flex items-center justify-between">
            <span class="text-muted-foreground text-xs">Row</span>

            <div class="flex items-center gap-1">
              <button
                hlmBtn
                type="button"
                variant="ghost"
                size="icon"
                class="size-8"
                [attr.aria-label]="
                  isCollapsed(row.id) ? 'Expand row' : 'Collapse row'
                "
                data-cy="toggle-row-collapse"
                (click)="toggleCollapse(row.id)">
                <ng-icon
                  hlm
                  [name]="
                    isCollapsed(row.id)
                      ? 'lucideChevronDown'
                      : 'lucideChevronUp'
                  "
                  aria-hidden="true" />
              </button>
              @if (rows().length > 1) {
                <button
                  hlmBtn
                  type="button"
                  variant="ghost"
                  size="icon"
                  class="size-8"
                  aria-label="Delete row"
                  data-cy="delete-row"
                  (click)="_pagesService.removeRow(row.id)">
                  <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
                </button>
              }
            </div>
          </div>

          @if (!isCollapsed(row.id)) {
            <div
              cdkDropList
              [cdkDropListData]="row.id"
              cdkDropListOrientation="mixed"
              (cdkDropListDropped)="
                fieldDrop.emit({ rowId: row.id, event: $event })
              "
              data-cy="row-dropzone"
              class="grid grid-cols-12 gap-4">
              @for (field of row.fields; track field.id) {
                <app-form-field
                  cdkDrag
                  [cdkDragData]="field.id"
                  [field]="field"
                  [rowId]="row.id"
                  [style.view-transition-name]="'field-' + field.id" />
              } @empty {
                <div
                  class="text-muted-foreground border-border col-span-12 rounded-lg border border-dashed p-4 text-center text-sm">
                  Drag and drop form elements here
                </div>
              }
            </div>
          }

          <div class="absolute start-1 top-1/2 flex -translate-y-1/2 flex-col">
            <button
              hlmBtn
              type="button"
              variant="ghost"
              size="icon"
              class="size-8"
              [disabled]="first"
              aria-label="Move row up"
              (click)="_pagesService.moveRowUp(row.id)">
              <ng-icon hlm name="lucideChevronUp" aria-hidden="true" />
            </button>
            <button
              hlmBtn
              type="button"
              variant="ghost"
              size="icon"
              class="size-8"
              [disabled]="last"
              aria-label="Move row down"
              (click)="_pagesService.moveRowDown(row.id)">
              <ng-icon hlm name="lucideChevronDown" aria-hidden="true" />
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class FormEditor {
  protected readonly _pagesService = inject(PagesService);

  rows = input.required<FormRow[]>();

  readonly fieldDrop = output<FieldDropEvent>();

  private readonly _collapsedRowIds = signal<ReadonlySet<string>>(new Set());

  protected isCollapsed(rowId: string): boolean {
    return this._collapsedRowIds().has(rowId);
  }

  protected toggleCollapse(rowId: string): void {
    const next = new Set(this._collapsedRowIds());
    if (!next.delete(rowId)) next.add(rowId);
    this._collapsedRowIds.set(next);
  }
}
