import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmCheckboxImports } from '@neotic/helm/checkbox';
import { HlmFieldImports } from '@neotic/helm/field';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmLabelImports } from '@neotic/helm/label';
import { HlmSelectImports } from '@neotic/helm/select';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideTrash2 } from '@ng-icons/lucide';
import {
  DEFAULT_DELAY_MS,
  DEFAULT_MAX_ATTEMPTS,
  MAX_ATTEMPTS,
  MAX_DELAY_MS,
  ResponseMapping,
  WorkflowCondition,
  WorkflowStep,
  WorkflowStepType,
} from '../../../../../../shared/models/workflow.schema';
import { ApisService } from '../../../../../../shared/services/apis-service';
import { DialogsService } from '../../../../../../shared/services/dialogs-service';
import { NotificationsService } from '../../../../../../shared/services/notifications-service';
import { PagesService } from '../../../../../../shared/services/pages-service';
import {
  operatorLabel,
  OPERATORS,
  StepTypeOption,
  UNARY_OPERATORS,
} from '../../../../workflow-meta';

/**
 * The editable fields of one workflow step, stacked with labels for the Step
 * Settings panel: the type select, plus whichever pickers or inputs that type
 * needs. Emits only the patch; the caller decides how to apply it.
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
    NgTemplateOutlet,
  ],
  providers: [provideIcons({ lucidePlus, lucideTrash2 })],
  selector: 'app-workflow-step-fields',
  styles: ``,
  template: `
    <ng-template #conditionFields>
      <div hlmField>
        <label hlmFieldLabel [attr.for]="'condition-variable-' + step().id">
          Variable
        </label>
        <input
          hlmInput
          placeholder="myVariable"
          autocomplete="off"
          [id]="'condition-variable-' + step().id"
          [attr.data-cy]="'condition-variable-' + step().id"
          [value]="step().condition?.variable ?? ''"
          (input)="updateCondition({ variable: $any($event.target).value })" />
      </div>
      <div hlmField>
        <label hlmFieldLabel [attr.for]="'condition-operator-' + step().id">
          Operator
        </label>
        <hlm-select
          [value]="step().condition?.operator ?? 'eq'"
          [itemToString]="operatorLabel"
          (valueChange)="updateCondition({ operator: $any($event) })">
          <hlm-select-trigger
            [buttonId]="'condition-operator-' + step().id"
            [attr.data-cy]="'condition-operator-' + step().id"
            class="w-full">
            <hlm-select-value class="truncate" placeholder="None" />
          </hlm-select-trigger>
          <hlm-select-content *hlmSelectPortal>
            @for (option of operators; track option.value) {
              <hlm-select-item [value]="option.value">
                {{ option.label }}
              </hlm-select-item>
            }
          </hlm-select-content>
        </hlm-select>
      </div>
      @if (needsValue()) {
        <div hlmField>
          <label hlmFieldLabel [attr.for]="'condition-value-' + step().id">
            Value
          </label>
          <input
            hlmInput
            placeholder="compare value"
            autocomplete="off"
            [id]="'condition-value-' + step().id"
            [attr.data-cy]="'condition-value-' + step().id"
            [value]="step().condition?.value ?? ''"
            (input)="updateCondition({ value: $any($event.target).value })" />
        </div>
      }
    </ng-template>

    <div class="flex flex-col gap-4">
      <div hlmField>
        <label hlmFieldLabel [attr.for]="'step-type-' + step().id">Type</label>
        <hlm-select
          [value]="step().type"
          [itemToString]="stepTypeLabel"
          (valueChange)="update.emit({ type: $any($event) })">
          <hlm-select-trigger
            [buttonId]="'step-type-' + step().id"
            data-cy="step-type"
            class="w-full">
            <hlm-select-value class="truncate" placeholder="None" />
          </hlm-select-trigger>
          <hlm-select-content *hlmSelectPortal>
            @for (option of availableTypes(); track option.value) {
              <hlm-select-item [value]="option.value">
                {{ option.label }}
              </hlm-select-item>
            }
          </hlm-select-content>
        </hlm-select>
      </div>

      @switch (step().type) {
        @case ('show-toast') {
          <div hlmField>
            <label hlmFieldLabel [attr.for]="'step-select-' + step().id">
              Notification
            </label>
            <hlm-select
              [value]="step().toastId ?? ''"
              [itemToString]="notificationLabel"
              (valueChange)="update.emit({ toastId: $event || null })">
              <hlm-select-trigger
                [buttonId]="'step-select-' + step().id"
                [attr.data-cy]="'step-select-' + step().id"
                class="w-full">
                <hlm-select-value class="truncate" placeholder="None" />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal>
                <hlm-select-item value="">None</hlm-select-item>
                @for (
                  notification of _notificationsService.notifications();
                  track notification.id
                ) {
                  <hlm-select-item [value]="notification.id">
                    {{ notification.name }}
                  </hlm-select-item>
                }
              </hlm-select-content>
            </hlm-select>
          </div>
        }
        @case ('show-dialog') {
          <div hlmField>
            <label hlmFieldLabel [attr.for]="'step-dialog-select-' + step().id">
              Dialog
            </label>
            <hlm-select
              [value]="step().dialogId ?? ''"
              [itemToString]="dialogLabel"
              (valueChange)="update.emit({ dialogId: $event || null })">
              <hlm-select-trigger
                [buttonId]="'step-dialog-select-' + step().id"
                [attr.data-cy]="'step-dialog-select-' + step().id"
                class="w-full">
                <hlm-select-value class="truncate" placeholder="None" />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal>
                <hlm-select-item value="">None</hlm-select-item>
                @for (dialog of _dialogsService.dialogs(); track dialog.id) {
                  <hlm-select-item [value]="dialog.id">
                    {{ dialog.name }}
                  </hlm-select-item>
                }
              </hlm-select-content>
            </hlm-select>
          </div>
          <div class="flex items-center gap-3">
            <hlm-checkbox
              [inputId]="'step-pass-context-' + step().id"
              [attr.data-cy]="'step-pass-context-' + step().id"
              [checked]="step().passContext ?? false"
              (checkedChange)="update.emit({ passContext: $event })" />
            <label hlmLabel [for]="'step-pass-context-' + step().id">
              Pass the clicked row to the dialog
            </label>
          </div>
          <p class="text-muted-foreground text-xs">
            The dialog can then use {{ '\${row.accountId}' }} (or any column) in
            its text, data and actions.
          </p>
        }
        @case ('copy-to-clipboard') {
          <div hlmField>
            <label hlmFieldLabel [attr.for]="'step-copy-text-' + step().id">
              Text to copy
            </label>
            <input
              hlmInput
              placeholder="\${row.accountId}"
              autocomplete="off"
              [id]="'step-copy-text-' + step().id"
              [attr.data-cy]="'step-copy-text-' + step().id"
              [value]="step().variableValue ?? ''"
              (input)="
                update.emit({
                  variableValue: $any($event.target).value || null,
                })
              " />
          </div>
        }
        @case ('set-field') {
          <div hlmField>
            <label hlmFieldLabel [attr.for]="'step-field-name-' + step().id">
              Field name
            </label>
            <input
              hlmInput
              placeholder="ownerName"
              autocomplete="off"
              [id]="'step-field-name-' + step().id"
              [attr.data-cy]="'step-field-name-' + step().id"
              [value]="step().variableName ?? ''"
              (input)="
                update.emit({ variableName: $any($event.target).value || null })
              " />
          </div>
          <div hlmField>
            <label hlmFieldLabel [attr.for]="'step-field-value-' + step().id">
              Value
            </label>
            <input
              hlmInput
              placeholder="\${row.ownerName}"
              autocomplete="off"
              [id]="'step-field-value-' + step().id"
              [attr.data-cy]="'step-field-value-' + step().id"
              [value]="step().variableValue ?? ''"
              (input)="
                update.emit({
                  variableValue: $any($event.target).value || null,
                })
              " />
            <p class="text-muted-foreground text-xs">
              Fills the field with this name in the app's forms, so the form
              shows it and later steps can read it.
            </p>
          </div>
        }
        @case ('reset-form') {
          <p class="text-muted-foreground text-xs">
            Clears everything typed into the app's forms, and any errors shown
            under the fields.
          </p>
        }
        @case ('call-api') {
          <div hlmField>
            <label
              hlmFieldLabel
              [attr.for]="'step-endpoint-select-' + step().id">
              Endpoint
            </label>
            <hlm-select
              [value]="step().endpointId ?? ''"
              [itemToString]="endpointLabel"
              (valueChange)="update.emit({ endpointId: $event || null })">
              <hlm-select-trigger
                [buttonId]="'step-endpoint-select-' + step().id"
                [attr.data-cy]="'step-endpoint-select-' + step().id"
                class="w-full">
                <hlm-select-value class="truncate" placeholder="None" />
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
          <div class="flex flex-col gap-2" data-cy="response-mapping">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-medium">
                Save response to variables
              </span>
              <button
                hlmBtn
                type="button"
                size="sm"
                variant="outline"
                data-cy="add-response-mapping"
                (click)="addMapping()">
                <ng-icon hlm name="lucidePlus" aria-hidden="true" />
                Add
              </button>
            </div>

            @for (
              mapping of step().responseMapping;
              track mapping.id;
              let i = $index
            ) {
              <div class="flex items-center gap-1.5">
                <input
                  hlmInput
                  placeholder="variable"
                  autocomplete="off"
                  class="min-w-0 flex-1 text-xs"
                  [attr.aria-label]="'Variable for mapping ' + (i + 1)"
                  [attr.data-cy]="'mapping-variable-' + mapping.id"
                  [value]="mapping.variable"
                  (input)="
                    updateMapping(mapping.id, {
                      variable: $any($event.target).value,
                    })
                  " />
                <input
                  hlmInput
                  placeholder="user.name"
                  autocomplete="off"
                  class="min-w-0 flex-1 text-xs"
                  [attr.aria-label]="'Response path for mapping ' + (i + 1)"
                  [attr.data-cy]="'mapping-path-' + mapping.id"
                  [value]="mapping.path"
                  (input)="
                    updateMapping(mapping.id, {
                      path: $any($event.target).value,
                    })
                  " />
                <button
                  hlmBtn
                  type="button"
                  variant="ghost"
                  size="icon"
                  class="text-muted-foreground hover:text-destructive size-7 shrink-0"
                  [attr.aria-label]="'Remove mapping ' + (i + 1)"
                  [attr.data-cy]="'remove-response-mapping-' + mapping.id"
                  (click)="removeMapping(mapping.id)">
                  <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
                </button>
              </div>
            }

            <p class="text-muted-foreground text-xs">
              A path reads into the response, like user.name or items.0.id.
              $status gives the HTTP status. Later steps can use
              {{ '\${variable}' }} in a URL, request body or notification.
            </p>
          </div>
        }
        @case ('navigate') {
          <div hlmField>
            <label hlmFieldLabel [attr.for]="'step-page-select-' + step().id">
              Page
            </label>
            <hlm-select
              [value]="step().pageId ?? ''"
              [itemToString]="pageLabel"
              (valueChange)="update.emit({ pageId: $event || null })">
              <hlm-select-trigger
                [buttonId]="'step-page-select-' + step().id"
                [attr.data-cy]="'step-page-select-' + step().id"
                class="w-full">
                <hlm-select-value class="truncate" placeholder="None" />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal>
                <hlm-select-item value="">None</hlm-select-item>
                @for (page of _pagesService.pages(); track page.id) {
                  <hlm-select-item [value]="page.id">
                    {{ page.name }}
                  </hlm-select-item>
                }
              </hlm-select-content>
            </hlm-select>
          </div>
          <div class="flex items-center gap-3">
            <hlm-checkbox
              [inputId]="'step-pass-context-' + step().id"
              [attr.data-cy]="'step-pass-context-' + step().id"
              [checked]="step().passContext ?? false"
              (checkedChange)="update.emit({ passContext: $event })" />
            <label hlmLabel [for]="'step-pass-context-' + step().id">
              Pass the clicked row to the page
            </label>
          </div>
        }
        @case ('set-variable') {
          <div hlmField>
            <label hlmFieldLabel [attr.for]="'step-variable-name-' + step().id">
              Variable
            </label>
            <input
              hlmInput
              placeholder="myVariable"
              autocomplete="off"
              [id]="'step-variable-name-' + step().id"
              [attr.data-cy]="'step-variable-name-' + step().id"
              [value]="step().variableName ?? ''"
              (input)="
                update.emit({ variableName: $any($event.target).value || null })
              " />
          </div>
          <div hlmField>
            <label
              hlmFieldLabel
              [attr.for]="'step-variable-value-' + step().id">
              Value
            </label>
            <input
              hlmInput
              placeholder="value or \${other}"
              autocomplete="off"
              [id]="'step-variable-value-' + step().id"
              [attr.data-cy]="'step-variable-value-' + step().id"
              [value]="step().variableValue ?? ''"
              (input)="
                update.emit({
                  variableValue: $any($event.target).value || null,
                })
              " />
          </div>
        }
        @case ('conditional') {
          <ng-container *ngTemplateOutlet="conditionFields" />
        }
        @case ('repeat-until') {
          <p class="text-muted-foreground text-xs">
            Runs the steps inside, then checks this condition, and repeats until
            it holds. It stops after the most tries below, so it can never run
            forever.
          </p>
          <ng-container *ngTemplateOutlet="conditionFields" />
          <div hlmField>
            <label hlmFieldLabel [attr.for]="'step-attempts-' + step().id">
              Most tries
            </label>
            <input
              hlmInput
              type="number"
              min="1"
              [max]="maxAttempts"
              autocomplete="off"
              [id]="'step-attempts-' + step().id"
              [attr.data-cy]="'step-attempts-' + step().id"
              [value]="step().maxAttempts ?? defaultMaxAttempts"
              (input)="
                update.emit({ maxAttempts: numberOrNull($any($event.target)) })
              " />
          </div>
          <div hlmField>
            <label hlmFieldLabel [attr.for]="'step-delay-' + step().id">
              Wait between tries (ms)
            </label>
            <input
              hlmInput
              type="number"
              min="0"
              step="100"
              [max]="maxDelay"
              autocomplete="off"
              [id]="'step-delay-' + step().id"
              [attr.data-cy]="'step-delay-' + step().id"
              [value]="step().delayMs ?? defaultDelay"
              (input)="
                update.emit({ delayMs: numberOrNull($any($event.target)) })
              " />
          </div>
        }
        @case ('delay') {
          <div hlmField>
            <label hlmFieldLabel [attr.for]="'step-delay-' + step().id">
              Wait (ms)
            </label>
            <input
              hlmInput
              type="number"
              min="0"
              step="100"
              [max]="maxDelay"
              autocomplete="off"
              [id]="'step-delay-' + step().id"
              [attr.data-cy]="'step-delay-' + step().id"
              [value]="step().delayMs ?? defaultDelay"
              (input)="
                update.emit({ delayMs: numberOrNull($any($event.target)) })
              " />
            <p class="text-muted-foreground text-xs">
              Up to {{ maxDelay / 1000 }} seconds.
            </p>
          </div>
        }
        @case ('refresh-data') {
          <div hlmField>
            <label
              hlmFieldLabel
              [attr.for]="'step-refresh-select-' + step().id">
              Endpoint to load again
            </label>
            <hlm-select
              [value]="step().endpointId ?? ''"
              [itemToString]="endpointLabel"
              (valueChange)="update.emit({ endpointId: $event || null })">
              <hlm-select-trigger
                [buttonId]="'step-refresh-select-' + step().id"
                [attr.data-cy]="'step-refresh-select-' + step().id"
                class="w-full">
                <hlm-select-value class="truncate" placeholder="None" />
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
            <p class="text-muted-foreground text-xs">
              Tables and page text that use it update with the new response.
            </p>
          </div>
        }
      }
    </div>
  `,
})
export class WorkflowStepFields {
  protected readonly _notificationsService = inject(NotificationsService);
  protected readonly _dialogsService = inject(DialogsService);
  protected readonly _apisService = inject(ApisService);
  protected readonly _pagesService = inject(PagesService);

  step = input.required<WorkflowStep>();
  availableTypes = input.required<StepTypeOption[]>();

  update = output<Partial<Omit<WorkflowStep, 'id'>>>();

  protected readonly operators = OPERATORS;
  protected readonly maxDelay = MAX_DELAY_MS;
  protected readonly maxAttempts = MAX_ATTEMPTS;
  protected readonly defaultDelay = DEFAULT_DELAY_MS;
  protected readonly defaultMaxAttempts = DEFAULT_MAX_ATTEMPTS;
  protected readonly operatorLabel = operatorLabel;

  protected readonly notificationLabel = (id: string) => {
    if (!id) return 'None';
    return (
      this._notificationsService.notifications().find(n => n.id === id)?.name ??
      'None'
    );
  };
  protected readonly dialogLabel = (id: string) => {
    if (!id) return 'None';
    return (
      this._dialogsService.dialogs().find(d => d.id === id)?.name ?? 'None'
    );
  };
  protected readonly endpointLabel = (id: string) => {
    if (!id) return 'None';
    return this._apisService.apis().find(a => a.id === id)?.name ?? 'None';
  };
  protected readonly pageLabel = (id: string) => {
    if (!id) return 'None';
    return this._pagesService.pages().find(p => p.id === id)?.name ?? 'None';
  };

  protected readonly stepTypeLabel = (value: WorkflowStepType) =>
    this.availableTypes().find(t => t.value === value)?.label ?? value;

  /** truthy/falsy compare against nothing, so they hide the value input. */
  /** The number typed in, or null when the box is empty or not a number. */
  protected numberOrNull(input: HTMLInputElement): number | null {
    return Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null;
  }

  protected needsValue(): boolean {
    const operator = this.step().condition?.operator ?? 'eq';
    return !UNARY_OPERATORS.includes(operator);
  }

  protected addMapping(): void {
    this.update.emit({
      responseMapping: [
        ...this.step().responseMapping,
        { id: crypto.randomUUID(), variable: '', path: '' },
      ],
    });
  }

  protected updateMapping(id: string, patch: Partial<ResponseMapping>): void {
    this.update.emit({
      responseMapping: this.step().responseMapping.map(m =>
        m.id === id ? { ...m, ...patch } : m,
      ),
    });
  }

  protected removeMapping(id: string): void {
    this.update.emit({
      responseMapping: this.step().responseMapping.filter(m => m.id !== id),
    });
  }

  protected updateCondition(patch: Partial<WorkflowCondition>): void {
    const condition: WorkflowCondition = {
      variable: '',
      operator: 'eq',
      value: '',
      ...this.step().condition,
      ...patch,
    };
    this.update.emit({ condition });
  }
}
