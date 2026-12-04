import {
  Component,
  computed,
  inject,
  linkedSignal,
  untracked,
} from '@angular/core';
import {
  form,
  FormField,
  submit,
  validateStandardSchema,
} from '@angular/forms/signals';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmCheckboxImports } from '@neotic/helm/checkbox';
import { HlmFieldImports } from '@neotic/helm/field';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmLabelImports } from '@neotic/helm/label';
import { HlmSelectImports } from '@neotic/helm/select';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChevronDown,
  lucideChevronUp,
  lucidePlus,
  lucideTrash2,
} from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import {
  TableColumnType,
  tableColumnTypeSchema,
  TableDataSourceType,
  tableDataSourceTypeSchema,
  TableMetadata,
  tableMetadataSchema,
} from '../../../../shared/models/table.schema';
import { ApiDataService } from '../../../../shared/services/api-data-service';
import { ApisService } from '../../../../shared/services/apis-service';
import { TablesService } from '../../../../shared/services/tables-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import { TablePreview } from '../../../../shared/ui/table-preview/table-preview';
import { getByPath } from '../../../../shared/utils/api-call';
import { TableAdvancedSettings } from '../../ui/table-advanced-settings/table-advanced-settings';

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function dataSourceName(value: TableDataSourceType): string {
  return value === 'api' ? 'API' : capitalize(value);
}

const DATA_SOURCES: { value: TableDataSourceType; label: string }[] =
  tableDataSourceTypeSchema.options.map(value => ({
    value,
    label: dataSourceName(value),
  }));

const COLUMN_TYPES: { value: TableColumnType; label: string }[] =
  tableColumnTypeSchema.options.map(value => ({
    value,
    label: capitalize(value),
  }));

const EMPTY_TABLE: TableMetadata = { name: '' };

