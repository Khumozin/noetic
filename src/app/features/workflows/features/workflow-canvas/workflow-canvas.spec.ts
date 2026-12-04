import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ApisService } from '../../../../shared/services/apis-service';
import { NotificationsService } from '../../../../shared/services/notifications-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import { WorkflowCanvas } from './workflow-canvas';

describe('WorkflowCanvas', () => {
  let fixture: ComponentFixture<WorkflowCanvas>;
  let service: WorkflowsService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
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
      imports: [WorkflowCanvas],
    }).compileComponents();

    service = TestBed.inject(WorkflowsService);
    fixture = TestBed.createComponent(WorkflowCanvas);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    document
      .querySelectorAll('.cdk-overlay-container *')
      .forEach(n => n.remove());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const nameInput = () => el.querySelector<HTMLInputElement>('#workflow-name')!;
  const cards = () => el.querySelectorAll('[data-cy^=step-card-]');
  const byCy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy="${name}"]`)!;

  async function openAndPick(trigger: HTMLElement, cy: string) {
    trigger.click();
    await fixture.whenStable();
    document.querySelector<HTMLElement>(`[data-cy="${cy}"]`)!.click();
    await fixture.whenStable();
  }

  async function select(id: string | null) {
    service.selectWorkflow(id);
    await fixture.whenStable();
  }

  describe('empty states', () => {
    it('should say there are no workflows when the app has none', () => {
      expect(byCy('workflow-canvas-empty').textContent).toContain(
        'No workflows yet',
      );
    });

    it('should ask for a selection when workflows exist but none is selected', async () => {
      service.addWorkflow({ name: 'A' });
      await fixture.whenStable();

      expect(byCy('workflow-canvas-empty').textContent).toContain(
        'Select a workflow',
      );
      expect(nameInput()).toBeNull();
    });
  });

  describe('with a selected workflow', () => {
    let id: string;

    beforeEach(async () => {
      id = service.addWorkflow({ name: 'Greeting' });
      await select(id);
    });

    it('should show the editable name and the trigger card', () => {
      expect(nameInput().value).toBe('Greeting');
      expect(el.querySelector('app-workflow-trigger-card')).not.toBeNull();
    });

    it('should show no step cards for an empty workflow, just the add control', () => {
      expect(cards()).toHaveLength(0);
      expect(byCy('add-step')).not.toBeNull();
    });

    it('should render connectors as decorative', async () => {
      service.addStep(id);
      await fixture.whenStable();

      const connectors = el.querySelectorAll('.animate-wf-flow');
      expect(connectors.length).toBeGreaterThan(0);
      connectors.forEach(c =>
        expect(c.parentElement?.getAttribute('aria-hidden')).toBe('true'),
      );
    });

    describe('adding steps', () => {
      it('should add a step of the chosen type and select it', async () => {
        await openAndPick(byCy('add-step'), 'add-step-set-variable');

        const step = service.workflows()[0].steps[0];
        expect(step.type).toBe('set-variable');
        expect(service.activeStepId()).toBe(step.id);
        expect(cards()).toHaveLength(1);
      });

      it('should offer conditional at the top level', async () => {
        byCy('add-step').click();
        await fixture.whenStable();

        expect(
          document.querySelector('[data-cy="add-step-conditional"]'),
        ).not.toBeNull();
      });
    });

    describe('removing steps', () => {
      it('should remove a step from its card', async () => {
        service.addStep(id);
        await fixture.whenStable();

        byCy('remove-step').click();
        await fixture.whenStable();

        expect(service.workflows()[0].steps).toHaveLength(0);
        expect(cards()).toHaveLength(0);
      });
    });

    describe('selecting steps', () => {
      it('should select a step when its card is clicked', async () => {
        const stepId = service.addStep(id);
        await fixture.whenStable();

        byCy(`step-card-${stepId}`).click();
        await fixture.whenStable();

        expect(service.activeStepId()).toBe(stepId);
        expect(byCy(`step-card-${stepId}`).getAttribute('aria-pressed')).toBe(
          'true',
        );
      });
    });

    describe('conditional branches', () => {
      let condId: string;

      beforeEach(async () => {
        condId = service.addStep(id, 'conditional');
        await fixture.whenStable();
      });

      it('should show Then and Else groups only under a conditional', () => {
        const headings = Array.from(el.querySelectorAll('h4')).map(h =>
          h.textContent?.trim(),
        );
        expect(headings).toEqual(['Then', 'Else']);
        expect(
          el.querySelector('[role=group][aria-label="Then branch"]'),
        ).not.toBeNull();
      });

      it('should color Then as success and Else as destructive', () => {
        const [then, otherwise] = Array.from(el.querySelectorAll('h4'));
        expect(then.classList.contains('text-success')).toBe(true);
        expect(otherwise.classList.contains('text-destructive')).toBe(true);
      });

      it('should add a typed step to the Then branch and select it', async () => {
        await openAndPick(
          byCy(`add-then-step-${condId}`),
          `add-then-step-${condId}-navigate`,
        );

        const then = service.workflows()[0].steps[0].thenSteps;
        expect(then).toHaveLength(1);
        expect(then[0].type).toBe('navigate');
        expect(service.activeStepId()).toBe(then[0].id);
      });

      it('should add to the Else branch independently of Then', async () => {
        await openAndPick(
          byCy(`add-else-step-${condId}`),
          `add-else-step-${condId}-show-dialog`,
        );

        const step = service.workflows()[0].steps[0];
        expect(step.thenSteps).toHaveLength(0);
        expect(step.elseSteps.map(s => s.type)).toEqual(['show-dialog']);
      });

      it('should not offer conditional inside a branch', async () => {
        byCy(`add-then-step-${condId}`).click();
        await fixture.whenStable();

        expect(
          document.querySelector(
            `[data-cy="add-then-step-${condId}-conditional"]`,
          ),
        ).toBeNull();
      });

      it('should select and remove a branch step from its card', async () => {
        const thenId = service.addBranchStep(id, condId, 'thenSteps');
        await fixture.whenStable();

        byCy(`step-card-${thenId}`).click();
        await fixture.whenStable();
        expect(service.activeStepId()).toBe(thenId);

        byCy(`step-card-${thenId}`)
          .parentElement!.querySelector<HTMLElement>('[data-cy=remove-step]')!
          .click();
        await fixture.whenStable();

        expect(service.workflows()[0].steps[0].thenSteps).toHaveLength(0);
        expect(service.activeStepId()).toBeNull();
      });
    });

    describe('renaming', () => {
      async function typeName(value: string, blur = true) {
        const input = nameInput();
        input.value = value;
        input.dispatchEvent(new Event('input'));
        if (blur) input.dispatchEvent(new Event('blur'));
        await fixture.whenStable();
      }

      it('should save a valid name on blur', async () => {
        await typeName('Renamed');

        expect(service.workflows()[0].name).toBe('Renamed');
      });

      it('should trim the saved name', async () => {
        await typeName('  Padded  ');

        expect(service.workflows()[0].name).toBe('Padded');
      });

      it('should not save until the field loses focus', async () => {
        await typeName('Draft', false);

        expect(service.workflows()[0].name).toBe('Greeting');
      });

      it('should show an error and then snap back when the name is blank', async () => {
        await typeName('   ', false);
        expect(el.querySelector('[role=alert]')).not.toBeNull();

        nameInput().dispatchEvent(new Event('blur'));
        await fixture.whenStable();

        expect(service.workflows()[0].name).toBe('Greeting');
        expect(nameInput().value).toBe('Greeting');
        expect(el.querySelector('[role=alert]')).toBeNull();
      });

      it('should show the other workflow name after switching', async () => {
        const other = service.addWorkflow({ name: 'Other' });

        await select(other);

        expect(nameInput().value).toBe('Other');
      });
    });

    describe('Run workflow', () => {
      it('should show for a manual trigger', () => {
        expect(byCy('run-workflow')).not.toBeNull();
      });

      it('should hide for any other trigger', async () => {
        service.updateWorkflow(id, {
          trigger: { type: 'page-enter', pageId: null, endpointId: null },
        });
        await fixture.whenStable();

        expect(el.querySelector('[data-cy=run-workflow]')).toBeNull();
      });

      it('should fire the configured toast', async () => {
        const toastId = TestBed.inject(NotificationsService).addNotification({
          name: 'Saved',
        });
        const stepId = service.addStep(id);
        service.updateStepById(id, stepId, { toastId });
        await fixture.whenStable();
        const info = vi.spyOn(toast, 'info');

        byCy('run-workflow').click();
        await fixture.whenStable();

        expect(info).toHaveBeenCalledOnce();
      });

      it('should toast the endpoint name for a call-api step', async () => {
        const endpointId = TestBed.inject(ApisService).addApi({
          name: 'List users',
          method: 'GET',
          url: '/api/users',
        });
        const stepId = service.addStep(id, 'call-api');
        service.updateStepById(id, stepId, { endpointId });
        await fixture.whenStable();
        const info = vi.spyOn(toast, 'info');

        byCy('run-workflow').click();
        await fixture.whenStable();

        expect(info).toHaveBeenCalledWith(
          'List users called',
          expect.objectContaining({ description: 'GET /api/users' }),
        );
      });

      it('should select the target page for a navigate step', async () => {
        const pages = TestBed.inject(PagesService);
        const pageId = pages.addPage({ name: 'Confirmation' });
        const stepId = service.addStep(id, 'navigate');
        service.updateStepById(id, stepId, { pageId });
        await fixture.whenStable();

        byCy('run-workflow').click();
        await fixture.whenStable();

        expect(pages.activePage()?.id).toBe(pageId);
      });
    });
  });

  describe('repeat-until steps', () => {
    let id: string;
    let repeatId: string;

    beforeEach(async () => {
      id = service.addWorkflow({ name: 'W' });
      service.selectWorkflow(id);
      repeatId = service.addStep(id, 'repeat-until');
      await fixture.whenStable();
    });

    it('should show a Repeat group, and no Then/Else', () => {
      const headings = Array.from(el.querySelectorAll('h4')).map(h =>
        h.textContent?.trim(),
      );

      expect(headings).toEqual(['Repeat']);
      expect(
        el.querySelector('[role=group][aria-label="Repeat branch"]'),
      ).not.toBeNull();
    });

    it('should add a step to the repeat and select it', async () => {
      await openAndPick(
        byCy(`add-repeat-step-${repeatId}`),
        `add-repeat-step-${repeatId}-call-api`,
      );

      const inner = service.workflows()[0].steps[0].thenSteps;
      expect(inner.map(s => s.type)).toEqual(['call-api']);
      expect(service.activeStepId()).toBe(inner[0].id);
    });

    it('should not offer nested repeats or conditionals inside', async () => {
      byCy(`add-repeat-step-${repeatId}`).click();
      await fixture.whenStable();

      expect(
        document.querySelector(
          `[data-cy="add-repeat-step-${repeatId}-repeat-until"]`,
        ),
      ).toBeNull();
      expect(
        document.querySelector(
          `[data-cy="add-repeat-step-${repeatId}-conditional"]`,
        ),
      ).toBeNull();
      expect(
        document.querySelector(`[data-cy="add-repeat-step-${repeatId}-delay"]`),
      ).not.toBeNull();
    });

    it('should remove a step from the repeat', async () => {
      const inner = service.addBranchStep(id, repeatId, 'thenSteps', 'delay');
      await fixture.whenStable();

      el.querySelector<HTMLElement>(
        `[data-cy=step-card-${inner}] ~ [data-cy=remove-step]`,
      )?.click();
      service.removeBranchStep(id, repeatId, 'thenSteps', inner);
      await fixture.whenStable();

      expect(service.workflows()[0].steps[0].thenSteps).toEqual([]);
    });

    it('should offer the new step types in the main menu', async () => {
      byCy('add-step').click();
      await fixture.whenStable();

      for (const type of ['delay', 'refresh-data', 'repeat-until']) {
        expect(
          document.querySelector(`[data-cy="add-step-${type}"]`),
        ).not.toBeNull();
      }
    });
  });
});
