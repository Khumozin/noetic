import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { Component, computed, effect, inject } from '@angular/core';
import { FormField } from '../../../../shared/models/field';
import { FieldTypesService } from '../../../../shared/services/field-types-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { TablesService } from '../../../../shared/services/tables-service';
import { WorkflowRunner } from '../../../../shared/services/workflow-runner-service';
import { TablePreview } from '../../../../shared/ui/table-preview/table-preview';
import {
  bindPageArgs,
  PAGE_ARGS_PROVIDERS,
} from '../../../../shared/utils/page-args';
import { BuilderCanvasToolbar } from './ui/builder-canvas-toolbar/builder-canvas-toolbar';
import { FormEditor } from './ui/form-editor/form-editor';
import { FormPreview } from './ui/form-preview/form-preview';

@Component({
  imports: [BuilderCanvasToolbar, FormEditor, FormPreview, TablePreview],
  selector: 'app-builder-canvas',
  providers: PAGE_ARGS_PROVIDERS,
  styles: ``,
  template: `
    <div class="flex h-full flex-col">
      <app-builder-canvas-toolbar />
      <div class="bg-dotted flex-1 overflow-y-auto p-4">
        @if (!activePage()) {
          <p class="text-muted-foreground mt-10 text-center text-sm">
            Select or create a page to start building.
          </p>
        } @else if (activePage()!.type === 'table') {
          @if (activeTable(); as table) {
            <app-table-preview [table]="table" />
          } @else {
            <p class="text-muted-foreground mt-10 text-center text-sm">
              Pick a table in Page Settings to render it here.
            </p>
          }
        } @else {
          @if (activePage()!.rows.length === 0) {
            <p class="text-muted-foreground mt-10 text-center text-sm">
              Click "Add Row" to start building.
            </p>
          }

          @if (_pagesService.activeTab() === 'editor') {
            <app-form-editor
              [rows]="activePage()!.rows"
              (fieldDrop)="onFieldDrop($event.rowId, $event.event)" />
          } @else {
            <app-form-preview
              [rows]="activePage()!.rows"
              [pageId]="activePage()!.id" />
          }
        }
      </div>
    </div>
  `,
})
export class BuilderCanvas {
  protected readonly _pagesService = inject(PagesService);
  private readonly _fieldTypesService = inject(FieldTypesService);
  private readonly _tablesService = inject(TablesService);
  private readonly _runner = inject(WorkflowRunner);

  protected readonly activePage = this._pagesService.activePage;

  protected readonly activeTable = computed(() => {
    const id = this.activePage()?.tableConfigId;
    if (!id) return null;
    return this._tablesService.tables().find(t => t.id === id) ?? null;
  });

  // null whenever Preview isn't showing a page, so leaving and re-entering
  // Preview on the same page still re-fires its page-enter workflows
  private _lastPreviewPageId: string | null = null;

  constructor() {
    bindPageArgs(computed(() => this.activePage()?.id));
    effect(() => {
      const pageId = this.activePage()?.id ?? null;

      if (this._pagesService.activeTab() !== 'preview') {
        this._lastPreviewPageId = null;
        return;
      }
      if (pageId === this._lastPreviewPageId) return;
      this._lastPreviewPageId = pageId;
      if (pageId) this._runner.runPageEnter(pageId);
    });
  }

  onRowDrop(event: CdkDragDrop<unknown>): void {
    if (event.previousContainer !== event.container) return;
    this._pagesService.moveRow(event.previousIndex, event.currentIndex);
  }

  onFieldDrop(rowId: string, event: CdkDragDrop<string>): void {
    const data = event.item.data;
    const definition = this._fieldTypesService.getFieldType(data);

    if (definition) {
      this._pagesService.addFieldToRow(
        rowId,
        data,
        definition.defaultConfig as Partial<FormField>,
      );
      return;
    }

    const previousRowId = event.previousContainer.data as string;
    this._pagesService.moveField(
      data,
      previousRowId,
      rowId,
      event.currentIndex,
    );
  }
}
