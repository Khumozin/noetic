import { Component, computed, inject } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronDown, lucideChevronUp } from '@ng-icons/lucide';
import { WorkflowStep } from '../../../../shared/models/workflow.schema';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import {
  BRANCH_STEP_TYPES,
  STEP_TYPES,
  stepTypeLabel,
} from '../../workflow-meta';
import { WorkflowStepFields } from './ui/workflow-step-fields/workflow-step-fields';

/**
 * Right-hand panel: edits whichever step is selected on the canvas, whether
 * it is a top-level step or sits inside a conditional's branch. Edits apply
 * immediately (no Save), like the canvas itself.
 */
@Component({
  imports: [HlmButtonImports, NgIcon, WorkflowStepFields],
  providers: [provideIcons({ lucideChevronDown, lucideChevronUp })],
  selector: 'app-step-settings',
  styles: ``,
  template: `
    <div class="flex h-full w-full flex-col">
      <div
        class="border-border flex h-12 shrink-0 flex-col justify-center border-b px-3">
        <h2 class="text-sm font-semibold">Step Settings</h2>
        @if (active()) {
          <p class="text-muted-foreground text-xs">
            {{ typeLabel() }}
          </p>
        }
      </div>

      @if (active(); as location) {
        <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3">
          <app-workflow-step-fields
            [step]="location.step"
            [availableTypes]="availableTypes()"
            (update)="update(location.step.id, $event)" />

          @if (location.parentId === null) {
            <div class="border-border flex items-center gap-2 border-t pt-3">
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="sm"
                [attr.data-cy]="'move-step-up-' + location.step.id"
                [disabled]="position() === 0"
                (click)="move(location.step.id, 'up')">
                <ng-icon hlm name="lucideChevronUp" aria-hidden="true" />
                Move up
              </button>
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="sm"
                [attr.data-cy]="'move-step-down-' + location.step.id"
                [disabled]="position() === stepCount() - 1"
                (click)="move(location.step.id, 'down')">
                <ng-icon hlm name="lucideChevronDown" aria-hidden="true" />
                Move down
              </button>
            </div>
          }
        </div>
      } @else {
        <div
          class="text-muted-foreground flex flex-1 items-center justify-center p-3 text-center text-xs"
          data-cy="step-settings-empty">
          Select a step on the canvas to edit it.
        </div>
      }
    </div>
  `,
})
export class StepSettings {
  private readonly _workflowsService = inject(WorkflowsService);

  protected readonly active = this._workflowsService.activeStep;

  protected readonly typeLabel = computed(() => {
    const location = this.active();
    return location ? stepTypeLabel(location.step.type) : '';
  });

  // a branch step can't itself be a conditional
  protected readonly availableTypes = computed(() =>
    this.active()?.parentId ? BRANCH_STEP_TYPES : STEP_TYPES,
  );

  /** Index among the top-level steps (-1 for a branch step). */
  protected readonly position = computed(() => {
    const location = this.active();
    const workflow = this._workflowsService.activeWorkflow();
    if (!location || !workflow) return -1;
    return workflow.steps.findIndex(s => s.id === location.step.id);
  });

  protected readonly stepCount = computed(
    () => this._workflowsService.activeWorkflow()?.steps.length ?? 0,
  );

  protected update(
    stepId: string,
    data: Partial<Omit<WorkflowStep, 'id'>>,
  ): void {
    const workflow = this._workflowsService.activeWorkflow();
    if (!workflow) return;
    this._workflowsService.updateStepById(workflow.id, stepId, data);
  }

  protected move(stepId: string, direction: 'up' | 'down'): void {
    const workflow = this._workflowsService.activeWorkflow();
    if (!workflow) return;
    if (direction === 'up') {
      this._workflowsService.moveStepUp(workflow.id, stepId);
    } else {
      this._workflowsService.moveStepDown(workflow.id, stepId);
    }
  }
}
