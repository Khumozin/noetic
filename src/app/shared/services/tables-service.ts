import { computed, inject, Service, signal } from '@angular/core';
import {
  TableColumn,
  TableConfig,
  TableFilter,
  TableRowAction,
  TableToolbarAction,
} from '../models/table.schema';
import { AppService } from './app-service';

@Service()
export class TablesService {
  private readonly _appService = inject(AppService);

  private readonly _activeTableId = signal<string | null>(null);

  readonly tables = computed(() => this._appService.activeApp().tables);

  /**
   * Unlike `PagesService.activePage`, this does NOT fall back to the first
   * table: having zero tables, or none selected, are both legitimate states
   * here.
   */
  readonly activeTable = computed<TableConfig | null>(() => {
    const id = this._activeTableId();
    if (!id) return null;
    return this.tables().find(t => t.id === id) ?? null;
  });

  selectTable(id: string | null): void {
    this._activeTableId.set(id);
  }

  addTable(data?: Partial<Omit<TableConfig, 'id'>>): string {
    const id = crypto.randomUUID();
    const table: TableConfig = {
      name: 'New Table',
      dataSourceType: 'static',
      staticData: [],
      endpointId: null,
      rowsPath: '',
      columns: [],
      rowActions: [],
      paginated: true,
      pageSize: 10,
      searchable: false,
      ...data,
      id,
    };

    this._appService.updateActiveApp(app => ({
      ...app,
      tables: [...app.tables, table],
    }));
    return id;
  }

