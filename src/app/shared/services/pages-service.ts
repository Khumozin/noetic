import { computed, inject, Service, signal } from '@angular/core';
import { FieldType, FormField } from '../models/field';
import { FormRow } from '../models/form';
import { AppPage, PageDataSource } from '../models/page.schema';
import { ViewportSize } from '../utils/responsive-helpers';
import { startViewTransition } from '../utils/view-transition';
import { AppService } from './app-service';

export type BuilderTab = 'editor' | 'preview';

@Service()
export class PagesService {
  private readonly _appService = inject(AppService);

  private readonly _activePageId = signal<string | null>(null);
  private readonly _activeFieldId = signal<string | null>(null);

  /** The builder canvas's own view state — not persisted with the page. */
  readonly activeTab = signal<BuilderTab>('editor');
  readonly viewportSize = signal<ViewportSize>('lg');

  readonly pages = computed(() => this._appService.activeApp().pages);

  /** Falls back to the first page when none (or an unknown one) is selected. */
  readonly activePage = computed<AppPage | null>(() => {
    const pages = this._appService.activeApp().pages;
    const id = this._activePageId();
    return pages.find(p => p.id === id) ?? pages[0] ?? null;
  });

  /** The field currently selected for editing in the builder's right panel. */
  readonly activeField = computed<FormField | null>(() => {
    const id = this._activeFieldId();
    if (!id) return null;

    for (const row of this.activePage()?.rows ?? []) {
      const field = row.fields.find(f => f.id === id);
      if (field) return field;
    }
    return null;
  });

  selectPage(id: string): void {
    this._activePageId.set(id);
  }

  /** Selects a field for editing, or clears the selection when passed `null`. */
  selectField(id: string | null): void {
    this._activeFieldId.set(id);
  }

  addPage(page?: Partial<AppPage>): string {
    const id = crypto.randomUUID();
    const newPage = {
      name: 'New Page',
      slug: 'new-page',
      type: 'form',
      title: '',
      rows: [{ id: crypto.randomUUID(), fields: [] }],
      tableConfigId: null,
      dataSources: [],
      ...page,
      id,
    } satisfies AppPage;
    this._appService.updateActiveApp(app => ({
      ...app,
      pages: [...app.pages, newPage],
    }));
    return id;
  }

