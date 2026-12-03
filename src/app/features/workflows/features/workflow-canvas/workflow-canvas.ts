import { NgTemplateOutlet } from '@angular/common';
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
  validateStandardSchema,
} from '@angular/forms/signals';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmDialogService } from '@neotic/helm/dialog';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlay, lucideWorkflow, lucideZap } from '@ng-icons/lucide';
import {
  WorkflowMetadata,
  workflowMetadataSchema,
  WorkflowStepType,
} from '../../../../shared/models/workflow.schema';
import { ApisService } from '../../../../shared/services/apis-service';
import { NotificationsService } from '../../../../shared/services/notifications-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import { openDialogById } from '../../../../shared/utils/open-dialog';
import { runWorkflow } from '../../../../shared/utils/run-workflow';
import { BRANCH_STEP_TYPES, STEP_TYPES } from '../../workflow-meta';
import { WorkflowAddStep } from './ui/workflow-add-step/workflow-add-step';
import { WorkflowStepCard } from './ui/workflow-step-card/workflow-step-card';
import { WorkflowTriggerCard } from './ui/workflow-trigger-card/workflow-trigger-card';

type Branch = 'thenSteps' | 'elseSteps';

const EMPTY_WORKFLOW: WorkflowMetadata = { name: '' };

/**
 * The centre of the workflow builder: the active workflow as a vertical flow
 * (trigger card, then step cards joined by connectors, with a conditional's
 * THEN/ELSE branches indented beneath it). Selecting a card hands the step to
 * the Step Settings panel via `WorkflowsService.activeStep`.
 */
@Component({
  imports: [
    FormField,
    HlmButtonImports,
    NgIcon,
    NgTemplateOutlet,
    WorkflowAddStep,
    WorkflowStepCard,
    WorkflowTriggerCard,
  ],
  providers: [provideIcons({ lucidePlay, lucideWorkflow, lucideZap })],
  selector: 'app-workflow-canvas',
  styles: ``,
  template: `
    <ng-template #connector>
      <div class="flex justify-center py-1" aria-hidden="true">
        <div class="animate-wf-flow h-5 w-px"></div>
      </div>
    </ng-template>

    <div class="bg-dotted h-full overflow-y-auto">
      @if (workflow(); as wf) {
        <div class="mx-auto flex max-w-lg flex-col px-4 py-8">
          <div class="mb-4 flex flex-col gap-1">
            <div class="flex items-center gap-2">
              <ng-icon
                name="lucideZap"
                aria-hidden="true"
                class="text-workflow shrink-0 text-lg" />
              <input
                id="workflow-name"
                data-cy="setting-name"
                aria-label="Workflow name"
                autocomplete="off"
                class="focus-visible:ring-ring min-w-0 flex-1 rounded-md bg-transparent px-1 py-0.5 text-lg font-semibold outline-none focus-visible:ring-2"
                [formField]="workflowForm.name"
                (blur)="commitName()"
                (keydown.enter)="$any($event.target).blur()" />
            </div>
            @for (error of workflowForm.name().errors(); track error) {
              <p role="alert" class="text-destructive ps-7 text-xs">
                {{ error.message }}
              </p>
            }
          </div>

          <app-workflow-trigger-card [workflow]="wf" />

          @for (step of wf.steps; track step.id) {
            <ng-container *ngTemplateOutlet="connector" />
            <app-workflow-step-card
              [step]="step"
              [active]="_workflowsService.activeStepId() === step.id"
              (picked)="_workflowsService.selectStep($event)"
              (remove)="_workflowsService.removeStep(wf.id, $event)" />

            @if (step.type === 'conditional') {
              <div class="mt-2 ml-6 flex flex-col gap-2">
                @for (branch of branches; track branch.key) {
                  <div
                    role="group"
                    class="flex flex-col gap-2"
                    [attr.aria-label]="branch.label + ' branch'">
                    <h4
                      class="mt-1 text-xs font-semibold tracking-wider uppercase"
                      [class.text-success]="branch.key === 'thenSteps'"
                      [class.text-destructive]="branch.key === 'elseSteps'">
                      {{ branch.label }}
                    </h4>
                    @for (sub of step[branch.key]; track sub.id) {
                      <app-workflow-step-card
                        [step]="sub"
                        [active]="_workflowsService.activeStepId() === sub.id"
                        (picked)="_workflowsService.selectStep($event)"
                        (remove)="
                          _workflowsService.removeBranchStep(
                            wf.id,
                            step.id,
                            branch.key,
                            $event
                          )
                        " />
                    }
                    <div>
                      <app-workflow-add-step
                        [types]="branchStepTypes"
                        [label]="'Add ' + branch.label + ' step'"
                        [dataCy]="
                          'add-' +
                          branch.label.toLowerCase() +
                          '-step-' +
                          step.id
                        "
                        [compact]="true"
                        (add)="
                          addBranchStep(wf.id, step.id, branch.key, $event)
                        " />
                    </div>
                  </div>
                }
              </div>
            }
          }

          <ng-container *ngTemplateOutlet="connector" />
          <div class="flex justify-center">
            <app-workflow-add-step
              [types]="stepTypes"
              label="Add step"
              dataCy="add-step"
              (add)="addStep(wf.id, $event)" />
          </div>

          @if (wf.trigger.type === 'manual') {
            <div class="mt-8 flex justify-center">
              <button
                hlmBtn
                type="button"
                data-cy="run-workflow"
                (click)="run(wf.id)">
                <ng-icon hlm name="lucidePlay" aria-hidden="true" />
                Run workflow
              </button>
            </div>
          }
        </div>
      } @else {
        <div
          class="text-muted-foreground flex h-full flex-col items-center justify-center gap-3 p-6 text-center"
          data-cy="workflow-canvas-empty">
          <ng-icon name="lucideWorkflow" aria-hidden="true" class="text-3xl" />
          <p class="text-sm">
            @if (_workflowsService.workflows().length === 0) {
              No workflows yet. Create one to start building.
            } @else {
              Select a workflow from the list to start building.
            }
          </p>
        </div>
      }
    </div>
  `,
})
export class WorkflowCanvas {
  protected readonly _workflowsService = inject(WorkflowsService);
  private readonly _notificationsService = inject(NotificationsService);
  private readonly _apisService = inject(ApisService);
  private readonly _pagesService = inject(PagesService);
  private readonly _dialogService = inject(HlmDialogService);

