import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { HlmAccordionImports } from '@neotic/helm/accordion';
import { HlmHoverCardImports } from '@neotic/helm/hover-card';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmSelectImports } from '@neotic/helm/select';
import { HlmTextareaImports } from '@neotic/helm/textarea';
import { HlmToggleGroupImports } from '@neotic/helm/toggle-group';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideAlignCenter,
  lucideAlignLeft,
  lucideAlignRight,
  lucideMonitorSmartphone,
} from '@ng-icons/lucide';
import { APP_ICON_OPTIONS } from '../../../../shared/models/app-icons';
import {
  FieldGroupSettingsDefinition,
  FieldSettingsDefinition,
  FormField,
} from '../../../../shared/models/field';
import { ApisService } from '../../../../shared/services/apis-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { TablesService } from '../../../../shared/services/tables-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import { isResponsiveValue } from '../../../../shared/utils/responsive-helpers';
import { DynamicOptions } from '../dynamic-options/dynamic-options';
import { DynamicValidations } from '../dynamic-validations/dynamic-validations';

export interface SettingChangeEvent {
  key: string;
  value: unknown;
}

// defaults used to seed a setting's first split into per-viewport values
const RESPONSIVE_DEFAULTS: Record<string, unknown> = {
  showLabel: true,
  labelPosition: 'top',
  labelAlignment: 'alignLeft',
  visible: true,
  columnSpan: 'col-span-12',
  columnStart: 'col-start-auto',
};

