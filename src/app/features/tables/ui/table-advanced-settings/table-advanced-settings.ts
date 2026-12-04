import { Component, inject, input } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmCheckboxImports } from '@neotic/helm/checkbox';
import { HlmFieldImports } from '@neotic/helm/field';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmLabelImports } from '@neotic/helm/label';
import { HlmSelectImports } from '@neotic/helm/select';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideTrash2 } from '@ng-icons/lucide';
import { APP_ICON_OPTIONS } from '../../../../shared/models/app-icons';
import {
  BADGE_VARIANT_NAMES,
  ColumnFormat,
  columnFormatSchema,
  TableColumn,
  TableConfig,
} from '../../../../shared/models/table.schema';
import { TablesService } from '../../../../shared/services/tables-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import { MIN_REFRESH_SECONDS } from '../../../../shared/ui/table-preview/table-preview';

const FORMAT_LABELS: Record<ColumnFormat, string> = {
  none: 'As is',
  currency: 'Currency',
  number: 'Number',
  percent: 'Percent',
  date: 'Date',
  datetime: 'Date and time',
};

const FORMATS = columnFormatSchema.options.map(value => ({
  value,
  label: FORMAT_LABELS[value],
}));

const DATE_STYLES = ['short', 'medium', 'long'] as const;

/**
 * The table settings beyond the basics: what the toolbar and footer offer,
 * buttons above the table, filters, how values are written, badges, copy
 * buttons, row-action icons and automatic refresh.
 */
