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
import { HlmDialogService } from '@neotic/helm/dialog';
import { HlmFieldImports } from '@neotic/helm/field';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmSelectImports } from '@neotic/helm/select';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChevronDown,
  lucideChevronUp,
  lucidePlay,
  lucidePlus,
  lucideTrash2,
} from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import {
  WorkflowMetadata,
  workflowMetadataSchema,
  WorkflowStepType,
  workflowStepTypeSchema,
} from '../../../../shared/models/workflow.schema';
import { ApisService } from '../../../../shared/services/apis-service';
import { DialogsService } from '../../../../shared/services/dialogs-service';
import { NotificationsService } from '../../../../shared/services/notifications-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import { openDialogById } from '../../../../shared/utils/open-dialog';
import { runWorkflow } from '../../../../shared/utils/run-workflow';

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function stepTypeLabel(value: WorkflowStepType): string {
  return capitalize(value.replace('-', ' '));
}

// derived from the schema so a new step type only needs adding there
const STEP_TYPES: { value: WorkflowStepType; label: string }[] =
  workflowStepTypeSchema.options.map(value => ({
    value,
    label: stepTypeLabel(value),
  }));

const EMPTY_WORKFLOW: WorkflowMetadata = { name: '' };

@Component({
  imports: [
    FormField,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSelectImports,
    NgIcon,
  ],
  providers: [
    provideIcons({
      lucideChevronDown,
      lucideChevronUp,
      lucidePlay,
      lucidePlus,
      lucideTrash2,
    }),
  ],
  selector: 'app-workflow-detail',
  styles: ``,
  template: `
    <div class="flex h-full w-full flex-col">
      <div
        class="border-border flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
        <h2
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Workflow Settings
        </h2>
        @if (_workflowsService.activeWorkflow(); as workflow) {
          <span class="text-muted-foreground min-w-0 truncate text-xs">
            {{ workflow.name }}
          </span>
        }
      </div>

      @if (_workflowsService.activeWorkflow(); as workflow) {
        <div class="flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
          <form novalidate (submit)="save($event, workflow.id)">
            <div hlmField>
              <label hlmFieldLabel for="workflow-name">Name</label>
              <input
                hlmInput
                id="workflow-name"
                data-cy="setting-name"
                autocomplete="off"
                [formField]="workflowForm.name" />
              @if (workflowForm.name().touched()) {
                @for (error of workflowForm.name().errors(); track error) {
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

          <div
            class="border-border mt-5 flex items-center justify-between border-t pt-3">
            <span
              class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Steps
            </span>
            <button
              hlmBtn
              type="button"
              size="sm"
              variant="outline"
              data-cy="add-step"
              (click)="_workflowsService.addStep(workflow.id)">
              <ng-icon hlm name="lucidePlus" aria-hidden="true" />
              Add step
            </button>
          </div>

          <div class="mt-3 flex flex-col gap-2">
            @for (step of workflow.steps; track step.id; let i = $index) {
              <div
                class="bg-card flex items-center gap-2 rounded-md border p-2">
                <hlm-select
                  [value]="step.type"
                  [itemToString]="stepTypeLabel"
                  (valueChange)="
                    _workflowsService.updateStep(workflow.id, step.id, {
                      type: $any($event),
                    })
                  "
                  class="w-32 shrink-0">
                  <hlm-select-trigger
                    [buttonId]="'step-type-' + step.id"
                    class="w-full">
                    <hlm-select-value class="truncate" />
                  </hlm-select-trigger>
                  <hlm-select-content *hlmSelectPortal>
                    @for (option of stepTypes; track option.value) {
                      <hlm-select-item [value]="option.value">
                        {{ option.label }}
                      </hlm-select-item>
                    }
                  </hlm-select-content>
                </hlm-select>

                @if (step.type === 'show-toast') {
                  <hlm-select
                    [value]="step.toastId ?? ''"
                    [itemToString]="notificationLabel"
                    (valueChange)="
                      _workflowsService.updateStep(workflow.id, step.id, {
                        toastId: $event || null,
                      })
                    "
                    class="min-w-0 flex-1">
                    <hlm-select-trigger
                      [buttonId]="'step-select-' + step.id"
                      [attr.data-cy]="'step-select-' + step.id"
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
                } @else if (step.type === 'show-dialog') {
                  <hlm-select
                    [value]="step.dialogId ?? ''"
                    [itemToString]="dialogLabel"
                    (valueChange)="
                      _workflowsService.updateStep(workflow.id, step.id, {
                        dialogId: $event || null,
                      })
                    "
                    class="min-w-0 flex-1">
                    <hlm-select-trigger
                      [buttonId]="'step-dialog-select-' + step.id"
                      [attr.data-cy]="'step-dialog-select-' + step.id"
                      class="w-full">
                      <hlm-select-value class="truncate" />
                    </hlm-select-trigger>
                    <hlm-select-content *hlmSelectPortal>
                      <hlm-select-item value="">None</hlm-select-item>
                      @for (
                        dialog of _dialogsService.dialogs();
                        track dialog.id
                      ) {
                        <hlm-select-item [value]="dialog.id">
                          {{ dialog.name }}
                        </hlm-select-item>
                      }
                    </hlm-select-content>
                  </hlm-select>
                } @else if (step.type === 'call-api') {
                  <hlm-select
                    [value]="step.endpointId ?? ''"
                    [itemToString]="endpointLabel"
                    (valueChange)="
                      _workflowsService.updateStep(workflow.id, step.id, {
                        endpointId: $event || null,
                      })
                    "
                    class="min-w-0 flex-1">
                    <hlm-select-trigger
                      [buttonId]="'step-endpoint-select-' + step.id"
                      [attr.data-cy]="'step-endpoint-select-' + step.id"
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
                } @else if (step.type === 'navigate') {
                  <hlm-select
                    [value]="step.pageId ?? ''"
                    [itemToString]="pageLabel"
                    (valueChange)="
                      _workflowsService.updateStep(workflow.id, step.id, {
                        pageId: $event || null,
                      })
                    "
                    class="min-w-0 flex-1">
                    <hlm-select-trigger
                      [buttonId]="'step-page-select-' + step.id"
                      [attr.data-cy]="'step-page-select-' + step.id"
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
                }

                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="size-7 shrink-0"
                  [attr.data-cy]="'move-step-up-' + step.id"
                  [disabled]="i === 0"
                  [attr.aria-label]="'Move step ' + (i + 1) + ' up'"
                  (click)="_workflowsService.moveStepUp(workflow.id, step.id)">
                  <ng-icon hlm name="lucideChevronUp" aria-hidden="true" />
                </button>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="size-7 shrink-0"
                  [attr.data-cy]="'move-step-down-' + step.id"
                  [disabled]="i === workflow.steps.length - 1"
                  [attr.aria-label]="'Move step ' + (i + 1) + ' down'"
                  (click)="
                    _workflowsService.moveStepDown(workflow.id, step.id)
                  ">
                  <ng-icon hlm name="lucideChevronDown" aria-hidden="true" />
                </button>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="text-muted-foreground hover:text-destructive size-7 shrink-0"
                  data-cy="remove-step"
                  [attr.aria-label]="'Remove step ' + (i + 1)"
                  (click)="_workflowsService.removeStep(workflow.id, step.id)">
                  <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
                </button>
              </div>
            }
          </div>

          <div class="border-border mt-5 border-t pt-3">
            <button
              hlmBtn
              type="button"
              variant="outline"
              data-cy="run-workflow"
              (click)="run(workflow.id)">
              <ng-icon hlm name="lucidePlay" aria-hidden="true" />
              Run
            </button>
          </div>
        </div>
      } @else {
        <div
          class="text-muted-foreground flex flex-1 items-center justify-center p-3 text-center text-xs">
          Select a workflow to edit its settings.
        </div>
      }
    </div>
  `,
})
export default class WorkflowDetail {
  protected readonly _workflowsService = inject(WorkflowsService);
  protected readonly _notificationsService = inject(NotificationsService);
  protected readonly _dialogsService = inject(DialogsService);
  protected readonly _apisService = inject(ApisService);
  protected readonly _pagesService = inject(PagesService);
  private readonly _dialogService = inject(HlmDialogService);

