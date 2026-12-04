import { computed, inject, Service, signal } from '@angular/core';
import {
  Workflow,
  WorkflowStep,
  WorkflowStepType,
} from '../models/workflow.schema';
import { AppService } from './app-service';

function createStep(type: WorkflowStepType = 'show-toast'): WorkflowStep {
  return {
    id: crypto.randomUUID(),
    type,
    toastId: null,
    dialogId: null,
    endpointId: null,
    pageId: null,
    condition: null,
    thenSteps: [],
    elseSteps: [],
    variableName: null,
    variableValue: null,
    responseMapping: [],
    delayMs: null,
    maxAttempts: null,
    passContext: false,
  };
}

type Branch = 'thenSteps' | 'elseSteps';

/** Where a step lives: top level (`parentId` null) or inside a conditional. */
export interface StepLocation {
  step: WorkflowStep;
  parentId: string | null;
  branch: Branch | null;
}

function findStepLocation(
  steps: WorkflowStep[],
  stepId: string,
): StepLocation | null {
  for (const step of steps) {
    if (step.id === stepId) return { step, parentId: null, branch: null };
    for (const branch of ['thenSteps', 'elseSteps'] as const) {
      const nested = step[branch].find(s => s.id === stepId);
      if (nested) return { step: nested, parentId: step.id, branch };
    }
  }
  return null;
}

@Service()
export class WorkflowsService {
  private readonly _appService = inject(AppService);

  private readonly _activeWorkflowId = signal<string | null>(null);

  readonly workflows = computed(() => this._appService.activeApp().workflows);

  /**
   * Unlike `PagesService.activePage`, this does NOT fall back to the first
   * workflow: having zero workflows, or none selected, are both legitimate
   * states here.
   */
  readonly activeWorkflow = computed<Workflow | null>(() => {
    const id = this._activeWorkflowId();
    if (!id) return null;
    return this.workflows().find(w => w.id === id) ?? null;
  });

  private readonly _activeStepId = signal<string | null>(null);

  /**
   * The step selected on the canvas (top-level or inside a branch). Resolved
   * against the active workflow, so a stale id (step deleted, workflow
   * switched) simply yields null.
   */
  readonly activeStep = computed<StepLocation | null>(() => {
    const workflow = this.activeWorkflow();
    const id = this._activeStepId();
    if (!workflow || !id) return null;
    return findStepLocation(workflow.steps, id);
  });

  readonly activeStepId = computed(() => this.activeStep()?.step.id ?? null);

  selectWorkflow(id: string | null): void {
    this._activeWorkflowId.set(id);
    this._activeStepId.set(null);
  }

  selectStep(id: string | null): void {
    this._activeStepId.set(id);
  }

  addWorkflow(data?: Partial<Omit<Workflow, 'id'>>): string {
    const id = crypto.randomUUID();
    const workflow: Workflow = {
      name: 'New Workflow',
      steps: [],
      variables: {},
      trigger: { type: 'manual', pageId: null, endpointId: null },
      ...data,
      id,
    };

    this._appService.updateActiveApp(app => ({
      ...app,
      workflows: [...app.workflows, workflow],
    }));
    return id;
  }