@Component({
  imports: [
    FormField,
    HlmButtonImports,
    HlmCheckboxImports,
    HlmFieldImports,
    HlmInputImports,
    HlmLabelImports,
    HlmSelectImports,
    NgIcon,
    TableAdvancedSettings,
    TablePreview,
  ],
  providers: [
    provideIcons({
      lucideChevronDown,
      lucideChevronUp,
      lucidePlus,
      lucideTrash2,
    }),
  ],
  selector: 'app-table-detail',
  styles: ``,
  template: `
    <div class="flex h-full w-full flex-col">
      <div
        class="border-border flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
        <h2
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Table Settings
        </h2>
        @if (_tablesService.activeTable(); as table) {
          <span class="text-muted-foreground min-w-0 truncate text-xs">
            {{ table.name }}
          </span>
        }
      </div>

      @if (_tablesService.activeTable(); as table) {
        <div class="flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
          <form novalidate (submit)="save($event, table.id)">
            <div hlmField>
              <label hlmFieldLabel for="table-name">Name</label>
              <input
                hlmInput
                id="table-name"
                data-cy="setting-name"
                autocomplete="off"
                [formField]="tableForm.name" />
              @if (tableForm.name().touched()) {
                @for (error of tableForm.name().errors(); track error) {
                  <hlm-field-error class="text-xs">
                    {{ error.message }}
                  </hlm-field-error>
                }
              }
            </div>

            <div class="mt-3 flex justify-end gap-2">
              <button
                hlmBtn
                type="button"
                variant="outline"
                [disabled]="!isChanged()"
                (click)="reset()">
                Reset
              </button>
              <button hlmBtn type="submit" [disabled]="!isChanged()">
                Save
              </button>
            </div>
          </form>

          <div class="mt-5 flex flex-col gap-3 border-t pt-3">
            <div hlmField>
              <label hlmFieldLabel for="table-data-source">Data Source</label>
              <hlm-select
                [value]="table.dataSourceType"
                [itemToString]="dataSourceLabel"
                (valueChange)="
                  _tablesService.updateTable(table.id, {
                    dataSourceType: $any($event),
                  })
                ">
                <hlm-select-trigger buttonId="table-data-source" class="w-full">
                  <hlm-select-value />
                </hlm-select-trigger>
                <hlm-select-content *hlmSelectPortal>
                  @for (option of dataSources; track option.value) {
                    <hlm-select-item [value]="option.value">
                      {{ option.label }}
                    </hlm-select-item>
                  }
                </hlm-select-content>
              </hlm-select>
            </div>

            @if (table.dataSourceType === 'api') {
              <div hlmField>
                <label hlmFieldLabel for="table-endpoint">Endpoint</label>
                <hlm-select
                  [value]="table.endpointId ?? ''"
                  [itemToString]="endpointLabel"
                  (valueChange)="
                    _tablesService.updateTable(table.id, {
                      endpointId: $event || null,
                    })
                  ">
                  <hlm-select-trigger
                    buttonId="table-endpoint"
                    data-cy="setting-table-endpoint"
                    class="w-full">
                    <hlm-select-value placeholder="None" />
                  </hlm-select-trigger>
                  <hlm-select-content *hlmSelectPortal>
                    <hlm-select-item value="">None</hlm-select-item>
                    @for (api of _apisService.apis(); track api.id) {
                      <hlm-select-item [value]="api.id">
                        {{ api.name }}
                      </hlm-select-item>
                    }
                  </hlm-select-content>
                </hlm-select>
              </div>
              <div hlmField>
                <label hlmFieldLabel for="table-rows-path">Rows path</label>
                <input
                  hlmInput
                  id="table-rows-path"
                  data-cy="setting-rowsPath"
                  autocomplete="off"
                  placeholder="e.g. data.items (empty: the response itself)"
                  [value]="table.rowsPath"
                  (input)="
                    _tablesService.updateTable(table.id, {
                      rowsPath: $any($event.target).value,
                    })
                  " />
              </div>
              <button
                hlmBtn
                type="button"
                size="sm"
                variant="outline"
                class="self-start"
                data-cy="generate-columns"
                [disabled]="!table.endpointId"
                (click)="generateColumns(table.id)">
                Generate columns from the response
              </button>
            }

            <div class="flex items-center gap-3">
              <hlm-checkbox
                inputId="table-searchable"
                [checked]="table.searchable"
                (checkedChange)="
                  _tablesService.updateTable(table.id, { searchable: $event })
                " />
              <label hlmLabel for="table-searchable">Searchable</label>
            </div>

            <div class="flex items-center gap-3">
              <hlm-checkbox
                inputId="table-paginated"
                [checked]="table.paginated"
                (checkedChange)="
                  _tablesService.updateTable(table.id, { paginated: $event })
                " />
              <label hlmLabel for="table-paginated">Paginated</label>
            </div>

            @if (table.paginated) {
              <div hlmField>
                <label hlmFieldLabel for="table-page-size">Page Size</label>
                <input
                  hlmInput
                  type="number"
                  id="table-page-size"
                  data-cy="setting-pageSize"
                  [value]="table.pageSize"
                  (input)="
                    _tablesService.updateTable(table.id, {
                      pageSize: $any($event.target).valueAsNumber || 10,
                    })
                  " />
              </div>
            }
          </div>

          <div
            class="border-border mt-5 flex items-center justify-between border-t pt-3">
            <span
              class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Columns
            </span>
            <button
              hlmBtn
              type="button"
              size="sm"
              variant="outline"
              data-cy="add-column"
              (click)="_tablesService.addColumn(table.id)">
              <ng-icon hlm name="lucidePlus" aria-hidden="true" />
              Add column
            </button>
          </div>

          <div class="mt-3 flex flex-col gap-2">
            @for (column of table.columns; track column.id; let i = $index) {
              <div class="bg-card flex flex-col gap-2 rounded-md border p-2">
                <div class="grid grid-cols-2 gap-2">
                  <input
                    hlmInput
                    placeholder="Key"
                    class="min-w-0 text-xs"
                    [value]="column.key"
                    (input)="
                      _tablesService.updateColumn(table.id, column.id, {
                        key: $any($event.target).value,
                      })
                    " />
                  <input
                    hlmInput
                    placeholder="Header"
                    class="min-w-0 text-xs"
                    [value]="column.header"
                    (input)="
                      _tablesService.updateColumn(table.id, column.id, {
                        header: $any($event.target).value,
                      })
                    " />
                </div>

                <div class="grid grid-cols-2 gap-2">
                  <hlm-select
                    [value]="column.type"
                    [itemToString]="columnTypeLabel"
                    (valueChange)="
                      _tablesService.updateColumn(table.id, column.id, {
                        type: $any($event),
                      })
                    "
                    class="min-w-0">
                    <hlm-select-trigger
                      [buttonId]="'column-type-' + column.id"
                      class="w-full">
                      <hlm-select-value />
                    </hlm-select-trigger>
                    <hlm-select-content *hlmSelectPortal>
                      @for (option of columnTypes; track option.value) {
                        <hlm-select-item [value]="option.value">
                          {{ option.label }}
                        </hlm-select-item>
                      }
                    </hlm-select-content>
                  </hlm-select>
                  <input
                    hlmInput
                    placeholder="Width (120px)"
                    class="min-w-0 text-xs"
                    [attr.aria-label]="'Width of column ' + (i + 1)"
                    [attr.data-cy]="'column-width-' + column.id"
                    [value]="column.width"
                    (input)="
                      _tablesService.updateColumn(table.id, column.id, {
                        width: $any($event.target).value,
                      })
                    " />
                </div>

                <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <div class="flex items-center gap-1.5">
                    <hlm-checkbox
                      [inputId]="'column-sortable-' + column.id"
                      [checked]="column.sortable"
                      (checkedChange)="
                        _tablesService.updateColumn(table.id, column.id, {
                          sortable: $event,
                        })
                      " />
                    <label
                      hlmLabel
                      [for]="'column-sortable-' + column.id"
                      class="text-xs">
                      Sortable
                    </label>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <hlm-checkbox
                      [inputId]="'column-filterable-' + column.id"
                      [checked]="column.filterable"
                      (checkedChange)="
                        _tablesService.updateColumn(table.id, column.id, {
                          filterable: $event,
                        })
                      " />
                    <label
                      hlmLabel
                      [for]="'column-filterable-' + column.id"
                      class="text-xs">
                      Filterable
                    </label>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <hlm-checkbox
                      [inputId]="'column-hidden-' + column.id"
                      [checked]="column.hidden"
                      (checkedChange)="
                        _tablesService.updateColumn(table.id, column.id, {
                          hidden: $event,
                        })
                      " />
                    <label
                      hlmLabel
                      [for]="'column-hidden-' + column.id"
                      class="text-xs">
                      Hidden
                    </label>
                  </div>
                  <div class="ms-auto flex gap-1">
                    <button
                      hlmBtn
                      variant="ghost"
                      size="icon"
                      class="size-7"
                      [attr.data-cy]="'move-column-up-' + column.id"
                      [disabled]="i === 0"
                      [attr.aria-label]="'Move column ' + (i + 1) + ' up'"
                      (click)="
                        _tablesService.moveColumnUp(table.id, column.id)
                      ">
                      <ng-icon hlm name="lucideChevronUp" aria-hidden="true" />
                    </button>
                    <button
                      hlmBtn
                      variant="ghost"
                      size="icon"
                      class="size-7"
                      [attr.data-cy]="'move-column-down-' + column.id"
                      [disabled]="i === table.columns.length - 1"
                      [attr.aria-label]="'Move column ' + (i + 1) + ' down'"
                      (click)="
                        _tablesService.moveColumnDown(table.id, column.id)
                      ">
                      <ng-icon
                        hlm
                        name="lucideChevronDown"
                        aria-hidden="true" />
                    </button>
                    <button
                      hlmBtn
                      variant="ghost"
                      size="icon"
                      class="text-muted-foreground hover:text-destructive size-7"
                      data-cy="remove-column"
                      [attr.aria-label]="'Remove column ' + (i + 1)"
                      (click)="
                        _tablesService.removeColumn(table.id, column.id)
                      ">
                      <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                @if (column.type === 'link') {
                  <div class="flex flex-col gap-1">
                    <input
                      hlmInput
                      placeholder="https://example.com/users/{{
                        '{{'
                      }}id{{ '}}' }}"
                      class="w-full text-xs"
                      [attr.aria-label]="'Link template of column ' + (i + 1)"
                      [aria-describedby]="'link-hint-' + column.id"
                      [attr.data-cy]="'column-link-template-' + column.id"
                      [value]="column.linkTemplate"
                      (input)="
                        _tablesService.updateColumn(table.id, column.id, {
                          linkTemplate: $any($event.target).value,
                        })
                      " />
                    <p
                      class="text-muted-foreground text-xs"
                      [id]="'link-hint-' + column.id">
                      Use {{ '{{' }}key{{ '}}' }} for a value from the row.
                      Leave empty to use the cell's own value as the link.
                    </p>
                  </div>
                }
              </div>
            }
          </div>

          <div
            class="border-border mt-5 flex items-center justify-between border-t pt-3">
            <span
              class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Row Actions
            </span>
            <button
              hlmBtn
              type="button"
              size="sm"
              variant="outline"
              data-cy="add-row-action"
              (click)="_tablesService.addRowAction(table.id)">
              <ng-icon hlm name="lucidePlus" aria-hidden="true" />
              Add action
            </button>
          </div>

          <div class="mt-3 flex flex-col gap-2">
            @for (action of table.rowActions; track action.id) {
              <div
                class="bg-card flex items-center gap-2 rounded-md border p-2">
                <input
                  hlmInput
                  placeholder="Label"
                  class="w-28 text-xs"
                  [value]="action.label"
                  (input)="
                    _tablesService.updateRowAction(table.id, action.id, {
                      label: $any($event.target).value,
                    })
                  " />
                <hlm-select
                  [value]="action.workflowId ?? ''"
                  [itemToString]="workflowLabel"
                  (valueChange)="
                    _tablesService.updateRowAction(table.id, action.id, {
                      workflowId: $event || null,
                    })
                  "
                  class="min-w-0 flex-1">
                  <hlm-select-trigger
                    [buttonId]="'row-action-workflow-' + action.id"
                    [attr.data-cy]="'row-action-workflow-' + action.id"
                    class="w-full">
                    <hlm-select-value class="truncate" />
                  </hlm-select-trigger>
                  <hlm-select-content *hlmSelectPortal>
                    <hlm-select-item value="">None</hlm-select-item>
                    @for (
                      workflow of _workflowsService.workflows();
                      track workflow.id
                    ) {
                      <hlm-select-item [value]="workflow.id">
                        {{ workflow.name }}
                      </hlm-select-item>
                    }
                  </hlm-select-content>
                </hlm-select>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="text-muted-foreground hover:text-destructive size-7"
                  data-cy="remove-row-action"
                  [attr.aria-label]="'Remove action ' + action.label"
                  (click)="_tablesService.removeRowAction(table.id, action.id)">
                  <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
                </button>
              </div>
            }
          </div>

          <app-table-advanced-settings [table]="table" />

          <div class="border-border mt-5 border-t pt-3">
            <span
              class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Preview
            </span>
            <div class="mt-2">
              <app-table-preview [table]="table" />
            </div>
          </div>
        </div>
      } @else {
        <div
          class="text-muted-foreground flex flex-1 items-center justify-center p-3 text-center text-xs">
          Select a table to edit its settings.
        </div>
      }
    </div>
  `,
})
export default class TableDetail {
  protected readonly _tablesService = inject(TablesService);
  protected readonly _workflowsService = inject(WorkflowsService);
  protected readonly _apisService = inject(ApisService);
  private readonly _data = inject(ApiDataService);