@Component({
  imports: [
    DynamicOptions,
    DynamicValidations,
    HlmAccordionImports,
    HlmHoverCardImports,
    HlmInputImports,
    HlmSelectImports,
    HlmTextareaImports,
    HlmToggleGroupImports,
    NgIcon,
    NgTemplateOutlet,
  ],
  providers: [
    provideIcons({
      lucideAlignCenter,
      lucideAlignLeft,
      lucideAlignRight,
      lucideMonitorSmartphone,
    }),
  ],
  selector: 'app-field-settings-panel',
  styles: ``,
  template: `
    <!-- one dropdown for every setting that picks something from a list of
         {id, name}: an endpoint, a table, an icon -->
    <ng-template
      #picker
      let-setting="setting"
      let-items="items"
      let-label="label">
      <hlm-select
        [value]="$any(valueOf(setting.key)) ?? ''"
        [itemToString]="label"
        (valueChange)="emit(setting.key, $event || undefined)"
        class="min-w-0 flex-1">
        <hlm-select-trigger
          [buttonId]="'setting-' + setting.key"
          [attr.data-cy]="'setting-' + setting.key"
          class="w-full">
          <hlm-select-value class="truncate" />
        </hlm-select-trigger>
        <hlm-select-content *hlmSelectPortal class="max-h-60">
          <hlm-select-item value="">None</hlm-select-item>
          @for (item of items; track item.id) {
            <hlm-select-item [value]="item.id">{{ item.name }}</hlm-select-item>
          }
        </hlm-select-content>
      </hlm-select>
    </ng-template>

    <div hlmAccordionItem [isOpened]="true">
      <hlm-accordion-trigger
        class="text-sm font-semibold"
        triggerClass="hover:no-underline">
        {{ group().label }}
      </hlm-accordion-trigger>
      <hlm-accordion-content>
        <div class="flex flex-col gap-3 px-1 pb-2">
          @for (setting of group().settings; track setting.key) {
            @if (
              setting.type === 'dynamic-options' ||
              setting.type === 'dynamic-validations' ||
              setting.type === 'workflow' ||
              setting.type === 'endpoint' ||
              setting.type === 'table' ||
              setting.type === 'icon'
            ) {
              @switch (setting.type) {
                @case ('dynamic-options') {
                  <app-dynamic-options
                    [options]="$any(valueOf(setting.key)) ?? []"
                    (optionsChange)="emit(setting.key, $event)" />
                }
                @case ('dynamic-validations') {
                  <app-dynamic-validations
                    [validations]="$any(valueOf(setting.key)) ?? []"
                    (validationsChange)="emit(setting.key, $event)" />
                }
                @case ('endpoint') {
                  <ng-container
                    *ngTemplateOutlet="
                      picker;
                      context: {
                        setting: setting,
                        items: endpointItems(),
                        label: endpointLabel,
                      }
                    " />
                }
                @case ('table') {
                  <ng-container
                    *ngTemplateOutlet="
                      picker;
                      context: {
                        setting: setting,
                        items: tableItems(),
                        label: tableLabel,
                      }
                    " />
                }
                @case ('icon') {
                  <ng-container
                    *ngTemplateOutlet="
                      picker;
                      context: {
                        setting: setting,
                        items: iconItems,
                        label: iconLabel,
                      }
                    " />
                }
                @case ('workflow') {
                  <hlm-select
                    [value]="$any(valueOf(setting.key)) ?? ''"
                    [itemToString]="workflowLabel"
                    (valueChange)="emit(setting.key, $event || undefined)"
                    class="min-w-0 flex-1">
                    <hlm-select-trigger
                      [buttonId]="'setting-' + setting.key"
                      [attr.data-cy]="'setting-' + setting.key"
                      class="w-full">
                      <hlm-select-value class="truncate" />
                    </hlm-select-trigger>
                    <hlm-select-content *hlmSelectPortal class="max-h-60">
                      <hlm-select-item
                        value=""
                        [attr.data-cy]="
                          'setting-' + setting.key + '-option-none'
                        ">
                        None
                      </hlm-select-item>
                      @for (
                        workflow of _workflowsService.workflows();
                        track workflow.id
                      ) {
                        <hlm-select-item
                          [value]="workflow.id"
                          [attr.data-cy]="
                            'setting-' + setting.key + '-option-' + workflow.id
                          ">
                          {{ workflow.name }}
                        </hlm-select-item>
                      }
                    </hlm-select-content>
                  </hlm-select>
                }
              }
            } @else {
              <div class="flex items-center justify-between gap-3">
                <label
                  [for]="'setting-' + setting.key"
                  class="text-muted-foreground w-28 shrink-0 text-xs whitespace-nowrap">
                  {{ setting.label }}
                </label>

                <div
                  class="flex w-32 min-w-0 shrink-0 items-center gap-1.5 overflow-hidden">
                  @switch (setting.type) {
                    @case ('textarea') {
                      <textarea
                        hlmTextarea
                        [id]="'setting-' + setting.key"
                        [attr.data-cy]="'setting-' + setting.key"
                        class="w-full text-xs"
                        [value]="valueOf(setting.key) ?? ''"
                        (input)="
                          emit(
                            setting.key,
                            $any($event.target).value,
                            setting.responsive
                          )
                        "></textarea>
                    }
                    @case ('number') {
                      <input
                        hlmInput
                        type="number"
                        class="min-w-0 flex-1 text-xs"
                        [id]="'setting-' + setting.key"
                        [attr.data-cy]="'setting-' + setting.key"
                        [value]="valueOf(setting.key) ?? ''"
                        (input)="
                          emit(
                            setting.key,
                            toNumber($any($event.target).value),
                            setting.responsive
                          )
                        " />
                    }
                    @case ('select') {
                      <hlm-select
                        [value]="$any(valueOf(setting.key))"
                        [itemToString]="optionLabel(setting)"
                        (valueChange)="
                          emit(setting.key, $event, setting.responsive)
                        "
                        class="min-w-0 flex-1">
                        <hlm-select-trigger
                          [buttonId]="'setting-' + setting.key"
                          [attr.data-cy]="'setting-' + setting.key"
                          class="w-full">
                          <hlm-select-value class="truncate" />
                        </hlm-select-trigger>
                        <hlm-select-content *hlmSelectPortal class="max-h-60">
                          @for (option of setting.options; track option.value) {
                            <hlm-select-item
                              [value]="option.value"
                              [attr.data-cy]="
                                'setting-' +
                                setting.key +
                                '-option-' +
                                option.value
                              ">
                              {{ option.label }}
                            </hlm-select-item>
                          }
                        </hlm-select-content>
                      </hlm-select>
                    }
                    @case ('toggle') {
                      <hlm-toggle-group
                        [id]="'setting-' + setting.key"
                        [attr.data-cy]="'setting-' + setting.key"
                        class="bg-muted min-w-0 flex-1 gap-0.5 overflow-hidden rounded-md p-0.5"
                        type="single"
                        nullable="false"
                        [value]="$any(valueOf(setting.key))"
                        (valueChange)="
                          emit(setting.key, $event, setting.responsive)
                        ">
                        @for (option of setting.options; track $index) {
                          <button
                            hlmToggleGroupItem
                            [value]="option.value"
                            [aria-label]="option.label ?? option.icon ?? ''"
                            [attr.data-cy]="
                              'setting-' +
                              setting.key +
                              '-option-' +
                              option.value
                            "
                            class="text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground min-w-0 flex-1 truncate data-[state=on]:shadow-sm">
                            @if (option.icon) {
                              <ng-icon
                                hlm
                                [name]="option.icon"
                                aria-hidden="true" />
                            } @else {
                              {{ option.label }}
                            }
                          </button>
                        }
                      </hlm-toggle-group>
                    }
                    @default {
                      <input
                        hlmInput
                        class="min-w-0 flex-1 text-xs"
                        [id]="'setting-' + setting.key"
                        [attr.data-cy]="'setting-' + setting.key"
                        [value]="valueOf(setting.key) ?? ''"
                        (input)="
                          emit(
                            setting.key,
                            $any($event.target).value,
                            setting.responsive
                          )
                        " />
                    }
                  }

                  @if (setting.responsive) {
                    <hlm-hover-card>
                      <ng-icon
                        hlm
                        hlmHoverCardTrigger
                        name="lucideMonitorSmartphone"
                        class="text-muted-foreground shrink-0"
                        [class.text-primary]="hasResponsiveChanges(setting.key)"
                        [attr.aria-label]="
                          setting.label + ' varies by viewport'
                        " />
                      <hlm-hover-card-content
                        *hlmHoverCardPortal
                        class="w-auto min-w-20">
                        @if (getResponsiveValues(setting.key); as values) {
                          <div
                            class="space-y-1 font-mono text-xs whitespace-nowrap">
                            <div>sm: {{ values.sm }}</div>
                            <div>md: {{ values.md }}</div>
                            <div>lg: {{ values.lg }}</div>
                          </div>
                        }
                      </hlm-hover-card-content>
                    </hlm-hover-card>
                  }
                </div>
              </div>
            }
          }
        </div>
      </hlm-accordion-content>
    </div>
  `,
})
export class FieldSettingsPanel {
  private readonly _pagesService = inject(PagesService);
  protected readonly _workflowsService = inject(WorkflowsService);

