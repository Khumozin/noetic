import { Component, computed, inject, input, signal } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmDialogService } from '@neotic/helm/dialog';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmTableImports } from '@neotic/helm/table';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideArrowUpDown,
  lucideChevronLeft,
  lucideChevronRight,
} from '@ng-icons/lucide';
import { TableColumn, TableConfig } from '../../models/table.schema';
import { ApisService } from '../../services/apis-service';
import { NotificationsService } from '../../services/notifications-service';
import { PagesService } from '../../services/pages-service';
import { WorkflowsService } from '../../services/workflows-service';
import { generateFakeRows } from '../../utils/fake-table-data';
import { openDialogById } from '../../utils/open-dialog';
import { runWorkflow } from '../../utils/run-workflow';
import { cellText, columnWidth, resolveLinkHref } from '../../utils/table-cell';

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
                          (click)="runRowAction(action.workflowId)">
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
  private readonly _workflowsService = inject(WorkflowsService);
  private readonly _notificationsService = inject(NotificationsService);
  private readonly _apisService = inject(ApisService);
  private readonly _pagesService = inject(PagesService);
  private readonly _dialogService = inject(HlmDialogService);

  table = input.required<TableConfig>();

  protected readonly searchTerm = signal('');
  /** Per-column filter text, by column id. */
  protected readonly filters = signal<Record<string, string>>({});
  protected readonly sort = signal<SortState | null>(null);
  protected readonly page = signal(0);

  private readonly _rows = computed<Record<string, unknown>[]>(() => {
    const table = this.table();
    return table.dataSourceType === 'fake'
      ? generateFakeRows(table.columns)
      : table.staticData;
  });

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
      const aValue = a[column.key];
      const bValue = b[column.key];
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

  protected runRowAction(workflowId: string | null): void {
    if (!workflowId) return;
    const workflow = this._workflowsService
      .workflows()
      .find(w => w.id === workflowId);
    if (!workflow) return;
    runWorkflow(
      workflow,
      this._notificationsService.notifications(),
      id => openDialogById(this._dialogService, id),
      this._apisService.apis(),
      pageId => this._pagesService.selectPage(pageId),
    );
  }
}
