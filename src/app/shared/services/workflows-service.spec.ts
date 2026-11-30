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
        trigger: { type: 'manual', pageId: null },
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
});