@Component({
  imports: [
    HlmButtonImports,
    HlmCheckboxImports,
    HlmFieldImports,
    HlmInputImports,
    HlmLabelImports,
    HlmSelectImports,
    NgIcon,
  ],
  providers: [provideIcons({ lucidePlus, lucideTrash2 })],
  selector: 'app-table-advanced-settings',
  styles: ``,
  template: `
    <div class="mt-5 flex flex-col gap-3 border-t pt-3" data-cy="table-display">
      <span
        class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
        Toolbar and footer
      </span>
      @for (option of displayOptions; track option.key) {
        <div class="flex items-center gap-3">
          <hlm-checkbox
            [inputId]="'table-opt-' + option.key"
            [attr.data-cy]="'setting-' + option.key"
            [checked]="!!table()[option.key]"
            (checkedChange)="setOption(option.key, $event)" />
          <label hlmLabel [for]="'table-opt-' + option.key">
            {{ option.label }}
          </label>
        </div>
      }
      @if (table().rowActions.length > 0) {
        <div hlmField>
          <label hlmFieldLabel for="table-row-action-style">Row actions</label>
          <hlm-select
            [value]="table().rowActionStyle ?? 'buttons'"
            [itemToString]="rowActionStyleLabel"
            (valueChange)="update({ rowActionStyle: $any($event) })">
            <hlm-select-trigger
              buttonId="table-row-action-style"
              data-cy="setting-rowActionStyle"
              class="w-full">
              <hlm-select-value />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal>
              <hlm-select-item value="buttons">
                Buttons in the row
              </hlm-select-item>
              <hlm-select-item value="menu">A ⋯ menu</hlm-select-item>
            </hlm-select-content>
          </hlm-select>
        </div>
        @for (action of table().rowActions; track action.id) {
          <div hlmField>
            <label hlmFieldLabel [for]="'row-action-icon-' + action.id">
              Icon of “{{ action.label }}”
            </label>
            <hlm-select
              [value]="action.icon ?? ''"
              [itemToString]="iconLabel"
              (valueChange)="
                _tables.updateRowAction(table().id, action.id, {
                  icon: $event || undefined,
                })
              ">
              <hlm-select-trigger
                [buttonId]="'row-action-icon-' + action.id"
                [attr.data-cy]="'row-action-icon-' + action.id"
                class="w-full">
                <hlm-select-value placeholder="None" />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal class="max-h-60">
                <hlm-select-item value="">None</hlm-select-item>
                @for (icon of icons; track icon.name) {
                  <hlm-select-item [value]="icon.name">
                    {{ icon.label }}
                  </hlm-select-item>
                }
              </hlm-select-content>
            </hlm-select>
          </div>
        }
      }
    </div>

    @if (table().dataSourceType === 'api') {
      <div
        class="mt-5 flex flex-col gap-3 border-t pt-3"
        data-cy="table-refresh-settings">
        <span
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Refresh by itself
        </span>
        <div class="flex items-center gap-3">
          <hlm-checkbox
            inputId="table-refresh-focus"
            data-cy="setting-refreshOnFocus"
            [checked]="!!table().refreshOnFocus"
            (checkedChange)="update({ refreshOnFocus: $event })" />
          <label hlmLabel for="table-refresh-focus">
            When the window is focused again
          </label>
        </div>
        <div hlmField>
          <label hlmFieldLabel for="table-refresh-seconds">
            Every (seconds, at least {{ minRefresh }}; empty = never)
          </label>
          <input
            hlmInput
            type="number"
            min="0"
            id="table-refresh-seconds"
            data-cy="setting-refreshSeconds"
            [value]="table().refreshSeconds || ''"
            (input)="setRefreshSeconds($any($event.target).valueAsNumber)" />
        </div>
      </div>
    }

    <div
      class="mt-5 flex flex-col gap-2 border-t pt-3"
      data-cy="table-toolbar-actions">
      <div class="flex items-center justify-between">
        <span
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Buttons above the table
        </span>
        <button
          hlmBtn
          type="button"
          size="sm"
          variant="outline"
          data-cy="add-toolbar-action"
          (click)="_tables.addToolbarAction(table().id)">
          <ng-icon hlm name="lucidePlus" aria-hidden="true" />
          Add button
        </button>
      </div>
      @for (action of table().toolbarActions ?? []; track action.id) {
        <div
          class="bg-card flex flex-wrap items-center gap-2 rounded-md border p-2">
          <input
            hlmInput
            placeholder="Label"
            aria-label="Button label"
            class="w-28 text-xs"
            [attr.data-cy]="'toolbar-action-label-' + action.id"
            [value]="action.label"
            (input)="
              _tables.updateToolbarAction(table().id, action.id, {
                label: $any($event.target).value,
              })
            " />
          <hlm-select
            [value]="action.icon ?? ''"
            [itemToString]="iconLabel"
            (valueChange)="
              _tables.updateToolbarAction(table().id, action.id, {
                icon: $event || undefined,
              })
            ">
            <hlm-select-trigger
              [attr.data-cy]="'toolbar-action-icon-' + action.id"
              aria-label="Button icon"
              class="w-28">
              <hlm-select-value placeholder="No icon" />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal class="max-h-60">
              <hlm-select-item value="">No icon</hlm-select-item>
              @for (icon of icons; track icon.name) {
                <hlm-select-item [value]="icon.name">
                  {{ icon.label }}
                </hlm-select-item>
              }
            </hlm-select-content>
          </hlm-select>
          <hlm-select
            [value]="action.workflowId ?? ''"
            [itemToString]="workflowLabel"
            (valueChange)="
              _tables.updateToolbarAction(table().id, action.id, {
                workflowId: $event || null,
              })
            ">
            <hlm-select-trigger
              [attr.data-cy]="'toolbar-action-workflow-' + action.id"
              aria-label="Workflow to run"
              class="w-36">
              <hlm-select-value placeholder="Workflow" />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal>
              <hlm-select-item value="">None</hlm-select-item>
              @for (workflow of _workflows.workflows(); track workflow.id) {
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
            class="text-muted-foreground hover:text-destructive ms-auto size-7"
            [attr.data-cy]="'remove-toolbar-action-' + action.id"
            [attr.aria-label]="'Remove button ' + action.label"
            (click)="_tables.removeToolbarAction(table().id, action.id)">
            <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
          </button>
        </div>
      }
    </div>

    <div class="mt-5 flex flex-col gap-2 border-t pt-3" data-cy="table-filters">
      <div class="flex items-center justify-between">
        <span
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Filters above the table
        </span>
        <button
          hlmBtn
          type="button"
          size="sm"
          variant="outline"
          data-cy="add-filter"
          (click)="_tables.addFilter(table().id)">
          <ng-icon hlm name="lucidePlus" aria-hidden="true" />
          Add filter
        </button>
      </div>
      @for (filter of table().filters ?? []; track filter.id) {
        <div
          class="bg-card flex flex-wrap items-center gap-2 rounded-md border p-2">
          <input
            hlmInput
            placeholder="Label"
            aria-label="Filter label"
            class="w-24 text-xs"
            [attr.data-cy]="'filter-label-' + filter.id"
            [value]="filter.label"
            (input)="
              _tables.updateFilter(table().id, filter.id, {
                label: $any($event.target).value,
              })
            " />
          <hlm-select
            [value]="filter.columnKey"
            [itemToString]="columnLabel"
            (valueChange)="
              _tables.updateFilter(table().id, filter.id, {
                columnKey: $event ?? '',
              })
            ">
            <hlm-select-trigger
              [attr.data-cy]="'filter-column-' + filter.id"
              aria-label="Column to filter"
              class="w-32">
              <hlm-select-value placeholder="Column" />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal>
              @for (column of table().columns; track column.id) {
                <hlm-select-item [value]="column.key">
                  {{ column.header }}
                </hlm-select-item>
              }
            </hlm-select-content>
          </hlm-select>
          <hlm-select
            [value]="filter.mode"
            [itemToString]="modeLabel"
            (valueChange)="
              _tables.updateFilter(table().id, filter.id, {
                mode: $any($event),
              })
            ">
            <hlm-select-trigger
              [attr.data-cy]="'filter-mode-' + filter.id"
              aria-label="Where to filter"
              class="w-32">
              <hlm-select-value />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal>
              <hlm-select-item value="client">In the table</hlm-select-item>
              <hlm-select-item value="server">On the server</hlm-select-item>
            </hlm-select-content>
          </hlm-select>
          @if (filter.mode === 'server') {
            <input
              hlmInput
              placeholder="Variable, e.g. status"
              aria-label="Variable the choice is stored in"
              class="w-36 text-xs"
              [attr.data-cy]="'filter-param-' + filter.id"
              [value]="filter.param"
              (input)="
                _tables.updateFilter(table().id, filter.id, {
                  param: $any($event.target).value,
                })
              " />
          }
          <button
            hlmBtn
            variant="ghost"
            size="icon"
            class="text-muted-foreground hover:text-destructive ms-auto size-7"
            [attr.data-cy]="'remove-filter-' + filter.id"
            [attr.aria-label]="'Remove filter ' + filter.label"
            (click)="_tables.removeFilter(table().id, filter.id)">
            <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
          </button>
        </div>
      }
      @if (hasServerFilter()) {
        <p class="text-muted-foreground text-xs">
          A server filter stores the choice in its variable. Add a query
          parameter to the endpoint with the value {{ '\${variable}' }} to send
          it.
        </p>
      }
    </div>

    @if (table().columns.length > 0) {
      <div
        class="mt-5 flex flex-col gap-2 border-t pt-3"
        data-cy="column-formats">
        <span
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          How values are written
        </span>
        @for (column of table().columns; track column.id) {
          <div class="bg-card flex flex-col gap-2 rounded-md border p-2">
            <div class="flex flex-wrap items-center gap-2">
              <span class="min-w-0 flex-1 truncate text-xs font-medium">
                {{ column.header }}
              </span>
              <hlm-select
                [value]="column.format ?? 'none'"
                [itemToString]="formatLabel"
                (valueChange)="
                  _tables.updateColumn(table().id, column.id, {
                    format: $any($event),
                  })
                ">
                <hlm-select-trigger
                  [attr.data-cy]="'column-format-' + column.id"
                  [attr.aria-label]="'Format of ' + column.header"
                  class="w-36">
                  <hlm-select-value />
                </hlm-select-trigger>
                <hlm-select-content *hlmSelectPortal>
                  @for (format of formats; track format.value) {
                    <hlm-select-item [value]="format.value">
                      {{ format.label }}
                    </hlm-select-item>
                  }
                </hlm-select-content>
              </hlm-select>
              <div class="flex items-center gap-1.5">
                <hlm-checkbox
                  [inputId]="'column-copyable-' + column.id"
                  [attr.data-cy]="'column-copyable-' + column.id"
                  [checked]="!!column.copyable"
                  (checkedChange)="
                    _tables.updateColumn(table().id, column.id, {
                      copyable: $event,
                    })
                  " />
                <label
                  hlmLabel
                  class="text-xs"
                  [for]="'column-copyable-' + column.id">
                  Copy button
                </label>
              </div>
            </div>

            @if (column.format === 'currency') {
              <input
                hlmInput
                placeholder="Currency code, e.g. ZAR"
                [attr.aria-label]="'Currency of ' + column.header"
                class="w-full text-xs"
                [attr.data-cy]="'column-currency-' + column.id"
                [value]="column.currency ?? ''"
                (input)="
                  _tables.updateColumn(table().id, column.id, {
                    currency: $any($event.target).value.toUpperCase(),
                  })
                " />
            }
            @if (column.format && column.format !== 'none') {
              <input
                hlmInput
                placeholder="Locale, e.g. en-ZA (empty = the browser's)"
                [attr.aria-label]="'Locale of ' + column.header"
                class="w-full text-xs"
                [attr.data-cy]="'column-locale-' + column.id"
                [value]="column.locale ?? ''"
                (input)="
                  _tables.updateColumn(table().id, column.id, {
                    locale: $any($event.target).value,
                  })
                " />
            }
            @if (column.format === 'date' || column.format === 'datetime') {
              <hlm-select
                [value]="column.dateStyle ?? 'medium'"
                (valueChange)="
                  _tables.updateColumn(table().id, column.id, {
                    dateStyle: $any($event),
                  })
                ">
                <hlm-select-trigger
                  [attr.data-cy]="'column-date-style-' + column.id"
                  [attr.aria-label]="'Date style of ' + column.header"
                  class="w-full">
                  <hlm-select-value />
                </hlm-select-trigger>
                <hlm-select-content *hlmSelectPortal>
                  @for (style of dateStyles; track style) {
                    <hlm-select-item [value]="style">
                      {{ style }}
                    </hlm-select-item>
                  }
                </hlm-select-content>
              </hlm-select>
            }

            @if (column.type === 'badge') {
              <div class="flex flex-col gap-1" data-cy="badge-editor">
                @for (entry of badgeEntries(column); track entry.value) {
                  <div class="flex items-center gap-1.5">
                    <span class="w-24 truncate text-xs">{{ entry.value }}</span>
                    <hlm-select
                      [value]="entry.variant"
                      (valueChange)="
                        _tables.setBadge(table().id, column.id, entry.value, {
                          variant: $any($event),
                          icon: entry.icon,
                        })
                      ">
                      <hlm-select-trigger
                        [attr.data-cy]="
                          'badge-variant-' + column.id + '-' + entry.value
                        "
                        [attr.aria-label]="'Colour of ' + entry.value"
                        class="w-28">
                        <hlm-select-value />
                      </hlm-select-trigger>
                      <hlm-select-content *hlmSelectPortal>
                        @for (variant of variants; track variant) {
                          <hlm-select-item [value]="variant">
                            {{ variant }}
                          </hlm-select-item>
                        }
                      </hlm-select-content>
                    </hlm-select>
                    <hlm-select
                      [value]="entry.icon"
                      [itemToString]="iconLabel"
                      (valueChange)="
                        _tables.setBadge(table().id, column.id, entry.value, {
                          variant: entry.variant,
                          icon: $event ?? '',
                        })
                      ">
                      <hlm-select-trigger
                        [attr.data-cy]="
                          'badge-icon-' + column.id + '-' + entry.value
                        "
                        [attr.aria-label]="'Icon of ' + entry.value"
                        class="w-28">
                        <hlm-select-value placeholder="No icon" />
                      </hlm-select-trigger>
                      <hlm-select-content *hlmSelectPortal class="max-h-60">
                        <hlm-select-item value="">No icon</hlm-select-item>
                        @for (icon of icons; track icon.name) {
                          <hlm-select-item [value]="icon.name">
                            {{ icon.label }}
                          </hlm-select-item>
                        }
                      </hlm-select-content>
                    </hlm-select>
                    <button
                      hlmBtn
                      variant="ghost"
                      size="icon"
                      class="text-muted-foreground hover:text-destructive size-7"
                      [attr.data-cy]="
                        'remove-badge-' + column.id + '-' + entry.value
                      "
                      [attr.aria-label]="'Remove badge ' + entry.value"
                      (click)="
                        _tables.removeBadge(table().id, column.id, entry.value)
                      ">
                      <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
                    </button>
                  </div>
                }
                <div class="flex items-center gap-1.5">
                  <input
                    hlmInput
                    #newValue
                    placeholder="Value, e.g. COMPLETED"
                    [attr.aria-label]="'New badge value for ' + column.header"
                    class="min-w-0 flex-1 text-xs"
                    [attr.data-cy]="'badge-new-' + column.id"
                    (keydown.enter)="addBadge(column, newValue)" />
                  <button
                    hlmBtn
                    size="sm"
                    variant="outline"
                    [attr.data-cy]="'add-badge-' + column.id"
                    (click)="addBadge(column, newValue)">
                    <ng-icon hlm name="lucidePlus" aria-hidden="true" />
                    Add
                  </button>
                </div>
              </div>
            }
          </div>
        }
      </div>
    }
  `,
})
export class TableAdvancedSettings {
  protected readonly _tables = inject(TablesService);
  protected readonly _workflows = inject(WorkflowsService);

