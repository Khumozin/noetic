import { DOCUMENT } from '@angular/common';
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
import { HlmCheckboxImports } from '@neotic/helm/checkbox';
import { HlmDropdownMenuImports } from '@neotic/helm/dropdown-menu';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmSelectImports } from '@neotic/helm/select';
import { HlmTableImports } from '@neotic/helm/table';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideArrowUpDown,
  lucideChevronDown,
  lucideChevronLeft,
  lucideChevronRight,
  lucideChevronsLeft,
  lucideChevronsRight,
  lucideColumns2,
  lucideCopy,
  lucideEllipsis,
  lucideRefreshCw,
} from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import {
  TableColumn,
  TableConfig,
  TableFilter,
  TableToolbarAction,
} from '../../models/table.schema';
import { ApiDataService } from '../../services/api-data-service';
import { FormStateService } from '../../services/form-state-service';
import { WorkflowRunner } from '../../services/workflow-runner-service';
import { getByPath } from '../../utils/api-call';
import { generateFakeRows } from '../../utils/fake-table-data';
import { injectPageVariables } from '../../utils/page-variables';
import {
  cellRaw,
  cellText,
  columnWidth,
  resolveLinkHref,
  rowValue,
  rowVariables,
} from '../../utils/table-cell';
import { AppBadge } from '../app-badge/app-badge';
import { AppIcon } from '../app-icon/app-icon';

interface SortState {
  columnId: string;
  direction: 'asc' | 'desc';
}

/** The "All" choice of the page-size menu. */
const ALL_ROWS = -1;
const PAGE_SIZES = [10, 20, 50, ALL_ROWS];
/** The shortest wait between automatic refreshes. */
export const MIN_REFRESH_SECONDS = 5;

type Row = Record<string, unknown>;

interface FacetOption {
  value: string;
  /** How many rows have this value. */
  count: number;
  icon: string;
  variant: string;
}