  updateWorkflow(id: string, data: Partial<Omit<Workflow, 'id'>>): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      workflows: app.workflows.map(w => (w.id === id ? { ...w, ...data } : w)),
    }));
  }

  deleteWorkflow(id: string): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      workflows: app.workflows.filter(w => w.id !== id),
    }));
    if (this._activeWorkflowId() === id) {
      this._activeWorkflowId.set(null);
      this._activeStepId.set(null);
    }
  }

  /** Appends a step and returns its id so the caller can select it. */
  addStep(workflowId: string, type?: WorkflowStepType): string {
    const step = createStep(type);
    this._mapSteps(workflowId, steps => [...steps, step]);
    return step.id;
  }

  /**
   * Updates a step wherever it lives (top level or inside a conditional's
   * branch), for callers like the settings panel that only know the id.
   */
  updateStepById(
    workflowId: string,
    stepId: string,
    data: Partial<Omit<WorkflowStep, 'id'>>,
  ): void {
    const patch = (steps: WorkflowStep[]) =>
      steps.map(s => (s.id === stepId ? { ...s, ...data } : s));
    this._mapSteps(workflowId, steps =>
      patch(steps).map(s => ({
        ...s,
        thenSteps: patch(s.thenSteps),
        elseSteps: patch(s.elseSteps),
      })),
    );
  }

  updateStep(
    workflowId: string,
    stepId: string,
    data: Partial<Omit<WorkflowStep, 'id'>>,
  ): void {
    this._mapSteps(workflowId, steps =>
      steps.map(s => (s.id === stepId ? { ...s, ...data } : s)),
    );
  }

  removeStep(workflowId: string, stepId: string): void {
    this._clearSelectionIfWithin(workflowId, stepId);
    this._mapSteps(workflowId, steps => steps.filter(s => s.id !== stepId));
  }

  /** Drops the selection when it is the removed step or one of its branch steps. */
  private _clearSelectionIfWithin(workflowId: string, stepId: string): void {
    const workflow = this.workflows().find(w => w.id === workflowId);
    const selected = this._activeStepId();
    if (!workflow || !selected) return;
    const removed = workflow.steps.find(s => s.id === stepId);
    const doomed = removed
      ? [
          removed.id,
          ...removed.thenSteps.map(s => s.id),
          ...removed.elseSteps.map(s => s.id),
        ]
      : [stepId];
    if (doomed.includes(selected)) this._activeStepId.set(null);
  }

  /** Moves a step one position earlier, if it isn't already first. */
  moveStepUp(workflowId: string, stepId: string): void {
    this._moveStep(workflowId, stepId, -1);
  }

  /** Moves a step one position later, if it isn't already last. */
  moveStepDown(workflowId: string, stepId: string): void {
    this._moveStep(workflowId, stepId, 1);
  }

  private _moveStep(workflowId: string, stepId: string, by: -1 | 1): void {
    const workflow = this.workflows().find(w => w.id === workflowId);
    if (!workflow) return;

    const index = workflow.steps.findIndex(s => s.id === stepId);
    const targetIndex = index + by;
    if (
      index === -1 ||
      targetIndex < 0 ||
      targetIndex >= workflow.steps.length
    ) {
      return;
    }

    this._mapSteps(workflowId, steps => {
      const reordered = [...steps];
      const [moved] = reordered.splice(index, 1);
      reordered.splice(targetIndex, 0, moved);
      return reordered;
    });
  }

  private _mapSteps(
    workflowId: string,
    fn: (steps: WorkflowStep[]) => WorkflowStep[],
  ): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      workflows: app.workflows.map(w =>
        w.id === workflowId ? { ...w, steps: fn(w.steps) } : w,
      ),
    }));
  }

  /**
   * Mutators for a `conditional` step's `thenSteps`/`elseSteps`. The builder
   * UI only ever edits one level of nesting (a branch can't itself contain
   * another conditional's branches), so these are addressed by the owning
   * top-level step's id rather than a general nested path.
   */
  addBranchStep(
    workflowId: string,
    conditionalStepId: string,
    branch: Branch,
    type?: WorkflowStepType,
  ): string {
    const step = createStep(type);
    this._mapBranch(workflowId, conditionalStepId, branch, steps => [
      ...steps,
      step,
    ]);
    return step.id;
  }

  updateBranchStep(
    workflowId: string,
    conditionalStepId: string,
    branch: Branch,
    stepId: string,
    data: Partial<Omit<WorkflowStep, 'id'>>,
  ): void {
    this._mapBranch(workflowId, conditionalStepId, branch, steps =>
      steps.map(s => (s.id === stepId ? { ...s, ...data } : s)),
    );
  }

  removeBranchStep(
    workflowId: string,
    conditionalStepId: string,
    branch: Branch,
    stepId: string,
  ): void {
    if (this._activeStepId() === stepId) this._activeStepId.set(null);
    this._mapBranch(workflowId, conditionalStepId, branch, steps =>
      steps.filter(s => s.id !== stepId),
    );
  }

  private _mapBranch(
    workflowId: string,
    conditionalStepId: string,
    branch: Branch,
    fn: (steps: WorkflowStep[]) => WorkflowStep[],
  ): void {
    this._mapSteps(workflowId, steps =>
      steps.map(s =>
        s.id === conditionalStepId ? { ...s, [branch]: fn(s[branch]) } : s,
      ),
    );
  }
}