  updateTable(id: string, data: Partial<Omit<TableConfig, 'id'>>): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      tables: app.tables.map(t => (t.id === id ? { ...t, ...data } : t)),
    }));
  }

  deleteTable(id: string): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      tables: app.tables.filter(t => t.id !== id),
    }));
    if (this._activeTableId() === id) {
      this._activeTableId.set(null);
    }
  }

  addColumn(tableId: string): void {
    const column: TableColumn = {
      id: crypto.randomUUID(),
      key: '',
      header: 'New Column',
      type: 'text',
      sortable: false,
      filterable: false,
      hidden: false,
      width: '',
      linkTemplate: '',
    };
    this._mapTable(tableId, table => ({
      ...table,
      columns: [...table.columns, column],
    }));
  }

  /** Adds a column for each key the table doesn't already show; returns how many were added. */
  addColumns(
    tableId: string,
    columns: Pick<TableColumn, 'key' | 'header' | 'type'>[],
  ): number {
    const table = this.tables().find(t => t.id === tableId);
    if (!table) return 0;
    const existing = new Set(table.columns.map(c => c.key));
    const fresh = columns
      .filter(c => !existing.has(c.key))
      .map<TableColumn>(c => ({
        ...c,
        id: crypto.randomUUID(),
        sortable: false,
        filterable: false,
        hidden: false,
        width: '',
        linkTemplate: '',
      }));
    if (fresh.length === 0) return 0;
    this._mapTable(tableId, t => ({ ...t, columns: [...t.columns, ...fresh] }));
    return fresh.length;
  }

  updateColumn(
    tableId: string,
    columnId: string,
    data: Partial<Omit<TableColumn, 'id'>>,
  ): void {
    this._mapTable(tableId, table => ({
      ...table,
      columns: table.columns.map(c =>
        c.id === columnId ? { ...c, ...data } : c,
      ),
    }));
  }

  removeColumn(tableId: string, columnId: string): void {
    this._mapTable(tableId, table => ({
      ...table,
      columns: table.columns.filter(c => c.id !== columnId),
    }));
  }

  /** Moves a column one position earlier, if it isn't already first. */
  moveColumnUp(tableId: string, columnId: string): void {
    this._moveColumn(tableId, columnId, -1);
  }

  /** Moves a column one position later, if it isn't already last. */
  moveColumnDown(tableId: string, columnId: string): void {
    this._moveColumn(tableId, columnId, 1);
  }

  addRowAction(tableId: string): void {
    const action: TableRowAction = {
      id: crypto.randomUUID(),
      label: 'Action',
      workflowId: null,
    };
    this._mapTable(tableId, table => ({
      ...table,
      rowActions: [...table.rowActions, action],
    }));
  }

  updateRowAction(
    tableId: string,
    actionId: string,
    data: Partial<Omit<TableRowAction, 'id'>>,
  ): void {
    this._mapTable(tableId, table => ({
      ...table,
      rowActions: table.rowActions.map(a =>
        a.id === actionId ? { ...a, ...data } : a,
      ),
    }));
  }

  addToolbarAction(tableId: string): void {
    const action: TableToolbarAction = {
      id: crypto.randomUUID(),
      label: 'Action',
      workflowId: null,
    };
    this._mapTable(tableId, t => ({
      ...t,
      toolbarActions: [...(t.toolbarActions ?? []), action],
    }));
  }

  updateToolbarAction(
    tableId: string,
    actionId: string,
    data: Partial<Omit<TableToolbarAction, 'id'>>,
  ): void {
    this._mapTable(tableId, t => ({
      ...t,
      toolbarActions: (t.toolbarActions ?? []).map(a =>
        a.id === actionId ? { ...a, ...data } : a,
      ),
    }));
  }

  removeToolbarAction(tableId: string, actionId: string): void {
    this._mapTable(tableId, t => ({
      ...t,
      toolbarActions: (t.toolbarActions ?? []).filter(a => a.id !== actionId),
    }));
  }

  addFilter(tableId: string): void {
    const filter: TableFilter = {
      id: crypto.randomUUID(),
      columnKey: '',
      label: 'Filter',
      mode: 'client',
      param: '',
    };
    this._mapTable(tableId, t => ({
      ...t,
      filters: [...(t.filters ?? []), filter],
    }));
  }

  updateFilter(
    tableId: string,
    filterId: string,
    data: Partial<Omit<TableFilter, 'id'>>,
  ): void {
    this._mapTable(tableId, t => ({
      ...t,
      filters: (t.filters ?? []).map(f =>
        f.id === filterId ? { ...f, ...data } : f,
      ),
    }));
  }

  removeFilter(tableId: string, filterId: string): void {
    this._mapTable(tableId, t => ({
      ...t,
      filters: (t.filters ?? []).filter(f => f.id !== filterId),
    }));
  }

  /** Sets how one value of a badge column looks: its variant and icon. */
  setBadge(
    tableId: string,
    columnId: string,
    value: string,
    look: { variant: string; icon: string },
  ): void {
    this.updateColumn(tableId, columnId, {
      badgeMap: {
        ...this.tables()
          .find(t => t.id === tableId)
          ?.columns.find(c => c.id === columnId)?.badgeMap,
        [value]: look.variant,
      },
      badgeIcons: {
        ...this.tables()
          .find(t => t.id === tableId)
          ?.columns.find(c => c.id === columnId)?.badgeIcons,
        [value]: look.icon,
      },
    });
  }

  removeBadge(tableId: string, columnId: string, value: string): void {
    const column = this.tables()
      .find(t => t.id === tableId)
      ?.columns.find(c => c.id === columnId);
    if (!column) return;
    const badgeMap = { ...column.badgeMap };
    const badgeIcons = { ...column.badgeIcons };
    delete badgeMap[value];
    delete badgeIcons[value];
    this.updateColumn(tableId, columnId, { badgeMap, badgeIcons });
  }

  removeRowAction(tableId: string, actionId: string): void {
    this._mapTable(tableId, table => ({
      ...table,
      rowActions: table.rowActions.filter(a => a.id !== actionId),
    }));
  }

  private _moveColumn(tableId: string, columnId: string, by: -1 | 1): void {
    const table = this.tables().find(t => t.id === tableId);
    if (!table) return;

    const index = table.columns.findIndex(c => c.id === columnId);
    const targetIndex = index + by;
    if (
      index === -1 ||
      targetIndex < 0 ||
      targetIndex >= table.columns.length
    ) {
      return;
    }

    this._mapTable(tableId, t => {
      const reordered = [...t.columns];
      const [moved] = reordered.splice(index, 1);
      reordered.splice(targetIndex, 0, moved);
      return { ...t, columns: reordered };
    });
  }

  private _mapTable(
    tableId: string,
    fn: (table: TableConfig) => TableConfig,
  ): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      tables: app.tables.map(t => (t.id === tableId ? fn(t) : t)),
    }));
  }
}