@Component({
  imports: [
    AppBadge,
    AppIcon,
    HlmButtonImports,
    HlmCheckboxImports,
    HlmDropdownMenuImports,
    HlmInputImports,
    HlmSelectImports,
    HlmTableImports,
    NgIcon,
  ],
  providers: [
    provideIcons({
      lucideArrowDown,
      lucideArrowUp,
      lucideArrowUpDown,
      lucideChevronDown,
      lucideChevronLeft,
      lucideChevronRight,
      lucideChevronsLeft,
      lucideChevronsRight,
      lucideColumns2,
      lucideCopy,
      lucideEllipsis,
      lucideRefreshCw,
    }),
  ],
  selector: 'app-table-preview',
  styles: ``,
  host: { '(window:focus)': 'onWindowFocus()' },
  template: `
    <div class="flex flex-col gap-3">
      @if (hasToolbar()) {
        <div class="flex flex-wrap items-center gap-2" data-cy="table-toolbar">
          @if (table().searchable) {
            <input
              hlmInput
              placeholder="Search..."
              aria-label="Search"
              data-cy="table-search"
              class="max-w-xs"
              [value]="searchTerm()"
              (input)="setSearch($any($event.target).value)" />
          }

          @for (facet of facets(); track facet.filter.id) {
            <button
              hlmBtn
              size="sm"
              variant="outline"
              [hlmDropdownMenuTrigger]="facetMenu"
              [attr.data-cy]="'table-facet-' + facet.filter.id">
              {{ facet.filter.label }}
              @if (facet.selected.length > 0) {
                <span
                  class="bg-primary text-primary-foreground rounded px-1.5 text-xs"
                  [attr.data-cy]="'table-facet-count-' + facet.filter.id">
                  {{ facet.selected.length }}
                </span>
              }
              <ng-icon hlm name="lucideChevronDown" aria-hidden="true" />
            </button>
            <ng-template #facetMenu>
              <hlm-dropdown-menu class="w-48">
                @for (option of facet.options; track option.value) {
                  <button
                    hlmDropdownMenuCheckbox
                    [checked]="facet.selected.includes(option.value)"
                    [attr.data-cy]="'table-facet-option-' + option.value"
                    (triggered)="toggleFacet(facet.filter, option.value)">
                    <hlm-dropdown-menu-checkbox-indicator />
                    <app-icon [name]="option.icon" />
                    {{ option.value }}
                    @if (table().facetCounts) {
                      <span
                        class="text-muted-foreground ml-auto text-xs"
                        [attr.data-cy]="
                          'table-facet-option-count-' + option.value
                        ">
                        {{ option.count }}
                      </span>
                    }
                  </button>
                }
              </hlm-dropdown-menu>
            </ng-template>
          }

          @if (anyFacetSelected()) {
            <button
              hlmBtn
              size="sm"
              variant="ghost"
              data-cy="table-reset-filters"
              (click)="resetFacets()">
              Reset filters
            </button>
          }

          <div class="ml-auto flex flex-wrap items-center gap-2">
            @for (action of toolbarActions(); track action.id) {
              <button
                hlmBtn
                size="sm"
                [variant]="action.variant ?? 'outline'"
                [attr.data-cy]="'toolbar-action-' + action.id"
                (click)="runToolbarAction(action)">
                <app-icon [name]="action.icon ?? ''" />
                {{ action.label }}
              </button>
            }

            @if (table().columnMenu) {
              <button
                hlmBtn
                size="sm"
                variant="outline"
                [hlmDropdownMenuTrigger]="columnsMenu"
                data-cy="table-columns">
                <ng-icon hlm name="lucideColumns2" aria-hidden="true" />
                Columns
                <ng-icon hlm name="lucideChevronDown" aria-hidden="true" />
              </button>
              <ng-template #columnsMenu>
                <hlm-dropdown-menu class="w-48">
                  @for (column of menuColumns(); track column.id) {
                    <button
                      hlmDropdownMenuCheckbox
                      [checked]="!hiddenByUser()[column.id]"
                      [attr.data-cy]="'table-column-toggle-' + column.id"
                      (triggered)="toggleColumn(column.id)">
                      <hlm-dropdown-menu-checkbox-indicator />
                      {{ column.header }}
                    </button>
                  }
                </hlm-dropdown-menu>
              </ng-template>
            }
          </div>
        </div>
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
              @if (table().selectable) {
                <th hlmTh class="w-10">
                  <hlm-checkbox
                    aria-label="Select all rows on this page"
                    data-cy="table-select-all"
                    [checked]="allOnPageSelected()"
                    (checkedChange)="selectPage($event)" />
                </th>
              }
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
              <tr hlmTr [attr.data-state]="isSelected(row) ? 'selected' : null">
                @if (table().selectable) {
                  <td hlmTd>
                    <hlm-checkbox
                      aria-label="Select row"
                      data-cy="table-select-row"
                      [checked]="isSelected(row)"
                      (checkedChange)="selectRow(row, $event)" />
                  </td>
                }
                @for (column of visibleColumns(); track column.id) {
                  <td hlmTd>
                    @if (column.type === 'badge') {
                      <app-badge
                        [variant]="badgeVariant(row, column)"
                        [icon]="badgeIcon(row, column)"
                        data-cy="table-badge">
                        {{ cellValue(row, column) }}
                      </app-badge>
                    } @else if (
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
                    @if (column.copyable && raw(row, column)) {
                      <button
                        type="button"
                        class="text-muted-foreground hover:text-foreground ml-1 inline-flex align-middle"
                        data-cy="table-copy"
                        [attr.aria-label]="'Copy ' + column.header"
                        (click)="copy(row, column)">
                        <ng-icon
                          name="lucideCopy"
                          class="text-sm"
                          aria-hidden="true" />
                      </button>
                    }
                  </td>
                }
                @if (table().rowActions.length > 0) {
                  <td hlmTd>
                    @if (table().rowActionStyle === 'menu') {
                      <button
                        hlmBtn
                        size="icon"
                        variant="ghost"
                        class="size-8"
                        data-cy="row-actions-menu"
                        aria-label="Row actions"
                        [hlmDropdownMenuTrigger]="rowMenu">
                        <ng-icon hlm name="lucideEllipsis" aria-hidden="true" />
                      </button>
                      <ng-template #rowMenu>
                        <hlm-dropdown-menu class="w-44">
                          @for (action of table().rowActions; track action.id) {
                            <button
                              hlmDropdownMenuItem
                              [attr.data-cy]="'row-action-' + action.id"
                              (click)="runRowAction(action.workflowId, row)">
                              <app-icon [name]="action.icon ?? ''" />
                              {{ action.label }}
                            </button>
                          }
                        </hlm-dropdown-menu>
                      </ng-template>
                    } @else {
                      <div class="flex gap-1">
                        @for (action of table().rowActions; track action.id) {
                          <button
                            hlmBtn
                            size="sm"
                            variant="outline"
                            [attr.data-cy]="'row-action-' + action.id"
                            (click)="runRowAction(action.workflowId, row)">
                            <app-icon [name]="action.icon ?? ''" />
                            {{ action.label }}
                          </button>
                        }
                      </div>
                    }
                  </td>
                }
              </tr>
            } @empty {
              <tr hlmTr>
                <td
                  hlmTd
                  [attr.colspan]="
                    visibleColumns().length +
                    (table().rowActions.length > 0 ? 1 : 0) +
                    (table().selectable ? 1 : 0)
                  "
                  class="text-muted-foreground text-center">
                  No rows.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (showFooter()) {
        <div class="flex flex-wrap items-center justify-between gap-3">
          <span class="text-muted-foreground text-sm" data-cy="table-row-count">
            @if (table().rowCount) {
              {{ filteredCount() }} of {{ totalCount() }}
              {{ totalCount() === 1 ? 'row' : 'rows' }}
            }
            @if (table().selectable) {
              <span data-cy="table-selected-count">
                {{ selectedCount() }} of {{ filteredCount() }}
                {{ filteredCount() === 1 ? 'row' : 'rows' }} selected
              </span>
            }
          </span>
          <div class="flex flex-wrap items-center gap-4">
            @if (table().pageSizeSelector) {
              <div class="flex items-center gap-2">
                <span class="text-sm" id="table-page-size-label">
                  Rows per page
                </span>
                <hlm-select
                  [value]="pageSizeChoice()"
                  [itemToString]="pageSizeLabel"
                  (valueChange)="setPageSize($any($event))">
                  <hlm-select-trigger
                    buttonId="table-page-size"
                    class="h-8 w-20"
                    data-cy="table-page-size"
                    aria-labelledby="table-page-size-label">
                    <hlm-select-value />
                  </hlm-select-trigger>
                  <hlm-select-content *hlmSelectPortal>
                    @for (size of pageSizes; track size) {
                      <hlm-select-item [value]="size">
                        {{ pageSizeLabel(size) }}
                      </hlm-select-item>
                    }
                  </hlm-select-content>
                </hlm-select>
              </div>
            }
            @if (pageCount() > 1 || table().edgePageButtons) {
              <span class="text-muted-foreground text-xs">
                Page {{ currentPage() + 1 }} of {{ pageCount() }}
              </span>
              <div class="flex items-center gap-2">
                @if (table().edgePageButtons) {
                  <button
                    hlmBtn
                    size="icon"
                    variant="outline"
                    aria-label="First page"
                    data-cy="table-first-page"
                    [disabled]="currentPage() === 0"
                    (click)="page.set(0)">
                    <ng-icon hlm name="lucideChevronsLeft" aria-hidden="true" />
                  </button>
                }
                <button
                  hlmBtn
                  size="icon"
                  variant="outline"
                  aria-label="Previous page"
                  data-cy="table-prev-page"
                  [disabled]="currentPage() === 0"
                  (click)="page.set(currentPage() - 1)">
                  <ng-icon hlm name="lucideChevronLeft" aria-hidden="true" />
                </button>
                <button
                  hlmBtn
                  size="icon"
                  variant="outline"
                  aria-label="Next page"
                  data-cy="table-next-page"
                  [disabled]="currentPage() >= pageCount() - 1"
                  (click)="page.set(currentPage() + 1)">
                  <ng-icon hlm name="lucideChevronRight" aria-hidden="true" />
                </button>
                @if (table().edgePageButtons) {
                  <button
                    hlmBtn
                    size="icon"
                    variant="outline"
                    aria-label="Last page"
                    data-cy="table-last-page"
                    [disabled]="currentPage() >= pageCount() - 1"
                    (click)="page.set(pageCount() - 1)">
                    <ng-icon
                      hlm
                      name="lucideChevronsRight"
                      aria-hidden="true" />
                  </button>
                }
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class TablePreview {
  private readonly _runner = inject(WorkflowRunner);
  private readonly _data = inject(ApiDataService);
  private readonly _forms = inject(FormStateService);
  private readonly _document = inject(DOCUMENT);
  private readonly _variables = injectPageVariables();

  table = input.required<TableConfig>();

  protected readonly pageSizes = PAGE_SIZES;
  protected readonly searchTerm = signal('');
  /** Per-column filter text, by column id. */
  protected readonly filters = signal<Record<string, string>>({});
  protected readonly sort = signal<SortState | null>(null);
  protected readonly page = signal(0);
  /** Columns the user hid with the Columns menu, by column id. */
  protected readonly hiddenByUser = signal<Record<string, boolean>>({});
  /** The rows-per-page the user picked; null = the table's own. */
  private readonly _pageSizePick = signal<number | null>(null);
  /** Chosen values per facet filter, by filter id. */
  private readonly _facetSelections = signal<Record<string, string[]>>({});

  /** What the table was opened for (a dialog's row), if anything. */
  private readonly _context = computed(() => this._variables?.() ?? {});

  private readonly _apiEntry = computed(() =>
    this.table().dataSourceType === 'api'
      ? this._data.entry(this.table().endpointId, this._context())
      : undefined,
  );

  protected readonly apiState = computed(() => this._apiEntry()?.status);

  /** The rows found in the response, at the table's rows path. */
  private readonly _apiRows = computed<Row[] | null>(() => {
    const entry = this._apiEntry();
    if (!entry || entry.data === null || entry.data === undefined) return null;
    const found = getByPath(entry.data, this.table().rowsPath);
    return Array.isArray(found)
      ? found.filter(
          (row): row is Row =>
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

  private readonly _rows = computed<Row[]>(() => {
    const table = this.table();
    if (table.dataSourceType === 'api') return this._apiRows() ?? [];
    return table.dataSourceType === 'fake'
      ? generateFakeRows(table.columns)
      : table.staticData;
  });

  constructor() {
    effect(() => {
      const table = this.table();
      const context = this._context();
      this._data.epoch(); // load again after the data was cleared
      if (table.dataSourceType === 'api' && table.endpointId) {
        const id = table.endpointId;
        untracked(() => this._data.load(id, false, context));
      }
    });

    // a new set of rows (a refresh) is not the rows that were ticked
    effect(() => {
      this._rows();
      untracked(() => this._selected.set(new Set()));
    });

    // load again every N seconds, while the page is in view
    effect(onCleanup => {
      const table = this.table();
      const seconds = table.refreshSeconds ?? 0;
      if (table.dataSourceType !== 'api' || !table.endpointId || seconds <= 0) {
        return;
      }
      const timer = setInterval(
        () => {
          if (!this._document.hidden) this.refresh();
        },
        Math.max(seconds, MIN_REFRESH_SECONDS) * 1000,
      );
      onCleanup(() => clearInterval(timer));
    });
  }

  protected refresh(): void {
    const id = this.table().endpointId;
    if (id) this._data.load(id, true, this._context());
  }

  /** Load again when the user comes back to the window (if the table asks for it). */
  protected onWindowFocus(): void {
    if (this.table().refreshOnFocus) this.refresh();
  }

  // ------------------------------------------------------------ toolbar

  protected readonly toolbarActions = computed(
    () => this.table().toolbarActions ?? [],
  );

  protected readonly hasToolbar = computed(
    () =>
      this.table().searchable ||
      this.table().columnMenu ||
      this.toolbarActions().length > 0 ||
      (this.table().filters ?? []).length > 0,
  );

  /** Columns the Columns menu can switch (not the ones the app itself hides). */
  protected readonly menuColumns = computed(() =>
    this.table().columns.filter(column => !column.hidden),
  );

  /** Hidden columns keep their data but take no part in the table. */
  protected readonly visibleColumns = computed(() =>
    this.table().columns.filter(
      column => !column.hidden && !this.hiddenByUser()[column.id],
    ),
  );

  protected toggleColumn(columnId: string): void {
    this.hiddenByUser.update(h => ({ ...h, [columnId]: !h[columnId] }));
  }

  protected runToolbarAction(action: TableToolbarAction): void {
    if (action.workflowId) {
      this._runner.runById(action.workflowId, {
        ...this._context(),
        'selection.count': String(this.selectedCount()),
      });
    }
  }

  // ------------------------------------------------------------- facets

  /** The facet filters that point at a column, with their choices. */
  protected readonly facets = computed(() => {
    const table = this.table();
    return (table.filters ?? []).flatMap(filter => {
      const column = table.columns.find(c => c.key === filter.columnKey);
      if (!column) return [];
      const seen = new Set<string>(Object.keys(column.badgeMap ?? {}));
      for (const row of this._rows()) {
        const value = cellRaw(row, column);
        if (value !== '') seen.add(value);
      }
      const options: FacetOption[] = [...seen].map(value => ({
        value,
        count: this._rows().filter(row => cellRaw(row, column) === value)
          .length,
        icon: column.badgeIcons?.[value] ?? '',
        variant: column.badgeMap?.[value] ?? 'outline',
      }));
      return [
        {
          filter,
          column,
          options,
          selected: this._facetSelections()[filter.id] ?? [],
        },
      ];
    });
  });

  protected readonly anyFacetSelected = computed(() =>
    this.facets().some(f => f.selected.length > 0),
  );

  protected toggleFacet(filter: TableFilter, value: string): void {
    const current = this._facetSelections()[filter.id] ?? [];
    const next = current.includes(value)
      ? current.filter(v => v !== value)
      : [...current, value];
    this._facetSelections.update(s => ({ ...s, [filter.id]: next }));
    this.page.set(0);
    this._applyServerFilter(filter, next);
  }

  protected resetFacets(): void {
    for (const { filter } of this.facets()) {
      this._applyServerFilter(filter, []);
    }
    this._facetSelections.set({});
    this.page.set(0);
  }

  /** A server filter hands its choice to the endpoint (as `${param}`) and loads again. */
  private _applyServerFilter(filter: TableFilter, values: string[]): void {
    if (filter.mode !== 'server' || !filter.param.trim()) return;
    this._forms.set(filter.param.trim(), values.join(','));
    this.refresh();
  }

  // --------------------------------------------------------------- rows

  private readonly _facetedRows = computed(() => {
    const active = this.facets().filter(
      f => f.filter.mode === 'client' && f.selected.length > 0,
    );
    if (active.length === 0) return this._rows();
    return this._rows().filter(row =>
      active.every(f => f.selected.includes(cellRaw(row, f.column))),
    );
  });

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
    const rows = this._facetedRows();
    if (!searching && active.length === 0) return rows;

    return rows.filter(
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

  protected readonly totalCount = computed(() => this._rows().length);
  protected readonly filteredCount = computed(() => this._sortedRows().length);

  // ------------------------------------------------------------- paging

  /** The rows per page in use: the user's pick, else the table's; 0 = all of them. */
  private readonly _pageSize = computed(() => {
    const pick = this._pageSizePick();
    if (pick === ALL_ROWS) return 0;
    return pick ?? this.table().pageSize ?? 10;
  });

  protected readonly pageSizeChoice = computed(
    () => this._pageSizePick() ?? (this.table().pageSize || 10),
  );

  protected readonly pageSizeLabel = (size: number) =>
    size === ALL_ROWS ? 'All' : String(size);

  protected setPageSize(size: number): void {
    this._pageSizePick.set(size);
    this.page.set(0);
  }

  private readonly _paged = computed(
    () => this.table().paginated && this._pageSize() > 0,
  );

  protected readonly pageCount = computed(() =>
    this._paged()
      ? Math.max(1, Math.ceil(this._sortedRows().length / this._pageSize()))
      : 1,
  );

  protected readonly currentPage = computed(() =>
    Math.min(this.page(), this.pageCount() - 1),
  );

  protected readonly pagedRows = computed(() => {
    const rows = this._sortedRows();
    if (!this._paged()) return rows;

    const size = this._pageSize();
    const start = this.currentPage() * size;
    return rows.slice(start, start + size);
  });

  protected readonly showFooter = computed(() => {
    const t = this.table();
    return (
      (t.paginated &&
        (this.pageCount() > 1 ||
          !!t.pageSizeSelector ||
          !!t.edgePageButtons)) ||
      !!t.rowCount ||
      !!t.selectable
    );
  });

  // ---------------------------------------------------------- selection

  /** The rows ticked in the checkbox column. */
  private readonly _selected = signal<ReadonlySet<Row>>(new Set());

  /** Selected rows that are still in the table (a filter can hide some). */
  protected readonly selectedCount = computed(
    () => this._sortedRows().filter(row => this._selected().has(row)).length,
  );

  protected readonly allOnPageSelected = computed(() => {
    const rows = this.pagedRows();
    return rows.length > 0 && rows.every(row => this._selected().has(row));
  });

  protected isSelected(row: Row): boolean {
    return this._selected().has(row);
  }

  protected selectRow(row: Row, on: boolean): void {
    this._selected.update(set => {
      const next = new Set(set);
      if (on) next.add(row);
      else next.delete(row);
      return next;
    });
  }

  /** Ticks or unticks every row on the page being shown. */
  protected selectPage(on: boolean): void {
    this._selected.update(set => {
      const next = new Set(set);
      for (const row of this.pagedRows()) {
        if (on) next.add(row);
        else next.delete(row);
      }
      return next;
    });
  }

  // -------------------------------------------------------------- cells

  protected cellValue(row: Row, column: TableColumn): string {
    return cellText(row, column);
  }

  protected raw(row: Row, column: TableColumn): string {
    return cellRaw(row, column);
  }

  protected badgeVariant(row: Row, column: TableColumn): string {
    return column.badgeMap?.[cellRaw(row, column)] ?? 'outline';
  }

  protected badgeIcon(row: Row, column: TableColumn): string {
    return column.badgeIcons?.[cellRaw(row, column)] ?? '';
  }

  protected copy(row: Row, column: TableColumn): void {
    navigator.clipboard
      .writeText(cellRaw(row, column))
      .then(() => toast.success('Copied to clipboard'))
      .catch(() => toast.error('Could not copy'));
  }

  protected linkHref(row: Row, column: TableColumn): string | null {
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

  protected runRowAction(workflowId: string | null, row: Row): void {
    if (workflowId) {
      this._runner.runById(workflowId, {
        ...this._context(),
        ...rowVariables(row),
      });
    }
  }
}