  protected readonly stepTypes = STEP_TYPES;
  protected readonly branchStepTypes = BRANCH_STEP_TYPES;
  protected readonly branches: { key: Branch; label: string }[] = [
    { key: 'thenSteps', label: 'Then' },
    { key: 'elseSteps', label: 'Else' },
  ];

  protected readonly workflow = this._workflowsService.activeWorkflow;

  // last saved name for the selected workflow
  private readonly _saved = computed<WorkflowMetadata>(() => {
    const workflow = this.workflow();
    return workflow ? { name: workflow.name } : EMPTY_WORKFLOW;
  });

  // reset the form only when the selected workflow changes, not on every save
  protected readonly model = linkedSignal<string | undefined, WorkflowMetadata>(
    {
      source: () => this.workflow()?.id,
      computation: () => untracked(() => this._saved()),
    },
  );

  protected readonly workflowForm = form(this.model, path => {
    validateStandardSchema(path, workflowMetadataSchema);
  });

  /** Commits the inline name edit; an invalid name snaps back to the saved one. */
  protected commitName(): void {
    const workflow = this.workflow();
    if (!workflow) return;

    if (this.workflowForm.name().errors().length > 0) {
      this.workflowForm().reset(this._saved());
      return;
    }

    const data = workflowMetadataSchema.parse(this.model());
    if (data.name !== workflow.name) {
      this._workflowsService.updateWorkflow(workflow.id, data);
    }
    this.workflowForm().reset(data);
  }

  protected addStep(workflowId: string, type: WorkflowStepType): void {
    const id = this._workflowsService.addStep(workflowId, type);
    this._workflowsService.selectStep(id);
  }

  protected addBranchStep(
    workflowId: string,
    conditionalStepId: string,
    branch: Branch,
    type: WorkflowStepType,
  ): void {
    const id = this._workflowsService.addBranchStep(
      workflowId,
      conditionalStepId,
      branch,
      type,
    );
    this._workflowsService.selectStep(id);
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