  protected readonly stepTypes = STEP_TYPES;

  // last saved name for the selected workflow
  private readonly _saved = computed<WorkflowMetadata>(() => {
    const workflow = this._workflowsService.activeWorkflow();
    if (!workflow) return EMPTY_WORKFLOW;
    return { name: workflow.name };
  });

  // reset the form only when the selected workflow changes, not on every save
  protected readonly model = linkedSignal<string | undefined, WorkflowMetadata>(
    {
      source: () => this._workflowsService.activeWorkflow()?.id,
      computation: () => untracked(() => this._saved()),
    },
  );

  protected readonly isChanged = computed(
    () => this.model().name !== this._saved().name,
  );

  protected readonly workflowForm = form(this.model, path => {
    validateStandardSchema(path, workflowMetadataSchema);
  });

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
    stepTypeLabel(value);

  protected async save(event: Event, workflowId: string): Promise<void> {
    event.preventDefault();

    // submit() marks every field touched and only runs the action when valid
    await submit(this.workflowForm, async () => {
      const data = workflowMetadataSchema.parse(this.model());
      this._workflowsService.updateWorkflow(workflowId, data);
      this.workflowForm().reset(data);
      toast.success('Workflow saved');
      return undefined;
    });
  }

  protected reset(): void {
    this.workflowForm().reset(this._saved());
  }

  protected run(workflowId: string): void {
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
