import { Component, inject, input, output } from '@angular/core';
import { HlmFieldImports } from '@neotic/helm/field';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmSelectImports } from '@neotic/helm/select';
import {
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
  imports: [HlmFieldImports, HlmInputImports, HlmSelectImports],
  selector: 'app-workflow-step-fields',
  styles: ``,
  template: `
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
              placeholder="value"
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
              (input)="
                updateCondition({ variable: $any($event.target).value })
              " />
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
                (input)="
                  updateCondition({ value: $any($event.target).value })
                " />
            </div>
          }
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
  protected needsValue(): boolean {
    const operator = this.step().condition?.operator ?? 'eq';
    return !UNARY_OPERATORS.includes(operator);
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
