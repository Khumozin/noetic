import { Component, inject, input } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideTrash2 } from '@ng-icons/lucide';
import { WorkflowStep } from '../../../../../../shared/models/workflow.schema';
import { WorkflowsService } from '../../../../../../shared/services/workflows-service';
import {
  StepTypeOption,
  WorkflowStepFields,
} from '../workflow-step-fields/workflow-step-fields';

type Branch = 'thenSteps' | 'elseSteps';

/**
 * One branch (`thenSteps` or `elseSteps`) of a `conditional` step. Branch
 * steps can't themselves be conditionals — the builder only edits one level
 * of nesting — so `availableTypes` is the step-type list with `conditional`
 * already filtered out.
 */
@Component({
  imports: [HlmButtonImports, NgIcon, WorkflowStepFields],
  providers: [provideIcons({ lucidePlus, lucideTrash2 })],
  selector: 'app-workflow-branch-steps',
  styles: ``,
  template: `
    <div class="flex items-center justify-between">
      <span class="text-muted-foreground text-xs font-medium">
        {{ label() }}
      </span>
      <button
        hlmBtn
        type="button"
        size="sm"
        variant="outline"
        [attr.data-cy]="'add-' + branchName() + '-step-' + conditionalStepId()"
        (click)="
          _workflowsService.addBranchStep(
            workflowId(),
            conditionalStepId(),
            branch()
          )
        ">
        <ng-icon hlm name="lucidePlus" aria-hidden="true" />
        Add step
      </button>
    </div>

    <div class="mt-2 flex flex-col gap-2">
      @for (step of steps(); track step.id) {
        <div class="bg-muted/30 flex items-center gap-2 rounded-md border p-2">
          <app-workflow-step-fields
            [step]="step"
            [availableTypes]="availableTypes()"
            (update)="
              _workflowsService.updateBranchStep(
                workflowId(),
                conditionalStepId(),
                branch(),
                step.id,
                $event
              )
            " />
          <button
            hlmBtn
            variant="ghost"
            size="icon"
            class="text-muted-foreground hover:text-destructive size-7 shrink-0"
            [attr.data-cy]="'remove-' + branchName() + '-step'"
            [attr.aria-label]="'Remove step'"
            (click)="
              _workflowsService.removeBranchStep(
                workflowId(),
                conditionalStepId(),
                branch(),
                step.id
              )
            ">
            <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
          </button>
        </div>
      }
    </div>
  `,
})
export class WorkflowBranchSteps {
  protected readonly _workflowsService = inject(WorkflowsService);

  workflowId = input.required<string>();
  conditionalStepId = input.required<string>();
  branch = input.required<Branch>();
  steps = input.required<WorkflowStep[]>();
  availableTypes = input.required<StepTypeOption[]>();
  label = input.required<string>();

  protected readonly branchName = () =>
    this.branch() === 'thenSteps' ? 'then' : 'else';
}
