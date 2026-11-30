import { Component, inject, input, output } from '@angular/core';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmSelectImports } from '@neotic/helm/select';
import {
  WorkflowStep,
  WorkflowStepType,
} from '../../../../../../shared/models/workflow.schema';
import { ApisService } from '../../../../../../shared/services/apis-service';
import { DialogsService } from '../../../../../../shared/services/dialogs-service';
import { NotificationsService } from '../../../../../../shared/services/notifications-service';
import { PagesService } from '../../../../../../shared/services/pages-service';

export interface StepTypeOption {
  value: WorkflowStepType;
  label: string;
}

/**
 * The type-specific part of a workflow step's row: the type select, plus
 * whichever picker or inputs that type needs. Shared between top-level steps
 * and a `conditional` step's branch steps, which address their own step
 * differently (`updateStep` vs `updateBranchStep`), so this only emits the
 * patch and leaves the actual service call to the caller.
 */
@Component({
  imports: [HlmInputImports, HlmSelectImports],
  selector: 'app-workflow-step-fields',
  styles: ``,
  template: `
    <hlm-select
      [value]="step().type"
      [itemToString]="stepTypeLabel"
      (valueChange)="update.emit({ type: $any($event) })"
      class="w-32 shrink-0">
      <hlm-select-trigger [buttonId]="'step-type-' + step().id" class="w-full">
        <hlm-select-value class="truncate" />
      </hlm-select-trigger>
      <hlm-select-content *hlmSelectPortal>
        @for (option of availableTypes(); track option.value) {
          <hlm-select-item [value]="option.value">
            {{ option.label }}
          </hlm-select-item>
        }
      </hlm-select-content>
    </hlm-select>

    @if (step().type === 'show-toast') {
      <hlm-select
        [value]="step().toastId ?? ''"
        [itemToString]="notificationLabel"
        (valueChange)="update.emit({ toastId: $event || null })"
        class="min-w-0 flex-1">
        <hlm-select-trigger
          [buttonId]="'step-select-' + step().id"
          [attr.data-cy]="'step-select-' + step().id"
          class="w-full">
          <hlm-select-value class="truncate" />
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
    } @else if (step().type === 'show-dialog') {
      <hlm-select
        [value]="step().dialogId ?? ''"
        [itemToString]="dialogLabel"
        (valueChange)="update.emit({ dialogId: $event || null })"
        class="min-w-0 flex-1">
        <hlm-select-trigger
          [buttonId]="'step-dialog-select-' + step().id"
          [attr.data-cy]="'step-dialog-select-' + step().id"
          class="w-full">
          <hlm-select-value class="truncate" />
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
    } @else if (step().type === 'call-api') {
      <hlm-select
        [value]="step().endpointId ?? ''"
        [itemToString]="endpointLabel"
        (valueChange)="update.emit({ endpointId: $event || null })"
        class="min-w-0 flex-1">
        <hlm-select-trigger
          [buttonId]="'step-endpoint-select-' + step().id"
          [attr.data-cy]="'step-endpoint-select-' + step().id"
          class="w-full">
          <hlm-select-value class="truncate" />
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
    } @else if (step().type === 'navigate') {
      <hlm-select
        [value]="step().pageId ?? ''"
        [itemToString]="pageLabel"
        (valueChange)="update.emit({ pageId: $event || null })"
        class="min-w-0 flex-1">
        <hlm-select-trigger
          [buttonId]="'step-page-select-' + step().id"
          [attr.data-cy]="'step-page-select-' + step().id"
          class="w-full">
          <hlm-select-value class="truncate" />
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
    } @else if (step().type === 'set-variable') {
      <input
        hlmInput
        placeholder="Variable"
        class="min-w-0 flex-1 text-xs"
        [attr.data-cy]="'step-variable-name-' + step().id"
        [value]="step().variableName ?? ''"
        (input)="
          update.emit({ variableName: $any($event.target).value || null })
        " />
      <input
        hlmInput
        placeholder="Value"
        class="min-w-0 flex-1 text-xs"
        [attr.data-cy]="'step-variable-value-' + step().id"
        [value]="step().variableValue ?? ''"
        (input)="
          update.emit({ variableValue: $any($event.target).value || null })
        " />
    }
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
}