  table = input.required<TableConfig>();

  protected readonly icons = APP_ICON_OPTIONS;
  protected readonly formats = FORMATS;
  protected readonly dateStyles = DATE_STYLES;
  protected readonly variants = BADGE_VARIANT_NAMES;
  protected readonly minRefresh = MIN_REFRESH_SECONDS;

  protected readonly displayOptions: {
    key:
      | 'columnMenu'
      | 'pageSizeSelector'
      | 'rowCount'
      | 'edgePageButtons'
      | 'facetCounts'
      | 'selectable';
    label: string;
  }[] = [
    { key: 'columnMenu', label: 'Columns menu (show and hide columns)' },
    { key: 'pageSizeSelector', label: 'Rows-per-page choice' },
    { key: 'rowCount', label: '“N of M rows” count' },
    { key: 'edgePageButtons', label: 'First and last page buttons' },
    { key: 'selectable', label: 'Checkbox column to select rows' },
    { key: 'facetCounts', label: 'Counts in the filter menus' },
  ];

  protected readonly formatLabel = (value: ColumnFormat) =>
    FORMAT_LABELS[value];
  protected readonly iconLabel = (name: string) =>
    APP_ICON_OPTIONS.find(i => i.name === name)?.label ?? 'None';
  protected readonly rowActionStyleLabel = (value: string) =>
    value === 'menu' ? 'A ⋯ menu' : 'Buttons in the row';
  protected readonly modeLabel = (value: string) =>
    value === 'server' ? 'On the server' : 'In the table';
  protected readonly workflowLabel = (id: string) =>
    id
      ? (this._workflows.workflows().find(w => w.id === id)?.name ?? 'None')
      : 'None';
  protected readonly columnLabel = (key: string) =>
    this.table().columns.find(c => c.key === key)?.header ?? '';