  protected readonly dataSources = DATA_SOURCES;
  protected readonly columnTypes = COLUMN_TYPES;

  // last saved name for the selected table
  private readonly _saved = computed<TableMetadata>(() => {
    const table = this._tablesService.activeTable();
    if (!table) return EMPTY_TABLE;
    return { name: table.name };
  });

  // reset the form only when the selected table changes, not on every save
  protected readonly model = linkedSignal<string | undefined, TableMetadata>({
    source: () => this._tablesService.activeTable()?.id,
    computation: () => untracked(() => this._saved()),
  });

  protected readonly isChanged = computed(
    () => this.model().name !== this._saved().name,
  );

  protected readonly tableForm = form(this.model, path => {
    validateStandardSchema(path, tableMetadataSchema);
  });

  protected readonly dataSourceLabel = dataSourceName;
  protected readonly endpointLabel = (id: string) =>
    id
      ? (this._apisService.apis().find(a => a.id === id)?.name ?? 'None')
      : 'None';
  protected readonly columnTypeLabel = (value: TableColumnType) =>
    capitalize(value);
  protected readonly workflowLabel = (id: string) => {
    if (!id) return 'None';
    return (
      this._workflowsService.workflows().find(w => w.id === id)?.name ?? 'None'
    );
  };

  protected async save(event: Event, tableId: string): Promise<void> {
    event.preventDefault();

    await submit(this.tableForm, async () => {
      const data = tableMetadataSchema.parse(this.model());
      this._tablesService.updateTable(tableId, data);
      this.tableForm().reset(data);
      toast.success('Table saved');
      return undefined;
    });
  }