  group = input.required<FieldGroupSettingsDefinition>();
  field = input.required<FormField>();

  settingChange = output<SettingChangeEvent>();

  protected optionLabel(setting: FieldSettingsDefinition) {
    return (value: unknown) =>
      setting.options?.find(o => o.value === value)?.label ?? String(value);
  }

  private readonly _apis = inject(ApisService);
  private readonly _tables = inject(TablesService);

  protected readonly iconItems = APP_ICON_OPTIONS.map(i => ({
    id: i.name,
    name: i.label,
  }));

  protected endpointItems() {
    return this._apis.apis().map(a => ({ id: a.id, name: a.name }));
  }

  protected tableItems() {
    return this._tables.tables().map(t => ({ id: t.id, name: t.name }));
  }

  protected readonly endpointLabel = (id: string) =>
    id ? (this._apis.apis().find(a => a.id === id)?.name ?? 'None') : 'None';
  protected readonly tableLabel = (id: string) =>
    id
      ? (this._tables.tables().find(t => t.id === id)?.name ?? 'None')
      : 'None';
  protected readonly iconLabel = (name: string) =>
    APP_ICON_OPTIONS.find(i => i.name === name)?.label ?? 'None';

  protected readonly workflowLabel = (id: string) => {
    if (!id) return 'None';
    return (
      this._workflowsService.workflows().find(w => w.id === id)?.name ?? 'None'
    );
  };

  /** The raw stored value, resolved to the viewport currently being edited. */
  protected valueOf(key: string): unknown {
    const raw = this.rawValueOf(key);
    return isResponsiveValue(raw)
      ? raw[this._pagesService.viewportSize()]
      : raw;
  }

  protected toNumber(raw: string): number | undefined {
    if (raw === '') return undefined;
    const value = Number(raw);
    return Number.isNaN(value) ? undefined : value;
  }

  protected hasResponsiveChanges(key: string): boolean {
    const value = this.rawValueOf(key);
    if (!isResponsiveValue(value)) return false;
    return value.sm !== value.md || value.md !== value.lg;
  }

  protected getResponsiveValues(
    key: string,
  ): { sm: string; md: string; lg: string } | null {
    const value = this.rawValueOf(key);
    if (isResponsiveValue(value)) {
      return {
        sm: this.formatDisplayValue(value.sm),
        md: this.formatDisplayValue(value.md),
        lg: this.formatDisplayValue(value.lg),
      };
    }
    const display = this.formatDisplayValue(value);
    return { sm: display, md: display, lg: display };
  }

  protected emit(key: string, value: unknown, isResponsive = false): void {
    if (!isResponsive) {
      this.settingChange.emit({ key, value });
      return;
    }

    const viewport = this._pagesService.viewportSize();
    const current = this.rawValueOf(key);
    const base = isResponsiveValue<unknown>(current)
      ? current
      : {
          sm: current ?? RESPONSIVE_DEFAULTS[key],
          md: current ?? RESPONSIVE_DEFAULTS[key],
          lg: current ?? RESPONSIVE_DEFAULTS[key],
        };

    this.settingChange.emit({
      key,
      value: { ...base, [viewport]: value },
    });
  }

  private rawValueOf(key: string): unknown {
    return (this.field() as unknown as Record<string, unknown>)[key];
  }

  private formatDisplayValue(value: unknown): string {
    if (typeof value === 'boolean') return value ? 'yes' : 'no';
    if (typeof value !== 'string') return String(value);

    const columnMatch = value.match(/^col-(?:span|start)-(\d+|auto)$/);
    if (columnMatch) return columnMatch[1];

    if (value === 'alignLeft') return 'start';
    if (value === 'alignCenter') return 'center';
    if (value === 'alignRight') return 'end';

    return value;
  }
}
