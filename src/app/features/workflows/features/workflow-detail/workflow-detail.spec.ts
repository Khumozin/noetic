import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ApisService } from '../../../../shared/services/apis-service';
import { DialogsService } from '../../../../shared/services/dialogs-service';
import { NotificationsService } from '../../../../shared/services/notifications-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import WorkflowDetail from './workflow-detail';

describe('WorkflowDetail', () => {
  let component: WorkflowDetail;
  let fixture: ComponentFixture<WorkflowDetail>;
  let service: WorkflowsService;
  let notifications: NotificationsService;
  let dialogs: DialogsService;
  let apis: ApisService;
  let pages: PagesService;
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
    apis = TestBed.inject(ApisService);
    pages = TestBed.inject(PagesService);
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
  const dataCyInput = (name: string) =>
    el.querySelector<HTMLInputElement>(`[data-cy=${name}]`)!;
  const conditionOperatorTrigger = (stepId: string) =>
    el.querySelector<HTMLButtonElement>(`#condition-operator-${stepId}`)!;
  const stepSelectTrigger = (stepId: string) =>
    el.querySelector<HTMLButtonElement>(`#step-select-${stepId}`)!;
  const stepTypeTrigger = (stepId: string) =>
    el.querySelector<HTMLButtonElement>(`#step-type-${stepId}`)!;
  const stepDialogSelectTrigger = (stepId: string) =>
    el.querySelector<HTMLButtonElement>(`#step-dialog-select-${stepId}`)!;
  const stepEndpointSelectTrigger = (stepId: string) =>
    el.querySelector<HTMLButtonElement>(`#step-endpoint-select-${stepId}`)!;
  const stepPageSelectTrigger = (stepId: string) =>
    el.querySelector<HTMLButtonElement>(`#step-page-select-${stepId}`)!;

  async function type(id: string, value: string, blur = true) {
    const control = input(id);
    control.value = value;
    control.dispatchEvent(new Event('input'));
    if (blur) control.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function typeEl(control: HTMLInputElement, value: string) {
    control.value = value;
    control.dispatchEvent(new Event('input'));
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

    it('should default the trigger to manual with no page picker', () => {
      expect(input('workflow-trigger').textContent).toContain('Manual');
      expect(el.querySelector('#workflow-trigger-page')).toBeNull();
    });

    it('should switch the trigger to page-enter and show a page picker', async () => {
      await chooseNotification(input('workflow-trigger'), 'Page enter');

      expect(service.workflows()[0].trigger.type).toBe('page-enter');
      expect(el.querySelector('#workflow-trigger-page')).not.toBeNull();
    });

    it('should pick a page for the page-enter trigger', async () => {
      const pageId = pages.addPage({ name: 'Landing' });
      await fixture.whenStable();
      await chooseNotification(input('workflow-trigger'), 'Page enter');

      await chooseNotification(input('workflow-trigger-page'), 'Landing');

      expect(service.workflows()[0].trigger).toEqual({
        type: 'page-enter',
        pageId,
      });
    });

    it('should hide the page picker again when switching away from page-enter', async () => {
      await chooseNotification(input('workflow-trigger'), 'Page enter');
      await chooseNotification(input('workflow-trigger'), 'Manual');

      expect(el.querySelector('#workflow-trigger-page')).toBeNull();
      expect(service.workflows()[0].trigger.type).toBe('manual');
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

      it('should switch the step to call-api and pick an endpoint', async () => {
        const endpointId = apis.addApi({
          name: 'List users',
          method: 'GET',
          url: '/api/users',
        });
        await chooseNotification(stepTypeTrigger(stepId), 'Call api');

        expect(service.workflows()[0].steps[0].type).toBe('call-api');
        await chooseNotification(
          stepEndpointSelectTrigger(stepId),
          'List users',
        );

        expect(service.workflows()[0].steps[0].endpointId).toBe(endpointId);
      });

      it('should run a call-api step and toast the endpoint name', async () => {
        apis.addApi({ name: 'List users', method: 'GET', url: '/api/users' });
        await chooseNotification(stepTypeTrigger(stepId), 'Call api');
        await chooseNotification(
          stepEndpointSelectTrigger(stepId),
          'List users',
        );
        const info = vi.spyOn(toast, 'info');

        await click(dataCy('run-workflow'));

        expect(info).toHaveBeenCalledWith(
          'List users called',
          expect.objectContaining({ description: 'GET /api/users' }),
        );
      });

      it('should switch the step to navigate and pick a page', async () => {
        const pageId = pages.addPage({ name: 'Confirmation' });
        await fixture.whenStable();
        await chooseNotification(stepTypeTrigger(stepId), 'Navigate');

        expect(service.workflows()[0].steps[0].type).toBe('navigate');
        await chooseNotification(stepPageSelectTrigger(stepId), 'Confirmation');

        expect(service.workflows()[0].steps[0].pageId).toBe(pageId);
      });

      it('should run a navigate step and select the target page', async () => {
        const pageId = pages.addPage({ name: 'Confirmation' });
        await fixture.whenStable();
        await chooseNotification(stepTypeTrigger(stepId), 'Navigate');
        await chooseNotification(stepPageSelectTrigger(stepId), 'Confirmation');

        await click(dataCy('run-workflow'));

        expect(pages.activePage()?.id).toBe(pageId);
      });

      it('should switch the step to set-variable and edit name/value', async () => {
        await chooseNotification(stepTypeTrigger(stepId), 'Set variable');

        expect(service.workflows()[0].steps[0].type).toBe('set-variable');

        await typeEl(dataCyInput(`step-variable-name-${stepId}`), 'role');
        await typeEl(dataCyInput(`step-variable-value-${stepId}`), 'admin');

        expect(service.workflows()[0].steps[0]).toEqual(
          expect.objectContaining({
            variableName: 'role',
            variableValue: 'admin',
          }),
        );
      });

      it('should switch the step to conditional and set the condition', async () => {
        await chooseNotification(stepTypeTrigger(stepId), 'Conditional');

        expect(service.workflows()[0].steps[0].type).toBe('conditional');

        await typeEl(dataCyInput(`condition-variable-${stepId}`), 'role');
        await chooseNotification(conditionOperatorTrigger(stepId), 'Equals');
        await typeEl(dataCyInput(`condition-value-${stepId}`), 'admin');

        expect(service.workflows()[0].steps[0].condition).toEqual({
          variable: 'role',
          operator: 'eq',
          value: 'admin',
        });
      });

      it('should add, pick, and remove a step inside the Then branch', async () => {
        const toastId = notifications.addNotification({ name: 'Then toast' });
        await chooseNotification(stepTypeTrigger(stepId), 'Conditional');

        await click(dataCy(`add-then-step-${stepId}`));
        expect(service.workflows()[0].steps[0].thenSteps).toHaveLength(1);
        const branchStepId = service.workflows()[0].steps[0].thenSteps[0].id;

        await chooseNotification(stepSelectTrigger(branchStepId), 'Then toast');
        expect(service.workflows()[0].steps[0].thenSteps[0].toastId).toBe(
          toastId,
        );

        await click(dataCy('remove-then-step'));
        expect(service.workflows()[0].steps[0].thenSteps).toEqual([]);
      });

      it('should run the correct branch of a conditional step', async () => {
        await chooseNotification(stepTypeTrigger(stepId), 'Conditional');
        await typeEl(dataCyInput(`condition-variable-${stepId}`), 'role');
        await chooseNotification(conditionOperatorTrigger(stepId), 'Equals');
        await typeEl(dataCyInput(`condition-value-${stepId}`), 'admin');

        notifications.addNotification({
          name: 'Then toast',
          title: 'Then fired',
        });
        notifications.addNotification({
          name: 'Else toast',
          title: 'Else fired',
        });
        await click(dataCy(`add-then-step-${stepId}`));
        const thenStepId = service.workflows()[0].steps[0].thenSteps[0].id;
        await chooseNotification(stepSelectTrigger(thenStepId), 'Then toast');

        await click(dataCy(`add-else-step-${stepId}`));
        const elseStepId = service.workflows()[0].steps[0].elseSteps[0].id;
        await chooseNotification(stepSelectTrigger(elseStepId), 'Else toast');

        const info = vi.spyOn(toast, 'info');
        service.updateWorkflow(id, { variables: { role: 'admin' } });

        await click(dataCy('run-workflow'));

        expect(info).toHaveBeenCalledWith('Then fired', expect.anything());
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
