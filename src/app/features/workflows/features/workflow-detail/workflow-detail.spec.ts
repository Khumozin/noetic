import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { DialogsService } from '../../../../shared/services/dialogs-service';
import { NotificationsService } from '../../../../shared/services/notifications-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import WorkflowDetail from './workflow-detail';

describe('WorkflowDetail', () => {
  let component: WorkflowDetail;
  let fixture: ComponentFixture<WorkflowDetail>;
  let service: WorkflowsService;
  let notifications: NotificationsService;
  let dialogs: DialogsService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    // the select's overlay panel needs these, which jsdom doesn't implement
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );

    await TestBed.configureTestingModule({
      imports: [WorkflowDetail],
    }).compileComponents();

    service = TestBed.inject(WorkflowsService);
    notifications = TestBed.inject(NotificationsService);
    dialogs = TestBed.inject(DialogsService);
    fixture = TestBed.createComponent(WorkflowDetail);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const input = (id: string) => el.querySelector<HTMLInputElement>(`#${id}`)!;
  const formButton = (label: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('form button')).find(
      b => b.textContent?.trim() === label,
    )!;
  const dataCy = (name: string) =>
    el.querySelector<HTMLButtonElement>(`[data-cy=${name}]`)!;
  const stepSelectTrigger = (stepId: string) =>
    el.querySelector<HTMLButtonElement>(`#step-select-${stepId}`)!;
  const stepTypeTrigger = (stepId: string) =>
    el.querySelector<HTMLButtonElement>(`#step-type-${stepId}`)!;
  const stepDialogSelectTrigger = (stepId: string) =>
    el.querySelector<HTMLButtonElement>(`#step-dialog-select-${stepId}`)!;

  async function type(id: string, value: string, blur = true) {
    const control = input(id);
    control.value = value;
    control.dispatchEvent(new Event('input'));
    if (blur) control.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function click(target: HTMLElement) {
    target.click();
    await fixture.whenStable();
  }

  // the select panel portals to document.body, outside the fixture's element
  async function chooseNotification(trigger: HTMLElement, label: string) {
    await click(trigger);
    const item = Array.from(
      document.querySelectorAll<HTMLElement>('hlm-select-item'),
    ).find(i => i.textContent?.trim() === label)!;
    await click(item);
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show an empty state when no workflow is selected', () => {
    expect(el.textContent).toContain('Select a workflow to edit its settings.');
    expect(el.querySelector('form')).toBeNull();
  });

  describe('with a selected workflow', () => {
    let id: string;

    beforeEach(async () => {
      id = service.addWorkflow({ name: 'Greeting' });
      service.selectWorkflow(id);
      await fixture.whenStable();
    });

    it('should show the form with the workflow name', () => {
      expect(input('workflow-name').value).toBe('Greeting');
    });

    it('should disable Save and Reset until something changes', () => {
      expect(formButton('Save').disabled).toBe(true);
      expect(formButton('Reset').disabled).toBe(true);
    });

    it('should save a valid name edit', async () => {
      const success = vi.spyOn(toast, 'success');

      await type('workflow-name', 'Renamed');
      await click(formButton('Save'));

      expect(service.workflows()[0].name).toBe('Renamed');
      expect(success).toHaveBeenCalledOnce();
    });

    it('should restore the saved name on Reset', async () => {
      await type('workflow-name', 'Renamed');

      await click(formButton('Reset'));

      expect(input('workflow-name').value).toBe('Greeting');
      expect(service.workflows()[0].name).toBe('Greeting');
      expect(formButton('Save').disabled).toBe(true);
    });

    it('should reject an empty name', async () => {
      await type('workflow-name', '');
      await click(formButton('Save'));

      expect(el.textContent).toContain('Enter a workflow name.');
      expect(service.workflows()[0].name).toBe('Greeting');
    });

    it('should add a step from the Add step button', async () => {
      await click(dataCy('add-step'));

      expect(service.workflows()[0].steps).toHaveLength(1);
      expect(service.workflows()[0].steps[0]).toEqual(
        expect.objectContaining({ type: 'show-toast', toastId: null }),
      );
    });

    describe('with a step', () => {
      let stepId: string;
      let notificationId: string;

      beforeEach(async () => {
        notificationId = notifications.addNotification({ name: 'Saved' });
        service.addStep(id);
        await fixture.whenStable();
        stepId = service.workflows()[0].steps[0].id;
      });

      it('should pick a notification for the step', async () => {
        await chooseNotification(stepSelectTrigger(stepId), 'Saved');

        expect(service.workflows()[0].steps[0].toastId).toBe(notificationId);
      });

      it('should remove the step', async () => {
        await click(dataCy('remove-step'));

        expect(service.workflows()[0].steps).toEqual([]);
      });

      it('should reorder steps up and down', async () => {
        service.addStep(id);
        await fixture.whenStable();
        const secondId = service.workflows()[0].steps[1].id;

        await click(dataCy(`move-step-down-${stepId}`));

        expect(service.workflows()[0].steps.map(s => s.id)).toEqual([
          secondId,
          stepId,
        ]);
      });

      it('should run the workflow and fire the configured toast', async () => {
        await chooseNotification(stepSelectTrigger(stepId), 'Saved');
        const info = vi.spyOn(toast, 'info'); // default variant for a new notification

        await click(dataCy('run-workflow'));

        expect(info).toHaveBeenCalledOnce();
      });

      it('should switch the step to show-dialog and show the dialog picker', async () => {
        await chooseNotification(stepTypeTrigger(stepId), 'Show dialog');

        expect(service.workflows()[0].steps[0].type).toBe('show-dialog');
        expect(el.querySelector(`#step-select-${stepId}`)).toBeNull();
        expect(stepDialogSelectTrigger(stepId)).not.toBeNull();
      });

      it('should pick a dialog for a show-dialog step', async () => {
        const dialogId = dialogs.addDialog({ name: 'Confirm' });
        await chooseNotification(stepTypeTrigger(stepId), 'Show dialog');

        await chooseNotification(stepDialogSelectTrigger(stepId), 'Confirm');

        expect(service.workflows()[0].steps[0].dialogId).toBe(dialogId);
      });

      it('should not throw running a show-dialog step with no dialog picked', async () => {
        await chooseNotification(stepTypeTrigger(stepId), 'Show dialog');

        await expect(click(dataCy('run-workflow'))).resolves.not.toThrow();
      });
    });

    it('should switch to a different workflow when selection changes', async () => {
      const other = service.addWorkflow({ name: 'Other' });
      await type('workflow-name', 'Unsaved edit', false);

      service.selectWorkflow(other);
      await fixture.whenStable();

      expect(input('workflow-name').value).toBe('Other');
      expect(service.workflows()[0].name).toBe('Greeting');
    });
  });
});
