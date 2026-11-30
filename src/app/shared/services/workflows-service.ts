import { computed, inject, Service, signal } from '@angular/core';
import { Workflow, WorkflowStep } from '../models/workflow.schema';
import { AppService } from './app-service';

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

  selectWorkflow(id: string | null): void {
    this._activeWorkflowId.set(id);
  }

  addWorkflow(data?: Partial<Omit<Workflow, 'id'>>): string {
    const id = crypto.randomUUID();
    const workflow: Workflow = {
      name: 'New Workflow',
      steps: [],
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
    }
  }

  addStep(workflowId: string): void {
    const step: WorkflowStep = {
      id: crypto.randomUUID(),
      type: 'show-toast',
      toastId: null,
      dialogId: null,
      endpointId: null,
      pageId: null,
    };
    this._mapSteps(workflowId, steps => [...steps, step]);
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
    this._mapSteps(workflowId, steps => steps.filter(s => s.id !== stepId));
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
}
