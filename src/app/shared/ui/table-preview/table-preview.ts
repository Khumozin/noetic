import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmTableImports } from '@neotic/helm/table';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideArrowUpDown,
  lucideChevronLeft,
  lucideChevronRight,
  lucideRefreshCw,
} from '@ng-icons/lucide';
import { TableColumn, TableConfig } from '../../models/table.schema';
import { ApiDataService } from '../../services/api-data-service';
import { WorkflowRunner } from '../../services/workflow-runner-service';
import { getByPath } from '../../utils/api-call';
import { generateFakeRows } from '../../utils/fake-table-data';
import {
  cellText,
  columnWidth,
  resolveLinkHref,
  rowValue,
  rowVariables,
} from '../../utils/table-cell';

interface SortState {
  columnId: string;
  direction: 'asc' | 'desc';
}

@Component({
  imports: [HlmButtonImports, HlmInputImports, HlmTableImports, NgIcon],
  providers: [
    provideIcons({
      lucideArrowDown,
      lucideArrowUp,
      lucideArrowUpDown,
      lucideChevronLeft,
      lucideChevronRight,
      lucideRefreshCw,
    }),
  ],
  selector: 'app-table-preview',
  styles: ``,
  template: `
    <div class="flex flex-col gap-3">
      @if (table().searchable) {
        <input
          hlmInput
          placeholder="Search..."
          data-cy="table-search"
          class="max-w-xs"
          [value]="searchTerm()"
          (input)="setSearch($any($event.target).value)" />
      }

      @if (table().dataSourceType === 'api') {
        <div class="flex items-center gap-2">
          <button
            hlmBtn
            size="sm"
            variant="outline"
            data-cy="table-refresh"
            [disabled]="apiState() === 'loading'"
            (click)="refresh()">
            <ng-icon hlm name="lucideRefreshCw" aria-hidden="true" />
            Refresh
          </button>
          @if (apiState() === 'loading') {
            <span
              role="status"
              class="text-muted-foreground text-xs"
              data-cy="table-loading">
              Loading…
            </span>
          }
        </div>
        @if (apiProblem(); as problem) {
          <div
            role="alert"
            class="border-destructive/40 bg-destructive/10 text-destructive rounded-md border p-2 text-xs"
            data-cy="table-error">
            {{ problem }}
          </div>
        }
      }

      <div hlmTableContainer class="rounded-md border">
        <table hlmTable>
          <thead hlmTHead>
            <tr hlmTr>
              @for (column of visibleColumns(); track column.id) {
                <th hlmTh [style.width]="width(column)">
                  <div class="flex flex-col items-start gap-1">
                    @if (column.sortable) {
                      <button
                        type="button"
                        class="flex items-center gap-1"
                        [attr.data-cy]="'table-sort-' + column.id"
                        (click)="toggleSort(column)">
                        {{ column.header }}
                        <ng-icon
                          hlm
                          [name]="sortIcon(column)"
                          class="text-muted-foreground"
                          aria-hidden="true" />
                      </button>
                    } @else {
                      {{ column.header }}
                    }
                    @if (column.filterable) {
                      <input
                        hlmInput
                        placeholder="Filter"
                        class="h-7 w-full text-xs font-normal"
                        [attr.aria-label]="'Filter ' + column.header"
                        [attr.data-cy]="'table-filter-' + column.id"
                        [value]="filters()[column.id] ?? ''"
                        (input)="
                          setFilter(column.id, $any($event.target).value)
                        " />
                    }
                  </div>
                </th>
              }
              @if (table().rowActions.length > 0) {
                <th hlmTh>Actions</th>
              }
            </tr>
          </thead>
          <tbody hlmTBody>
            @for (row of pagedRows(); track $index) {
              <tr hlmTr>
                @for (column of visibleColumns(); track column.id) {
                  <td hlmTd>
                    @if (
                      column.type === 'link' && linkHref(row, column);
                      as href
                    ) {
                      <a
                        class="text-primary underline underline-offset-4"
                        target="_blank"
                        rel="noopener noreferrer"
                        data-cy="table-link"
                        [href]="href">
                        {{ cellValue(row, column) || href }}
                        <span class="sr-only">(opens in a new tab)</span>
                      </a>
                    } @else {
                      {{ cellValue(row, column) }}
                    }
                  </td>
                }
                @if (table().rowActions.length > 0) {
                  <td hlmTd>
                    <div class="flex gap-1">
                      @for (action of table().rowActions; track action.id) {
                        <button
                          hlmBtn
                          size="sm"
                          variant="outline"
                          [attr.data-cy]="'row-action-' + action.id"
                          (click)="runRowAction(action.workflowId, row)">
                          {{ action.label }}
                        </button>
                      }
                    </div>
                  </td>
                }
              </tr>
            } @empty {
              <tr hlmTr>
                <td
                  hlmTd
                  [attr.colspan]="
                    visibleColumns().length +
                    (table().rowActions.length > 0 ? 1 : 0)
                  "
                  class="text-muted-foreground text-center">
                  No rows.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (table().paginated && pageCount() > 1) {
        <div class="flex items-center justify-end gap-2">
          <span class="text-muted-foreground text-xs">
            Page {{ currentPage() + 1 }} of {{ pageCount() }}
          </span>
          <button
            hlmBtn
            size="icon"
            variant="outline"
            data-cy="table-prev-page"
            [disabled]="currentPage() === 0"
            (click)="page.set(currentPage() - 1)">
            <ng-icon hlm name="lucideChevronLeft" aria-hidden="true" />
          </button>
          <button
            hlmBtn
            size="icon"
            variant="outline"
            data-cy="table-next-page"
            [disabled]="currentPage() >= pageCount() - 1"
            (click)="page.set(currentPage() + 1)">
            <ng-icon hlm name="lucideChevronRight" aria-hidden="true" />
          </button>
        </div>
      }
    </div>
  `,
})
export class TablePreview {
  private readonly _runner = inject(WorkflowRunner);

