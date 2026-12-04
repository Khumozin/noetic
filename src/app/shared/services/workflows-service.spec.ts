import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppService } from './app-service';
import { WorkflowsService } from './workflows-service';

describe('WorkflowsService', () => {
  let service: WorkflowsService;
  let apps: AppService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    TestBed.configureTestingModule({});
    apps = TestBed.inject(AppService);
    service = TestBed.inject(WorkflowsService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('workflows', () => {
    it('should start empty', () => {
      expect(service.workflows()).toEqual([]);
    });

    it('should reflect the active app workflows', () => {
      const id = service.addWorkflow({ name: 'A' });
      expect(service.workflows().map(w => w.id)).toEqual([id]);

      apps.createApp('Two');
      expect(service.workflows()).toEqual([]); // Two's own, unrelated app

      apps.selectApp(apps.apps()[0].id);
      expect(service.workflows().map(w => w.id)).toEqual([id]);
    });
  });

  describe('selectWorkflow / activeWorkflow', () => {
    it('should default to null when nothing is selected', () => {
      service.addWorkflow();

      expect(service.activeWorkflow()).toBeNull();
    });

    it('should select the matching workflow', () => {
      const id = service.addWorkflow({ name: 'A' });

      service.selectWorkflow(id);

      expect(service.activeWorkflow()?.id).toBe(id);
    });

    it('should not fall back to the first workflow when the selected one is gone', () => {
      const id = service.addWorkflow({ name: 'A' });
      service.selectWorkflow(id);

      service.deleteWorkflow(id);

      expect(service.activeWorkflow()).toBeNull();
      expect(service.workflows()).toEqual([]);
    });
  });

  describe('addWorkflow', () => {
    it('should apply sensible defaults', () => {
      const id = service.addWorkflow();

      expect(service.workflows()[0]).toEqual({
        id,
        name: 'New Workflow',
        steps: [],
        variables: {},
        trigger: { type: 'manual', pageId: null, endpointId: null },
      });
    });

    it('should accept overrides', () => {
      service.addWorkflow({ name: 'Greeting' });

      expect(service.workflows()[0]).toEqual(
        expect.objectContaining({ name: 'Greeting' }),
      );
    });
  });

  describe('updateWorkflow', () => {
    it('should merge the given fields', () => {
      const id = service.addWorkflow({ name: 'A' });

      service.updateWorkflow(id, { name: 'B' });

      expect(service.workflows()[0]).toEqual(
        expect.objectContaining({ name: 'B' }),
      );
    });
  });

  describe('deleteWorkflow', () => {
    it('should remove the workflow, even if it is the only one', () => {
      const id = service.addWorkflow();

      service.deleteWorkflow(id);

      expect(service.workflows()).toEqual([]);
    });

    it('should leave other workflows untouched', () => {
      const first = service.addWorkflow({ name: 'A' });
      service.addWorkflow({ name: 'B' });

      service.deleteWorkflow(first);

      expect(service.workflows()).toHaveLength(1);
      expect(service.workflows()[0].name).toBe('B');
    });
  });

  describe('step mutators', () => {
    it('should append a show-toast step with no toast selected', () => {
      const id = service.addWorkflow();

      service.addStep(id);

      expect(service.workflows()[0].steps).toHaveLength(1);
      expect(service.workflows()[0].steps[0]).toEqual(
        expect.objectContaining({ type: 'show-toast', toastId: null }),
      );
    });

    it('should patch only the targeted step', () => {
      const id = service.addWorkflow();
      service.addStep(id);
      service.addStep(id);
      const [first, second] = service.workflows()[0].steps;

      service.updateStep(id, second.id, { toastId: 'n1' });

      expect(service.workflows()[0].steps[0]).toEqual(
        expect.objectContaining({ id: first.id, toastId: null }),
      );
      expect(service.workflows()[0].steps[1]).toEqual(
        expect.objectContaining({ id: second.id, toastId: 'n1' }),
      );
    });

    it('should remove only the targeted step', () => {
      const id = service.addWorkflow();
      service.addStep(id);
      service.addStep(id);
      const [first, second] = service.workflows()[0].steps;

      service.removeStep(id, first.id);

      expect(service.workflows()[0].steps).toEqual([second]);
    });

    it('should move a step up, and no-op when already first', () => {
      const id = service.addWorkflow();
      service.addStep(id);
      service.addStep(id);
      const [first, second] = service.workflows()[0].steps;

      service.moveStepUp(id, second.id);
      expect(service.workflows()[0].steps.map(s => s.id)).toEqual([
        second.id,
        first.id,
      ]);

      service.moveStepUp(id, second.id);
      expect(service.workflows()[0].steps.map(s => s.id)).toEqual([
        second.id,
        first.id,
      ]);
    });

    it('should move a step down, and no-op when already last', () => {
      const id = service.addWorkflow();
      service.addStep(id);
      service.addStep(id);
      const [first, second] = service.workflows()[0].steps;

      service.moveStepDown(id, first.id);
      expect(service.workflows()[0].steps.map(s => s.id)).toEqual([
        second.id,
        first.id,
      ]);

      service.moveStepDown(id, first.id);
      expect(service.workflows()[0].steps.map(s => s.id)).toEqual([
        second.id,
        first.id,
      ]);
    });
  });

  describe('step selection', () => {
    let wfId: string;

    beforeEach(() => {
      wfId = service.addWorkflow({ name: 'A' });
      service.selectWorkflow(wfId);
    });

    it('should have no active step initially', () => {
      expect(service.activeStep()).toBeNull();
      expect(service.activeStepId()).toBeNull();
    });

    it('should select a top-level step', () => {
      const id = service.addStep(wfId);

      service.selectStep(id);

      expect(service.activeStepId()).toBe(id);
      expect(service.activeStep()).toMatchObject({
        parentId: null,
        branch: null,
      });
    });

    it('should select a step inside a conditional branch and report where it lives', () => {
      const condId = service.addStep(wfId, 'conditional');
      const thenId = service.addBranchStep(wfId, condId, 'thenSteps');
      const elseId = service.addBranchStep(wfId, condId, 'elseSteps');

      service.selectStep(thenId);
      expect(service.activeStep()).toMatchObject({
        parentId: condId,
        branch: 'thenSteps',
      });

      service.selectStep(elseId);
      expect(service.activeStep()).toMatchObject({
        parentId: condId,
        branch: 'elseSteps',
      });
    });

    it('should clear the selection when the workflow changes', () => {
      service.selectStep(service.addStep(wfId));
      const other = service.addWorkflow({ name: 'B' });

      service.selectWorkflow(other);

      expect(service.activeStep()).toBeNull();
    });

    it('should clear the selection when the selected workflow is deleted', () => {
      service.selectStep(service.addStep(wfId));

      service.deleteWorkflow(wfId);

      expect(service.activeStepId()).toBeNull();
    });

    it('should clear the selection when the selected step is removed', () => {
      const id = service.addStep(wfId);
      service.selectStep(id);

      service.removeStep(wfId, id);

      expect(service.activeStepId()).toBeNull();
    });

    it('should clear the selection when a conditional holding the selected branch step is removed', () => {
      const condId = service.addStep(wfId, 'conditional');
      service.selectStep(service.addBranchStep(wfId, condId, 'thenSteps'));

      service.removeStep(wfId, condId);

      expect(service.activeStepId()).toBeNull();
    });

    it('should keep an unrelated selection when another step is removed', () => {
      const keep = service.addStep(wfId);
      const drop = service.addStep(wfId);
      service.selectStep(keep);

      service.removeStep(wfId, drop);

      expect(service.activeStepId()).toBe(keep);
    });

    it('should clear the selection when the selected branch step is removed', () => {
      const condId = service.addStep(wfId, 'conditional');
      const thenId = service.addBranchStep(wfId, condId, 'thenSteps');
      service.selectStep(thenId);

      service.removeBranchStep(wfId, condId, 'thenSteps', thenId);

      expect(service.activeStepId()).toBeNull();
    });
  });

  describe('typed step creation', () => {
    let wfId: string;

    beforeEach(() => {
      wfId = service.addWorkflow({ name: 'A' });
    });

    it('should default a new step to show-toast', () => {
      service.addStep(wfId);

      expect(service.workflows()[0].steps[0].type).toBe('show-toast');
    });

    it('should create a step of the requested type and return its id', () => {
      const id = service.addStep(wfId, 'set-variable');

      expect(service.workflows()[0].steps[0]).toMatchObject({
        id,
        type: 'set-variable',
      });
    });

    it('should create a typed branch step and return its id', () => {
      const condId = service.addStep(wfId, 'conditional');

      const id = service.addBranchStep(wfId, condId, 'elseSteps', 'navigate');

      expect(service.workflows()[0].steps[0].elseSteps[0]).toMatchObject({
        id,
        type: 'navigate',
      });
    });
  });

  describe('updateStepById', () => {
    let wfId: string;

    beforeEach(() => {
      wfId = service.addWorkflow({ name: 'A' });
    });

    it('should update a top-level step', () => {
      const id = service.addStep(wfId);

      service.updateStepById(wfId, id, { type: 'navigate', pageId: 'p1' });

      expect(service.workflows()[0].steps[0]).toMatchObject({
        type: 'navigate',
        pageId: 'p1',
      });
    });

    it('should update a branch step without touching its siblings', () => {
      const condId = service.addStep(wfId, 'conditional');
      const first = service.addBranchStep(wfId, condId, 'thenSteps');
      const second = service.addBranchStep(wfId, condId, 'thenSteps');

      service.updateStepById(wfId, second, { toastId: 't1' });

      const then = service.workflows()[0].steps[0].thenSteps;
      expect(then.find(s => s.id === second)?.toastId).toBe('t1');
      expect(then.find(s => s.id === first)?.toastId).toBeNull();
    });

    it('should be a no-op for an unknown id', () => {
      service.addStep(wfId);
      const before = service.workflows()[0].steps;

      service.updateStepById(wfId, 'missing', { type: 'navigate' });

      expect(service.workflows()[0].steps).toEqual(before);
    });
  });
});