  /** Adds a column for each field of the first row the endpoint returns. */
  protected async generateColumns(tableId: string): Promise<void> {
    const table = this._tablesService.tables().find(t => t.id === tableId);
    if (!table?.endpointId) return;

    await this._data.load(table.endpointId);
    const entry = this._data.entry(table.endpointId);
    const rows = getByPath(entry?.data, table.rowsPath);
    const first: unknown = Array.isArray(rows) ? rows[0] : undefined;

    if (entry?.status === 'error') {
      toast.error('Could not load the response', {
        description: entry.error ?? '',
      });
      return;
    }
    if (first === null || typeof first !== 'object' || Array.isArray(first)) {
      toast.error('No rows found', {
        description: 'Check the rows path, or add a mock response with a list.',
      });
      return;
    }

    const added = this._tablesService.addColumns(
      tableId,
      Object.entries(first)
        .filter(([, value]) => value === null || typeof value !== 'object')
        .map(([key, value]) => ({
          key,
          header: key
            .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
            .replace(/[_-]+/g, ' ')
            .replace(/^./, c => c.toUpperCase()),
          type:
            typeof value === 'number'
              ? ('number' as const)
              : typeof value === 'boolean'
                ? ('boolean' as const)
                : ('text' as const),
        })),
    );
    toast.success(
      added === 0
        ? 'Every field already has a column'
        : `Added ${added} column${added === 1 ? '' : 's'}`,
    );
  }

  protected reset(): void {
    this.tableForm().reset(this._saved());
  }
}