  table = input.required<TableConfig>();

  protected readonly searchTerm = signal('');
  /** Per-column filter text, by column id. */
  protected readonly filters = signal<Record<string, string>>({});
  protected readonly sort = signal<SortState | null>(null);
  protected readonly page = signal(0);

  private readonly _data = inject(ApiDataService);

  private readonly _apiEntry = computed(() =>
    this.table().dataSourceType === 'api'
      ? this._data.entry(this.table().endpointId)
      : undefined,
  );

  protected readonly apiState = computed(() => this._apiEntry()?.status);

  /** The rows found in the response, at the table's rows path. */
  private readonly _apiRows = computed<Record<string, unknown>[] | null>(() => {
    const entry = this._apiEntry();
    if (!entry || entry.data === null || entry.data === undefined) return null;
    const found = getByPath(entry.data, this.table().rowsPath);
    return Array.isArray(found)
      ? found.filter(
          (row): row is Record<string, unknown> =>
            row !== null && typeof row === 'object' && !Array.isArray(row),
        )
      : null;
  });

  /** Why an API table has nothing to show, in words; null when it is fine. */
  protected readonly apiProblem = computed<string | null>(() => {
    const table = this.table();
    if (table.dataSourceType !== 'api') return null;
    if (!table.endpointId) return 'Pick an endpoint for this table.';
    const entry = this._apiEntry();
    if (entry?.status === 'error') return `Could not load rows: ${entry.error}`;
    if (entry?.status === 'ready' && this._apiRows() === null) {
      return table.rowsPath.trim()
        ? `The response has no list at "${table.rowsPath.trim()}".`
        : 'The response is not a list of rows. Set the rows path.';
    }
    return null;
  });

  private readonly _rows = computed<Record<string, unknown>[]>(() => {
    const table = this.table();
    if (table.dataSourceType === 'api') return this._apiRows() ?? [];
    return table.dataSourceType === 'fake'
      ? generateFakeRows(table.columns)
      : table.staticData;
  });

