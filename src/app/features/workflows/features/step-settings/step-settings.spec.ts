import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ApisService } from '../../../../shared/services/apis-service';
import { DialogsService } from '../../../../shared/services/dialogs-service';
import { NotificationsService } from '../../../../shared/services/notifications-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import { StepSettings } from './step-settings';

describe('StepSettings', () => {
  let fixture: ComponentFixture<StepSettings>;
  let service: WorkflowsService;
  let el: HTMLElement;
  let wfId: string;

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
      imports: [StepSettings],
    }).compileComponents();

    service = TestBed.inject(WorkflowsService);
    wfId = service.addWorkflow({ name: 'W' });
    service.selectWorkflow(wfId);
    fixture = TestBed.createComponent(StepSettings);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  const byCy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy="${name}"]`)!;

  async function selectStep(id: string | null) {
    service.selectStep(id);
    await fixture.whenStable();
  }

  async function choose(trigger: HTMLElement, label: string) {
    trigger.click();
    await fixture.whenStable();
    Array.from(document.querySelectorAll<HTMLElement>('hlm-select-item'))
      .find(i => i.textContent?.trim() === label)!
      .click();
    await fixture.whenStable();
  }

  async function typeInto(control: HTMLInputElement, value: string) {
    control.value = value;
    control.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it('should always show the Step Settings heading', () => {
    expect(el.querySelector('h2')?.textContent).toContain('Step Settings');
  });

  it('should show an empty state when no step is selected', () => {
    expect(byCy('step-settings-empty').textContent).toContain(
      'Select a step on the canvas',
    );
  });

  it('should show the selected step type as the subtitle', async () => {
    await selectStep(service.addStep(wfId, 'set-variable'));

    expect(el.textContent).toContain('Set variable');
    expect(el.querySelector('[data-cy=step-settings-empty]')).toBeNull();
  });

  it('should return to the empty state when the selection clears', async () => {
    await selectStep(service.addStep(wfId));

    await selectStep(null);

    expect(byCy('step-settings-empty')).not.toBeNull();
  });

  it('should edit the type of a top-level step immediately', async () => {
    const id = service.addStep(wfId);
    await selectStep(id);

    await choose(
      el.querySelector<HTMLElement>(`#step-type-${id}`)!,
      'Navigate',
    );

    expect(service.workflows()[0].steps[0].type).toBe('navigate');
  });

  describe('type-specific fields', () => {
    it('should pick a notification for a show-toast step', async () => {
      const toastId = TestBed.inject(NotificationsService).addNotification({
        name: 'Welcome',
      });
      const id = service.addStep(wfId);
      await selectStep(id);

      await choose(
        el.querySelector<HTMLElement>(`#step-select-${id}`)!,
        'Welcome',
      );

      expect(service.workflows()[0].steps[0].toastId).toBe(toastId);
    });

    it('should pick a dialog for a show-dialog step', async () => {
      const dialogId = TestBed.inject(DialogsService).addDialog({
        name: 'Confirm',
      });
      const id = service.addStep(wfId, 'show-dialog');
      await selectStep(id);

      await choose(
        el.querySelector<HTMLElement>(`#step-dialog-select-${id}`)!,
        'Confirm',
      );

      expect(service.workflows()[0].steps[0].dialogId).toBe(dialogId);
    });

    it('should pick a page for a navigate step', async () => {
      const pageId = TestBed.inject(PagesService).addPage({ name: 'Next' });
      const id = service.addStep(wfId, 'navigate');
      await selectStep(id);

      await choose(
        el.querySelector<HTMLElement>(`#step-page-select-${id}`)!,
        'Next',
      );

      expect(service.workflows()[0].steps[0].pageId).toBe(pageId);
    });

    it('should edit the variable name and value of a set-variable step', async () => {
      const id = service.addStep(wfId, 'set-variable');
      await selectStep(id);

      await typeInto(
        byCy(`step-variable-name-${id}`) as HTMLInputElement,
        'role',
      );
      await typeInto(
        byCy(`step-variable-value-${id}`) as HTMLInputElement,
        'admin',
      );

      expect(service.workflows()[0].steps[0]).toMatchObject({
        variableName: 'role',
        variableValue: 'admin',
      });
    });

    it('should clear a variable name back to null when emptied', async () => {
      const id = service.addStep(wfId, 'set-variable');
      service.updateStepById(wfId, id, { variableName: 'x' });
      await selectStep(id);

      await typeInto(byCy(`step-variable-name-${id}`) as HTMLInputElement, '');

      expect(service.workflows()[0].steps[0].variableName).toBeNull();
    });
  });

  describe('call-api response mapping', () => {
    let id: string;
    const rows = () =>
      el.querySelectorAll('[data-cy^="mapping-variable-"]').length;

    beforeEach(async () => {
      id = service.addStep(wfId, 'call-api');
      await selectStep(id);
    });

    const mappings = () => service.workflows()[0].steps[0].responseMapping;

    it('should show the editor with no rows for a call-api step', () => {
      expect(byCy('response-mapping')).not.toBeNull();
      expect(rows()).toBe(0);
    });

    it('should not show the editor for other step types', async () => {
      const other = service.addStep(wfId, 'navigate');
      await selectStep(other);

      expect(el.querySelector('[data-cy="response-mapping"]')).toBeNull();
    });

    it('should add an empty mapping', async () => {
      byCy('add-response-mapping').click();
      await fixture.whenStable();

      expect(mappings()).toEqual([
        { id: expect.any(String), variable: '', path: '' },
      ]);
      expect(rows()).toBe(1);
    });

    it('should edit the variable and the path', async () => {
      byCy('add-response-mapping').click();
      await fixture.whenStable();
      const mappingId = mappings()[0].id;

      await typeInto(
        byCy(`mapping-variable-${mappingId}`) as HTMLInputElement,
        'who',
      );
      await typeInto(
        byCy(`mapping-path-${mappingId}`) as HTMLInputElement,
        'user.name',
      );

      expect(mappings()[0]).toEqual({
        id: mappingId,
        variable: 'who',
        path: 'user.name',
      });
    });

    it('should keep several mappings apart', async () => {
      byCy('add-response-mapping').click();
      await fixture.whenStable();
      byCy('add-response-mapping').click();
      await fixture.whenStable();
      const [first, second] = mappings();

      await typeInto(
        byCy(`mapping-variable-${second.id}`) as HTMLInputElement,
        'b',
      );

      expect(mappings().find(m => m.id === first.id)?.variable).toBe('');
      expect(mappings().find(m => m.id === second.id)?.variable).toBe('b');
    });

    it('should remove a mapping', async () => {
      byCy('add-response-mapping').click();
      await fixture.whenStable();
      const mappingId = mappings()[0].id;

      byCy(`remove-response-mapping-${mappingId}`).click();
      await fixture.whenStable();

      expect(mappings()).toEqual([]);
      expect(rows()).toBe(0);
    });
  });

  describe('copy, reset and the clicked row', () => {
    const steps = () => service.workflows()[0].steps;

    it('should edit the text a copy-to-clipboard step copies', async () => {
      const id = service.addStep(wfId, 'copy-to-clipboard');
      await selectStep(id);

      await typeInto(
        byCy(`step-copy-text-${id}`) as HTMLInputElement,
        '${row.accountId}',
      );

      expect(steps()[0].variableValue).toBe('${row.accountId}');
    });

    it('should clear the text back to null when emptied', async () => {
      const id = service.addStep(wfId, 'copy-to-clipboard');
      service.updateStepById(wfId, id, { variableValue: 'x' });
      await selectStep(id);

      await typeInto(byCy(`step-copy-text-${id}`) as HTMLInputElement, '');

      expect(steps()[0].variableValue).toBeNull();
    });

    it('should explain what a reset-form step does', async () => {
      const id = service.addStep(wfId, 'reset-form');
      await selectStep(id);

      expect(el.textContent).toContain('Clears everything typed into the app');
    });

    it('should offer to pass the clicked row to a dialog', async () => {
      const id = service.addStep(wfId, 'show-dialog');
      await selectStep(id);
      const box = byCy(`step-pass-context-${id}`);

      (box.querySelector('input, button') ?? box).dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await fixture.whenStable();

      expect(steps()[0].passContext).toBe(true);
      expect(el.textContent).toContain('${row.accountId}');
    });

    it('should offer to pass the clicked row to a page, for a navigate step', async () => {
      const id = service.addStep(wfId, 'navigate');
      await selectStep(id);
      const box = byCy(`step-pass-context-${id}`);

      (box.querySelector('input, button') ?? box).dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await fixture.whenStable();

      expect(steps()[0].passContext).toBe(true);
      expect(el.textContent).toContain('Pass the clicked row to the page');
    });

    it('should edit the field and the value of a set-field step', async () => {
      const id = service.addStep(wfId, 'set-field');
      await selectStep(id);

      await typeInto(
        byCy(`step-field-name-${id}`) as HTMLInputElement,
        'ownerName',
      );
      await typeInto(
        byCy(`step-field-value-${id}`) as HTMLInputElement,
        '${row.ownerName}',
      );

      expect(steps()[0]).toMatchObject({
        variableName: 'ownerName',
        variableValue: '${row.ownerName}',
      });
    });

    it('should clear the field name back to null when emptied', async () => {
      const id = service.addStep(wfId, 'set-field');
      service.updateStepById(wfId, id, { variableName: 'x' });
      await selectStep(id);

      await typeInto(byCy(`step-field-name-${id}`) as HTMLInputElement, '');

      expect(steps()[0].variableName).toBeNull();
    });

    it('should explain what a set-field step does', async () => {
      const id = service.addStep(wfId, 'set-field');
      await selectStep(id);

      expect(el.textContent).toContain(
        "Fills the field with this name in the app's forms",
      );
    });

    it('should not offer it for other steps', async () => {
      const id = service.addStep(wfId, 'delay');
      await selectStep(id);

      expect(
        el.querySelector(`[data-cy="step-pass-context-${id}"]`),
      ).toBeNull();
    });

    it('should say a set-variable value can use other variables', async () => {
      const id = service.addStep(wfId, 'set-variable');
      await selectStep(id);

      expect(
        (byCy(`step-variable-value-${id}`) as HTMLInputElement).placeholder,
      ).toContain('${other}');
    });

    it('should offer the new step types in the type menu', async () => {
      const id = service.addStep(wfId, 'show-toast');
      await selectStep(id);
      el.querySelector<HTMLElement>(`#step-type-${id}`)!.click();
      await fixture.whenStable();

      const options = Array.from(
        document.querySelectorAll('hlm-select-item'),
      ).map(i => i.textContent?.trim());
      expect(options).toEqual(
        expect.arrayContaining(['Copy to clipboard', 'Reset form']),
      );
    });
  });

  describe('delay, refresh-data and repeat-until', () => {
    const steps = () => service.workflows()[0].steps;

    describe('delay', () => {
      let id: string;
      beforeEach(async () => {
        id = service.addStep(wfId, 'delay');
        await selectStep(id);
      });

      it('should show the default wait', () => {
        expect((byCy(`step-delay-${id}`) as HTMLInputElement).value).toBe(
          '1000',
        );
      });

      it('should save the wait as it is typed', async () => {
        await typeInto(byCy(`step-delay-${id}`) as HTMLInputElement, '2500');

        expect(steps()[0].delayMs).toBe(2500);
      });

      it('should store null for an empty box, so the default applies', async () => {
        await typeInto(byCy(`step-delay-${id}`) as HTMLInputElement, '');

        expect(steps()[0].delayMs).toBeNull();
      });

      it('should say how long it can wait at most', () => {
        expect(el.textContent).toContain('Up to 30 seconds');
        expect(byCy(`step-delay-${id}`).getAttribute('max')).toBe('30000');
      });
    });

    describe('refresh-data', () => {
      it('should pick the endpoint to load again', async () => {
        const endpoint = TestBed.inject(ApisService).addApi({
          name: 'Accounts',
        });
        const id = service.addStep(wfId, 'refresh-data');
        await selectStep(id);

        await choose(
          el.querySelector<HTMLElement>(`#step-refresh-select-${id}`)!,
          'Accounts',
        );

        expect(steps()[0].endpointId).toBe(endpoint);
      });

      it('should clear the endpoint with None', async () => {
        const endpoint = TestBed.inject(ApisService).addApi({
          name: 'Accounts',
        });
        const id = service.addStep(wfId, 'refresh-data');
        service.updateStepById(wfId, id, { endpointId: endpoint });
        await selectStep(id);

        await choose(
          el.querySelector<HTMLElement>(`#step-refresh-select-${id}`)!,
          'None',
        );

        expect(steps()[0].endpointId).toBeNull();
      });
    });

    describe('repeat-until', () => {
      let id: string;
      beforeEach(async () => {
        id = service.addStep(wfId, 'repeat-until');
        await selectStep(id);
      });

      it('should explain that it is capped', () => {
        expect(el.textContent).toContain('can never run forever');
      });

      it('should edit the condition like a conditional', async () => {
        await typeInto(
          byCy(`condition-variable-${id}`) as HTMLInputElement,
          'status',
        );
        await choose(
          el.querySelector<HTMLElement>(`#condition-operator-${id}`)!,
          'Equals',
        );
        await typeInto(
          byCy(`condition-value-${id}`) as HTMLInputElement,
          'DONE',
        );

        expect(steps()[0].condition).toEqual({
          variable: 'status',
          operator: 'eq',
          value: 'DONE',
        });
      });

      it('should hide the value box for a unary operator', async () => {
        await choose(
          el.querySelector<HTMLElement>(`#condition-operator-${id}`)!,
          'Is truthy',
        );

        expect(
          el.querySelector(`[data-cy="condition-value-${id}"]`),
        ).toBeNull();
      });

      it('should show the default tries and wait', () => {
        expect((byCy(`step-attempts-${id}`) as HTMLInputElement).value).toBe(
          '10',
        );
        expect((byCy(`step-delay-${id}`) as HTMLInputElement).value).toBe(
          '1000',
        );
      });

      it('should save the most tries and the wait', async () => {
        await typeInto(byCy(`step-attempts-${id}`) as HTMLInputElement, '4');
        await typeInto(byCy(`step-delay-${id}`) as HTMLInputElement, '250');

        expect(steps()[0]).toMatchObject({ maxAttempts: 4, delayMs: 250 });
      });

      it('should bound the inputs at the hard limits', () => {
        expect(byCy(`step-attempts-${id}`).getAttribute('max')).toBe('50');
        expect(byCy(`step-attempts-${id}`).getAttribute('min')).toBe('1');
        expect(byCy(`step-delay-${id}`).getAttribute('max')).toBe('30000');
      });
    });

    it('should offer the new types in the type menu', async () => {
      const id = service.addStep(wfId, 'show-toast');
      await selectStep(id);
      el.querySelector<HTMLElement>(`#step-type-${id}`)!.click();
      await fixture.whenStable();

      const options = Array.from(
        document.querySelectorAll('hlm-select-item'),
      ).map(i => i.textContent?.trim());
      expect(options).toEqual(
        expect.arrayContaining(['Delay', 'Refresh data', 'Repeat until']),
      );
    });
  });

  describe('conditional step', () => {
    let id: string;

    beforeEach(async () => {
      id = service.addStep(wfId, 'conditional');
      await selectStep(id);
    });

    it('should edit variable, operator and value', async () => {
      await typeInto(
        byCy(`condition-variable-${id}`) as HTMLInputElement,
        'role',
      );
      await choose(
        el.querySelector<HTMLElement>(`#condition-operator-${id}`)!,
        'Not equals',
      );
      await typeInto(
        byCy(`condition-value-${id}`) as HTMLInputElement,
        'admin',
      );

      expect(service.workflows()[0].steps[0].condition).toEqual({
        variable: 'role',
        operator: 'neq',
        value: 'admin',
      });
    });

    it('should hide the value input for unary operators', async () => {
      expect(
        el.querySelector(`[data-cy=condition-value-${id}]`),
      ).not.toBeNull();

      await choose(
        el.querySelector<HTMLElement>(`#condition-operator-${id}`)!,
        'Is truthy',
      );

      expect(el.querySelector(`[data-cy=condition-value-${id}]`)).toBeNull();
    });
  });

  describe('branch steps', () => {
    let condId: string;
    let branchId: string;

    beforeEach(async () => {
      condId = service.addStep(wfId, 'conditional');
      branchId = service.addBranchStep(wfId, condId, 'thenSteps');
      await selectStep(branchId);
    });

    it('should edit a branch step in place', async () => {
      const toastId = TestBed.inject(NotificationsService).addNotification({
        name: 'Hi',
      });

      await choose(
        el.querySelector<HTMLElement>(`#step-select-${branchId}`)!,
        'Hi',
      );

      expect(service.workflows()[0].steps[0].thenSteps[0].toastId).toBe(
        toastId,
      );
    });

    it('should not offer conditional as a branch step type', async () => {
      el.querySelector<HTMLElement>(`#step-type-${branchId}`)!.click();
      await fixture.whenStable();

      const labels = Array.from(
        document.querySelectorAll('hlm-select-item'),
      ).map(i => i.textContent?.trim());
      expect(labels).not.toContain('Conditional');
      expect(labels).toContain('Navigate');
    });

    it('should not show move controls for a branch step', () => {
      expect(el.querySelector('[data-cy^=move-step-]')).toBeNull();
    });
  });

  describe('reordering', () => {
    let first: string;
    let second: string;

    beforeEach(async () => {
      first = service.addStep(wfId);
      second = service.addStep(wfId);
      await selectStep(first);
    });

    const order = () => service.workflows()[0].steps.map(s => s.id);

    it('should disable Move up for the first step and enable Move down', () => {
      expect(
        (byCy(`move-step-up-${first}`) as HTMLButtonElement).disabled,
      ).toBe(true);
      expect(
        (byCy(`move-step-down-${first}`) as HTMLButtonElement).disabled,
      ).toBe(false);
    });

    it('should disable Move down for the last step', async () => {
      await selectStep(second);

      expect(
        (byCy(`move-step-down-${second}`) as HTMLButtonElement).disabled,
      ).toBe(true);
    });

    it('should move the selected step down and keep it selected', async () => {
      byCy(`move-step-down-${first}`).click();
      await fixture.whenStable();

      expect(order()).toEqual([second, first]);
      expect(service.activeStepId()).toBe(first);
      expect(
        (byCy(`move-step-down-${first}`) as HTMLButtonElement).disabled,
      ).toBe(true);
    });

    it('should move the selected step up', async () => {
      await selectStep(second);

      byCy(`move-step-up-${second}`).click();
      await fixture.whenStable();

      expect(order()).toEqual([second, first]);
    });
  });
});