  protected hasServerFilter(): boolean {
    return (this.table().filters ?? []).some(f => f.mode === 'server');
  }

  protected setOption(
    key:
      | 'columnMenu'
      | 'pageSizeSelector'
      | 'rowCount'
      | 'edgePageButtons'
      | 'facetCounts'
      | 'selectable',
    value: boolean,
  ): void {
    this.update({ [key]: value });
  }

  protected update(data: Partial<Omit<TableConfig, 'id'>>): void {
    this._tables.updateTable(this.table().id, data);
  }

  /** Under the minimum is raised to it; empty or 0 switches refreshing off. */
  protected setRefreshSeconds(value: number): void {
    this.update({
      refreshSeconds:
        Number.isFinite(value) && value > 0
          ? Math.max(Math.floor(value), MIN_REFRESH_SECONDS)
          : 0,
    });
  }

  protected badgeEntries(column: TableColumn) {
    return Object.entries(column.badgeMap ?? {}).map(([value, variant]) => ({
      value,
      variant,
      icon: column.badgeIcons?.[value] ?? '',
    }));
  }

  protected addBadge(column: TableColumn, input: HTMLInputElement): void {
    const value = input.value.trim();
    if (!value || column.badgeMap?.[value] !== undefined) return;
    this._tables.setBadge(this.table().id, column.id, value, {
      variant: 'outline',
      icon: '',
    });
    input.value = '';
  }
}
