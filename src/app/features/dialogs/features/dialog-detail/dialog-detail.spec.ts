import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { DialogsService } from '../../../../shared/services/dialogs-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import DialogDetail from './dialog-detail';

describe('DialogDetail', () => {
  let component: DialogDetail;
  let fixture: ComponentFixture<DialogDetail>;
  let service: DialogsService;
  let pages: PagesService;
  let workflows: WorkflowsService;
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
      imports: [DialogDetail],
    }).compileComponents();

    service = TestBed.inject(DialogsService);
    pages = TestBed.inject(PagesService);
    workflows = TestBed.inject(WorkflowsService);
    fixture = TestBed.createComponent(DialogDetail);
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
    el.querySelector<HTMLElement>(`[data-cy=${name}]`)!;

  async function type(id: string, value: string) {
    const control = input(id);
    control.value = value;
    control.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function click(target: HTMLElement) {
    target.click();
    await fixture.whenStable();
  }

  async function choose(trigger: HTMLElement, label: string) {
    await click(trigger);
    const item = Array.from(
      document.querySelectorAll<HTMLElement>('hlm-select-item'),
    ).find(i => i.textContent?.trim() === label)!;
    await click(item);
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show an empty state when no dialog is selected', () => {
    expect(el.textContent).toContain('Select a dialog to edit its settings.');
    expect(el.querySelector('form')).toBeNull();
  });

  describe('with a selected dialog', () => {
    let id: string;

    beforeEach(async () => {
      id = service.addDialog({ name: 'Confirm' });
      service.selectDialog(id);
      await fixture.whenStable();
    });

    it('should show the form with the dialog values', () => {
      expect(input('dialog-name').value).toBe('Confirm');
      expect(input('dialog-title').value).toBe('Dialog title');
      expect(input('dialog-size').textContent).toContain('MD');
    });

    it('should save a valid edit', async () => {
      const success = vi.spyOn(toast, 'success');

      await type('dialog-name', 'Renamed');
      await click(formButton('Save'));

      expect(service.dialogs()[0].name).toBe('Renamed');
      expect(success).toHaveBeenCalledOnce();
    });

    it('should reject an empty name', async () => {
      await type('dialog-name', '');
      await click(formButton('Save'));

      expect(el.textContent).toContain('Enter a dialog name.');
      expect(service.dialogs()[0].name).toBe('Confirm');
    });

    it('should link the dialog to a page immediately, no Save needed', async () => {
      const pageId = pages.addPage({ name: 'Form' });
      await fixture.whenStable();

      await choose(input('dialog-content-page'), 'Form');

      expect(service.dialogs()[0].contentPageId).toBe(pageId);
    });

    it('should add, edit, reorder, and remove actions', async () => {
      await click(dataCy('add-action'));
      expect(service.dialogs()[0].actions).toHaveLength(1);
      expect(service.dialogs()[0].actions[0]).toEqual(
        expect.objectContaining({ action: 'close', variant: 'default' }),
      );

      const actionId = service.dialogs()[0].actions[0].id;
      await choose(input(`dialog-action-type-${actionId}`), 'Submit');
      expect(service.dialogs()[0].actions[0].action).toBe('submit');

      await click(dataCy('add-action'));
      expect(service.dialogs()[0].actions).toHaveLength(2);

      await click(
        dataCy(`move-action-down-${service.dialogs()[0].actions[0].id}`),
      );
      expect(service.dialogs()[0].actions[1].action).toBe('submit');

      await click(dataCy('remove-action'));
      expect(service.dialogs()[0].actions).toHaveLength(1);
    });

    it('should list workflows as selectable action types', async () => {
      workflows.addWorkflow({ name: 'Greet' });
      await click(dataCy('add-action'));
      const actionId = service.dialogs()[0].actions[0].id;
      await fixture.whenStable();

      await click(input(`dialog-action-type-${actionId}`));
      const labels = Array.from(
        document.querySelectorAll('hlm-select-item'),
      ).map(i => i.textContent?.trim());

      expect(labels).toEqual(['Close', 'Submit', 'Greet']);
    });

    it('should switch to a different dialog when selection changes', async () => {
      const other = service.addDialog({ name: 'Other' });
      await type('dialog-name', 'Unsaved edit');

      service.selectDialog(other);
      await fixture.whenStable();

      expect(input('dialog-name').value).toBe('Other');
      expect(service.dialogs()[0].name).toBe('Confirm');
    });
  });

  describe('an action whose workflow was deleted', () => {
    it('should say the workflow is missing instead of showing its id', async () => {
      const dialogId = service.addDialog({ name: 'Confirm' });
      service.selectDialog(dialogId);
      const workflowId = workflows.addWorkflow({ name: 'Doomed' });
      service.addAction(dialogId);
      const actionId = service.dialogs()[0].actions[0].id;
      service.updateAction(dialogId, actionId, { action: workflowId });
      workflows.deleteWorkflow(workflowId);
      await fixture.whenStable();

      const trigger = el.querySelector(`#dialog-action-type-${actionId}`)!;

      expect(trigger.textContent).toContain('Missing workflow');
      expect(trigger.textContent).not.toContain(workflowId);
    });

    it('should name an existing workflow normally', async () => {
      const dialogId = service.addDialog({ name: 'Confirm' });
      service.selectDialog(dialogId);
      const workflowId = workflows.addWorkflow({ name: 'Greet' });
      service.addAction(dialogId);
      const actionId = service.dialogs()[0].actions[0].id;
      service.updateAction(dialogId, actionId, { action: workflowId });
      await fixture.whenStable();

      expect(
        el.querySelector(`#dialog-action-type-${actionId}`)!.textContent,
      ).toContain('Greet');
    });
  });

  describe('workflow action options', () => {
    let dialogId: string;
    let actionId: string;

    beforeEach(async () => {
      dialogId = service.addDialog({ name: 'Add account' });
      service.selectDialog(dialogId);
      service.addAction(dialogId);
      actionId = service.dialogs()[0].actions[0].id;
      await fixture.whenStable();
    });
    const action = () => service.dialogs()[0].actions[0];
    const cy = (name: string) =>
      el.querySelector<HTMLElement>(`[data-cy="${name}"]`);
    const box = (name: string) =>
      cy(name)!.querySelector<HTMLElement>('input, button') ?? cy(name)!;

    it('should not offer them for a Close action', () => {
      expect(cy(`action-submits-${actionId}`)).toBeNull();
      expect(cy(`action-closes-${actionId}`)).toBeNull();
    });

    describe('for a workflow action', () => {
      beforeEach(async () => {
        const wf = workflows.addWorkflow({ name: 'Create' });
        service.updateAction(dialogId, actionId, { action: wf });
        await fixture.whenStable();
      });

      it('should offer both, off by default', () => {
        expect(cy(`action-submits-${actionId}`)).not.toBeNull();
        expect(cy(`action-closes-${actionId}`)).not.toBeNull();
        expect(action().submitsForm).toBeUndefined();
      });

      it('should switch “Check the form first” on and off', async () => {
        box(`action-submits-${actionId}`).click();
        await fixture.whenStable();
        expect(action().submitsForm).toBe(true);

        box(`action-submits-${actionId}`).click();
        await fixture.whenStable();
        expect(action().submitsForm).toBe(false);
      });

      it('should switch “Close when it worked” on', async () => {
        box(`action-closes-${actionId}`).click();
        await fixture.whenStable();

        expect(action().closeWhenDone).toBe(true);
      });

      it('should label both for assistive technology', () => {
        expect(
          el.querySelector(`label[for="dialog-action-submits-${actionId}"]`)!
            .textContent,
        ).toContain('Check the form first');
        expect(
          el.querySelector(`label[for="dialog-action-closes-${actionId}"]`)!
            .textContent,
        ).toContain('Close when it worked');
      });
    });
  });

  describe('action selects', () => {
    it('should be labelled for assistive tech, since the rows have no visible label', async () => {
      const dialogId = service.addDialog({ name: 'Confirm' });
      service.selectDialog(dialogId);
      service.addAction(dialogId);
      service.addAction(dialogId);
      await fixture.whenStable();
      const [first, second] = service.dialogs()[0].actions;

      const labelFor = (id: string) =>
        el.querySelector(`label[for="${id}"]`)?.textContent?.trim();

      expect(labelFor(`dialog-action-type-${first.id}`)).toBe(
        'What action 1 does',
      );
      expect(labelFor(`dialog-action-variant-${first.id}`)).toBe(
        'Style of action 1',
      );
      expect(labelFor(`dialog-action-variant-${second.id}`)).toBe(
        'Style of action 2',
      );
    });

    it('should point each label at a real select button', async () => {
      const dialogId = service.addDialog({ name: 'Confirm' });
      service.selectDialog(dialogId);
      service.addAction(dialogId);
      await fixture.whenStable();

      for (const label of Array.from(
        el.querySelectorAll('label[for^="dialog-action-"]'),
      )) {
        const target = el.querySelector(`#${label.getAttribute('for')}`);
        expect(target?.tagName).toBe('BUTTON');
      }
    });

    it('should hide the labels visually', async () => {
      const dialogId = service.addDialog({ name: 'Confirm' });
      service.selectDialog(dialogId);
      service.addAction(dialogId);
      await fixture.whenStable();

      const label = el.querySelector('label[for^="dialog-action-variant-"]')!;
      expect(label.classList.contains('sr-only')).toBe(true);
    });
  });
});
