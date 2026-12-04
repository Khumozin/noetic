import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { WorkflowStep } from '../../../../../../shared/models/workflow.schema';
import { ApisService } from '../../../../../../shared/services/apis-service';
import { DialogsService } from '../../../../../../shared/services/dialogs-service';
import { NotificationsService } from '../../../../../../shared/services/notifications-service';
import { PagesService } from '../../../../../../shared/services/pages-service';
import { WorkflowStepCard } from './workflow-step-card';

function makeStep(patch: Partial<WorkflowStep> = {}): WorkflowStep {
  return {
    id: 's1',
    type: 'show-toast',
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
    ...patch,
  };
}

@Component({
  imports: [WorkflowStepCard],
  template: `
    <app-workflow-step-card
      [step]="step()"
      [active]="active()"
      (picked)="picked.push($event)"
      (remove)="removed.push($event)" />
  `,
})
class Host {
  step = signal(makeStep());
  active = signal(false);
  picked: string[] = [];
  removed: string[] = [];
}

describe('WorkflowStepCard', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [Host],
    }).compileComponents();
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  const summary = () =>
    el.querySelector('[data-cy^=step-summary-]')!.textContent!.trim();
  const selectButton = () =>
    el.querySelector<HTMLButtonElement>('[data-cy^=step-card-]')!;
  const removeButton = () =>
    el.querySelector<HTMLButtonElement>('[data-cy=remove-step]')!;

  async function setStep(patch: Partial<WorkflowStep>) {
    host.step.set(makeStep(patch));
    await fixture.whenStable();
  }

  it('should show the step type label', () => {
    expect(el.textContent).toContain('Show toast');
  });

  it('should emit picked with the step id when the card is clicked', () => {
    selectButton().click();

    expect(host.picked).toEqual(['s1']);
  });

  it('should emit remove with the step id from the delete button', () => {
    removeButton().click();

    expect(host.removed).toEqual(['s1']);
    expect(host.picked).toEqual([]);
  });

  it('should expose selection through aria-pressed', async () => {
    expect(selectButton().getAttribute('aria-pressed')).toBe('false');

    host.active.set(true);
    await fixture.whenStable();

    expect(selectButton().getAttribute('aria-pressed')).toBe('true');
  });

  it('should give the delete button an accessible name', () => {
    expect(removeButton().getAttribute('aria-label')).toBe(
      'Remove Show toast step',
    );
  });

  it('should hide decorative icons from assistive tech', () => {
    el.querySelectorAll('ng-icon').forEach(icon =>
      expect(icon.getAttribute('aria-hidden')).toBe('true'),
    );
  });

  describe('summary', () => {
    it('should prompt for a notification when none is picked', () => {
      expect(summary()).toBe('No notification selected');
    });

    it('should name the picked notification, not its id', async () => {
      const id = TestBed.inject(NotificationsService).addNotification({
        name: 'Welcome',
      });

      await setStep({ toastId: id });

      expect(summary()).toBe('Welcome');
    });

    it('should name the picked dialog', async () => {
      const id = TestBed.inject(DialogsService).addDialog({ name: 'Confirm' });

      await setStep({ type: 'show-dialog', dialogId: id });

      expect(summary()).toBe('Confirm');
    });

    it('should prompt for an endpoint, then name it', async () => {
      await setStep({ type: 'call-api' });
      expect(summary()).toBe('No endpoint selected');

      const id = TestBed.inject(ApisService).addApi({ name: 'List users' });
      await setStep({ type: 'call-api', endpointId: id });

      expect(summary()).toBe('List users');
    });

    it('should name the navigate target page', async () => {
      const id = TestBed.inject(PagesService).addPage({ name: 'Checkout' });

      await setStep({ type: 'navigate', pageId: id });

      expect(summary()).toBe('→ Checkout');
    });

    it('should prompt for a page when a navigate step has none', async () => {
      await setStep({ type: 'navigate' });

      expect(summary()).toBe('No page selected');
    });

    it('should show a set-variable assignment', async () => {
      await setStep({
        type: 'set-variable',
        variableName: 'role',
        variableValue: 'admin',
      });

      expect(summary()).toBe('role = admin');
    });

    it('should prompt when a set-variable step has no variable', async () => {
      await setStep({ type: 'set-variable' });

      expect(summary()).toBe('No variable set');
    });

    it('should summarize a conditional comparison', async () => {
      await setStep({
        type: 'conditional',
        condition: { variable: 'role', operator: 'eq', value: 'admin' },
      });

      expect(summary()).toBe('role == admin');
    });

    it('should omit the value for unary operators', async () => {
      await setStep({
        type: 'conditional',
        condition: { variable: 'ready', operator: 'truthy', value: '' },
      });

      expect(summary()).toBe('ready is truthy');
    });

    it('should prompt when a conditional has no condition', async () => {
      await setStep({ type: 'conditional' });

      expect(summary()).toBe('No condition set');
    });
  });

  describe('delay, refresh-data and repeat-until steps', () => {
    it('should name each type', async () => {
      await setStep({ type: 'delay' });
      expect(el.textContent).toContain('Delay');
      await setStep({ type: 'refresh-data' });
      expect(el.textContent).toContain('Refresh data');
      await setStep({ type: 'repeat-until' });
      expect(el.textContent).toContain('Repeat until');
    });

    it('should summarise a delay', async () => {
      await setStep({ type: 'delay', delayMs: 2500 });

      expect(summary()).toBe('Wait 2.5 s');
    });

    it('should show a short delay in milliseconds', async () => {
      await setStep({ type: 'delay', delayMs: 300 });

      expect(summary()).toBe('Wait 300 ms');
    });

    it('should show the default wait when none is set', async () => {
      await setStep({ type: 'delay', delayMs: null });

      expect(summary()).toBe('Wait 1 s');
    });

    it('should name the endpoint a refresh-data step reloads', async () => {
      const id = TestBed.inject(ApisService).addApi({ name: 'Accounts' });
      await setStep({ type: 'refresh-data', endpointId: id });

      expect(summary()).toBe('Accounts');
    });

    it('should say when a refresh-data step has no endpoint', async () => {
      await setStep({ type: 'refresh-data', endpointId: null });

      expect(summary()).toBe('No endpoint selected');
    });

    it('should summarise the condition and the cap of a repeat-until', async () => {
      await setStep({
        type: 'repeat-until',
        condition: { variable: 'status', operator: 'eq', value: 'DONE' },
        maxAttempts: 6,
      });

      expect(summary()).toBe('status == DONE · up to 6 tries');
    });

    it('should show the default number of tries', async () => {
      await setStep({ type: 'repeat-until', maxAttempts: null });

      expect(summary()).toContain('up to 10 tries');
    });
  });
});