  constructor() {
    effect(() => {
      const table = this.table();
      this._data.epoch(); // load again after the data was cleared
      if (table.dataSourceType === 'api' && table.endpointId) {
        const id = table.endpointId;
        untracked(() => this._data.load(id));
      }
    });
  }

  protected refresh(): void {
    const id = this.table().endpointId;
    if (id) this._data.load(id, true);
  }

  /** Hidden columns keep their data but take no part in the table. */
  protected readonly visibleColumns = computed(() =>
    this.table().columns.filter(column => !column.hidden),
  );

  private readonly _filteredRows = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const searching = term !== '' && this.table().searchable;
    // only filterable, visible columns filter; a stale filter on a column
    // that has since been switched off must not keep hiding rows
    const active = this.visibleColumns()
      .filter(column => column.filterable)
      .map(column => ({
        column,
        text: (this.filters()[column.id] ?? '').trim().toLowerCase(),
      }))
      .filter(f => f.text !== '');
    if (!searching && active.length === 0) return this._rows();

    return this._rows().filter(
      row =>
        (!searching ||
          this.visibleColumns().some(column =>
            cellText(row, column).toLowerCase().includes(term),
          )) &&
        active.every(f =>
          cellText(row, f.column).toLowerCase().includes(f.text),
        ),
    );
  });

  private readonly _sortedRows = computed(() => {
    const sort = this.sort();
    const column = this.table().columns.find(c => c.id === sort?.columnId);
    if (!sort || !column) return this._filteredRows();

    const rows = [...this._filteredRows()];
    rows.sort((a, b) => {
      const aValue = rowValue(a, column.key);
      const bValue = rowValue(b, column.key);
      if (aValue === bValue) return 0;
      return (aValue ?? '') < (bValue ?? '') ? -1 : 1;
    });
    return sort.direction === 'desc' ? rows.reverse() : rows;
  });

  protected readonly pageCount = computed(() =>
    Math.max(
      1,
      Math.ceil(this._sortedRows().length / (this.table().pageSize || 10)),
    ),
  );

  protected readonly currentPage = computed(() =>
    Math.min(this.page(), this.pageCount() - 1),
  );

  protected readonly pagedRows = computed(() => {
    const rows = this._sortedRows();
    if (!this.table().paginated) return rows;

    const size = this.table().pageSize || 10;
    const start = this.currentPage() * size;
    return rows.slice(start, start + size);
  });

  protected cellValue(
    row: Record<string, unknown>,
    column: TableColumn,
  ): string {
    return cellText(row, column);
  }

  protected linkHref(
    row: Record<string, unknown>,
    column: TableColumn,
  ): string | null {
    return resolveLinkHref(row, column);
  }

  protected width(column: TableColumn): string | null {
    return columnWidth(column);
  }

  protected setSearch(value: string): void {
    this.searchTerm.set(value);
    this.page.set(0);
  }

  protected setFilter(columnId: string, value: string): void {
    this.filters.update(filters => ({ ...filters, [columnId]: value }));
    this.page.set(0);
  }

  protected toggleSort(column: TableColumn): void {
    const current = this.sort();
    if (current?.columnId !== column.id) {
      this.sort.set({ columnId: column.id, direction: 'asc' });
      return;
    }
    this.sort.set(
      current.direction === 'asc'
        ? { columnId: column.id, direction: 'desc' }
        : null,
    );
  }

  protected sortIcon(column: TableColumn): string {
    const sort = this.sort();
    if (sort?.columnId !== column.id) return 'lucideArrowUpDown';
    return sort.direction === 'asc' ? 'lucideArrowUp' : 'lucideArrowDown';
  }

  protected runRowAction(
    workflowId: string | null,
    row: Record<string, unknown>,
  ): void {
    if (workflowId) this._runner.runById(workflowId, rowVariables(row));
  }
}