  updatePage(pageId: string, data: Partial<Omit<AppPage, 'id'>>): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      pages: app.pages.map(p => (p.id === pageId ? { ...p, ...data } : p)),
    }));
  }

  /** Adds a data source (an endpoint loaded when the page opens) to a page. */
  addDataSource(pageId: string): string {
    const source: PageDataSource = {
      id: crypto.randomUUID(),
      name: '',
      endpointId: null,
    };
    this._mapDataSources(pageId, sources => [...sources, source]);
    return source.id;
  }

  updateDataSource(
    pageId: string,
    sourceId: string,
    data: Partial<Omit<PageDataSource, 'id'>>,
  ): void {
    this._mapDataSources(pageId, sources =>
      sources.map(s => (s.id === sourceId ? { ...s, ...data } : s)),
    );
  }

  removeDataSource(pageId: string, sourceId: string): void {
    this._mapDataSources(pageId, sources =>
      sources.filter(s => s.id !== sourceId),
    );
  }

  private _mapDataSources(
    pageId: string,
    fn: (sources: PageDataSource[]) => PageDataSource[],
  ): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      pages: app.pages.map(p =>
        p.id === pageId ? { ...p, dataSources: fn(p.dataSources) } : p,
      ),
    }));
  }

  deletePage(pageId: string): void {
    if (this.pages().length <= 1) return; // protect from deleting the last page

    this._appService.updateActiveApp(app => ({
      ...app,
      pages: app.pages.filter(p => p.id !== pageId),
    }));
  }

  /** Adds an empty row to the active page, for fields to be dropped into. */
  addRow(): string {
    const page = this.activePage();
    if (!page) return '';

    const row: FormRow = { id: crypto.randomUUID(), fields: [] };
    startViewTransition(() => {
      this.updatePage(page.id, { rows: [...page.rows, row] });
    });
    return row.id;
  }

  /** Removes a row (and the field(s) in it) from the active page. */
  removeRow(rowId: string): void {
    const page = this.activePage();
    if (!page) return;
    if (page.rows.length <= 1) return; // protect from deleting the last row

    startViewTransition(() => {
      this.updatePage(page.id, {
        rows: page.rows.filter(row => row.id !== rowId),
      });
    });
  }

  /** Reorders the active page's rows, e.g. after a canvas drag-and-drop. */
  moveRow(fromIndex: number, toIndex: number): void {
    const page = this.activePage();
    if (!page) return;
    if (fromIndex === toIndex) return;

    const rows = [...page.rows];
    const [moved] = rows.splice(fromIndex, 1);
    rows.splice(toIndex, 0, moved);

    startViewTransition(() => {
      this.updatePage(page.id, { rows });
    });
  }

  /** Moves a row one position earlier, if it isn't already first. */
  moveRowUp(rowId: string): void {
    const page = this.activePage();
    if (!page) return;

    const index = page.rows.findIndex(row => row.id === rowId);
    if (index > 0) this.moveRow(index, index - 1);
  }

  /** Moves a row one position later, if it isn't already last. */
  moveRowDown(rowId: string): void {
    const page = this.activePage();
    if (!page) return;

    const index = page.rows.findIndex(row => row.id === rowId);
    if (index !== -1 && index < page.rows.length - 1) {
      this.moveRow(index, index + 1);
    }
  }

  /**
   * Adds a field to an existing row, e.g. when a palette item is dropped on
   * it. `defaultConfig` comes from the field type's `FieldTypeDefinition`.
   * Returns the new field's id, or `null` if the page or row isn't found.
   */
  addFieldToRow(
    rowId: string,
    type: FieldType,
    defaultConfig: Partial<FormField>,
  ): string | null {
    const page = this.activePage();
    if (!page?.rows.some(row => row.id === rowId)) return null;

    const field: FormField = {
      label: 'Field',
      ...defaultConfig,
      id: crypto.randomUUID(),
      type,
      required: defaultConfig.required ?? false,
    };

    startViewTransition(() => {
      this.updatePage(page.id, {
        rows: page.rows.map(row =>
          row.id === rowId ? { ...row, fields: [...row.fields, field] } : row,
        ),
      });
    });
    return field.id;
  }

  /** Removes one field from a row, leaving the row (and its other fields) in place. */
  removeField(rowId: string, fieldId: string): void {
    const page = this.activePage();
    if (!page) return;

    startViewTransition(() => {
      this.updatePage(page.id, {
        rows: page.rows.map(row =>
          row.id === rowId
            ? { ...row, fields: row.fields.filter(f => f.id !== fieldId) }
            : row,
        ),
      });
    });
  }

  /**
   * Moves a field from one row to another (or to a different position within
   * the same row). `targetIndex` defaults to the end of the target row.
   */
  moveField(
    fieldId: string,
    sourceRowId: string,
    targetRowId: string,
    targetIndex = -1,
  ): void {
    const page = this.activePage();
    if (!page) return;

    const sourceRow = page.rows.find(row => row.id === sourceRowId);
    const field = sourceRow?.fields.find(f => f.id === fieldId);
    if (!field) return;
    if (!page.rows.some(row => row.id === targetRowId)) return;

    startViewTransition(() => {
      this.updatePage(page.id, {
        rows: page.rows.map(row => {
          if (row.id === sourceRowId && row.id === targetRowId) {
            // moving within the same row: remove then reinsert at the index
            const fields = row.fields.filter(f => f.id !== fieldId);
            const index = targetIndex < 0 ? fields.length : targetIndex;
            fields.splice(index, 0, field);
            return { ...row, fields };
          }
          if (row.id === sourceRowId) {
            return { ...row, fields: row.fields.filter(f => f.id !== fieldId) };
          }
          if (row.id === targetRowId) {
            const fields = [...row.fields];
            const index = targetIndex < 0 ? fields.length : targetIndex;
            fields.splice(index, 0, field);
            return { ...row, fields };
          }
          return row;
        }),
      });
    });
  }

  /** Merges `data` into the given field, wherever its row sits. */
  updateField(fieldId: string, data: Partial<FormField>): void {
    const page = this.activePage();
    if (!page) return;

    this.updatePage(page.id, {
      rows: page.rows.map(row => ({
        ...row,
        fields: row.fields.map(f => (f.id === fieldId ? { ...f, ...data } : f)),
      })),
    });
  }
}
