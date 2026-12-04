import { DIALOG_DATA } from '@angular/cdk/dialog';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ApisService } from '../../services/apis-service';
import { DialogsService } from '../../services/dialogs-service';
import { FormStateService } from '../../services/form-state-service';
import { NotificationsService } from '../../services/notifications-service';
import { PagesService } from '../../services/pages-service';
import { WorkflowsService } from '../../services/workflows-service';
import { DialogRenderer } from './dialog-renderer';

describe('DialogRenderer', () => {
  let fixture: ComponentFixture<DialogRenderer>;
  let el: HTMLElement;
  let dialogs: DialogsService;
  let pages: PagesService;
  let workflows: WorkflowsService;
  let notifications: NotificationsService;
  let close: ReturnType<typeof vi.fn<(result?: unknown) => void>>;
  let dialogId: string;

  // mutated per-test before createComponent; injected by reference, so the
  // component picks up whatever this holds at construction time
  const context: { dialogId: string; close: (result?: unknown) => void } = {
    dialogId: '',
    close: () => undefined,
  };

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });

    close = vi.fn<(result?: unknown) => void>();
    context.close = close;

    await TestBed.configureTestingModule({
      imports: [DialogRenderer],
      providers: [
        { provide: DIALOG_DATA, useValue: context },
        {
          provide: BrnDialogRef,
          useValue: {
            dialogId: 1,
            registerDescription: () => undefined,
            unregisterDescription: () => undefined,
          },
        },
      ],
    }).compileComponents();

    dialogs = TestBed.inject(DialogsService);
    pages = TestBed.inject(PagesService);
    workflows = TestBed.inject(WorkflowsService);
    notifications = TestBed.inject(NotificationsService);

    dialogId = dialogs.addDialog({
      title: 'Confirm action',
      description: 'Are you sure?',
    });
    context.dialogId = dialogId;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function createComponent() {
    fixture = TestBed.createComponent(DialogRenderer);
    el = fixture.nativeElement;
  }

  it('should render the title and description', async () => {
    createComponent();
    await fixture.whenStable();

    expect(el.textContent).toContain('Confirm action');
    expect(el.textContent).toContain('Are you sure?');
  });

  it('should show a fallback when no page is linked', async () => {
    createComponent();
    await fixture.whenStable();

    expect(el.textContent).toContain('This dialog has no page linked.');
  });

  it("should render the linked page's content", async () => {
    const pageId = pages.addPage({ name: 'Form', rows: [] });
    dialogs.updateDialog(dialogId, { contentPageId: pageId });
    createComponent();
    await fixture.whenStable();

    expect(el.querySelector('app-form-preview')).toBeTruthy();
    expect(el.textContent).not.toContain('This dialog has no page linked.');
  });

  it('should close the dialog for a "close" action', async () => {
    dialogs.addAction(dialogId);
    const actionId = dialogs.dialogs()[0].actions[0].id;
    dialogs.updateAction(dialogId, actionId, {
      label: 'Close',
      action: 'close',
    });
    createComponent();
    await fixture.whenStable();

    el.querySelector<HTMLButtonElement>('button')!.click();

    expect(close).toHaveBeenCalledOnce();
  });

  it('should run the linked workflow for a workflow action, without closing', async () => {
    const notificationId = notifications.addNotification({ name: 'Saved' });
    const workflowId = workflows.addWorkflow({ name: 'Greet' });
    workflows.addStep(workflowId);
    workflows.updateStep(workflowId, workflows.workflows()[0].steps[0].id, {
      toastId: notificationId,
    });
    dialogs.addAction(dialogId);
    const actionId = dialogs.dialogs()[0].actions[0].id;
    dialogs.updateAction(dialogId, actionId, {
      label: 'Greet',
      action: workflowId,
    });
    const info = vi.spyOn(toast, 'info'); // default notification variant
    createComponent();
    await fixture.whenStable();

    el.querySelector<HTMLButtonElement>('button')!.click();

    expect(info).toHaveBeenCalledOnce();
    expect(close).not.toHaveBeenCalled();
  });

  describe('action semantics', () => {
    function addAction(
      label: string,
      action: string,
      variant: 'default' | 'outline' | 'destructive' | 'ghost' = 'default',
    ): string {
      dialogs.addAction(dialogId);
      const actions = dialogs.dialogs()[0].actions;
      const id = actions[actions.length - 1].id;
      dialogs.updateAction(dialogId, id, { label, action, variant });
      return id;
    }

    const button = (id: string) =>
      el.querySelector<HTMLButtonElement>(`[data-cy="dialog-action-${id}"]`)!;

    function workflowWithToast(name: string): string {
      const notificationId = notifications.addNotification({
        name,
        title: `${name} fired`,
      });
      const workflowId = workflows.addWorkflow({ name });
      const stepId = workflows.addStep(workflowId);
      workflows.updateStepById(workflowId, stepId, { toastId: notificationId });
      return workflowId;
    }

    describe('close', () => {
      it('should close the dialog', async () => {
        const id = addAction('Cancel', 'close');
        createComponent();
        await fixture.whenStable();

        button(id).click();

        expect(close).toHaveBeenCalledOnce();
      });

      it('should treat the older submit action the same way', async () => {
        const id = addAction('Done', 'submit');
        createComponent();
        await fixture.whenStable();

        button(id).click();

        expect(close).toHaveBeenCalledOnce();
      });

      it('should not run any workflow', async () => {
        workflowWithToast('Never');
        const info = vi.spyOn(toast, 'info');
        const id = addAction('Cancel', 'close');
        createComponent();
        await fixture.whenStable();

        button(id).click();

        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('workflow', () => {
      it('should run the workflow each time it is clicked', async () => {
        const info = vi.spyOn(toast, 'info');
        const id = addAction('Go', workflowWithToast('Go'));
        createComponent();
        await fixture.whenStable();

        button(id).click();
        button(id).click();

        expect(info).toHaveBeenCalledTimes(2);
      });

      it('should leave the dialog open', async () => {
        const id = addAction('Go', workflowWithToast('Go'));
        createComponent();
        await fixture.whenStable();

        button(id).click();

        expect(close).not.toHaveBeenCalled();
      });

      it('should run only the clicked action workflow', async () => {
        const info = vi.spyOn(toast, 'info');
        const first = workflowWithToast('First');
        const second = workflowWithToast('Second');
        addAction('One', first);
        const secondId = addAction('Two', second);
        createComponent();
        await fixture.whenStable();

        button(secondId).click();

        expect(info).toHaveBeenCalledOnce();
        expect(info).toHaveBeenCalledWith('Second fired', expect.anything());
      });

      it('should be enabled while its workflow exists', async () => {
        const id = addAction('Go', workflowWithToast('Go'));
        createComponent();
        await fixture.whenStable();

        expect(button(id).disabled).toBe(false);
        expect(button(id).hasAttribute('title')).toBe(false);
      });
    });

    describe('a workflow that was deleted', () => {
      let brokenId: string;
      let goodId: string;

      beforeEach(async () => {
        const gone = workflowWithToast('Gone');
        brokenId = addAction('Broken', gone);
        goodId = addAction('Cancel', 'close');
        workflows.deleteWorkflow(gone);
        createComponent();
        await fixture.whenStable();
      });

      it('should disable the action and say why', () => {
        expect(button(brokenId).disabled).toBe(true);
        expect(button(brokenId).getAttribute('title')).toBe(
          'The workflow for this action was deleted',
        );
      });

      it('should do nothing when clicked', () => {
        const info = vi.spyOn(toast, 'info');

        button(brokenId).click();

        expect(info).not.toHaveBeenCalled();
        expect(close).not.toHaveBeenCalled();
      });

      it('should leave the other actions working', () => {
        expect(button(goodId).disabled).toBe(false);

        button(goodId).click();

        expect(close).toHaveBeenCalledOnce();
      });

      it('should still show the action label', () => {
        expect(button(brokenId).textContent?.trim()).toBe('Broken');
      });
    });

    describe('variants', () => {
      const VARIANT_CLASS: Record<string, string> = {
        default: 'bg-primary',
        outline: 'bg-background',
        destructive: 'text-destructive',
        ghost: 'hover:bg-muted',
      };

      it.each(['default', 'outline', 'destructive', 'ghost'] as const)(
        'should render a %s action with that style',
        async variant => {
          const id = addAction('Styled', 'close', variant);
          createComponent();
          await fixture.whenStable();

          expect(button(id).classList.contains(VARIANT_CLASS[variant])).toBe(
            true,
          );
        },
      );

      it('should give every variant a different look', async () => {
        const ids = (
          ['default', 'outline', 'destructive', 'ghost'] as const
        ).map(v => addAction(v, 'close', v));
        createComponent();
        await fixture.whenStable();

        const looks = new Set(ids.map(id => button(id).className));
        expect(looks.size).toBe(4);
      });

      it('should not apply another variant look to an action', async () => {
        const id = addAction('Plain', 'close', 'default');
        createComponent();
        await fixture.whenStable();

        expect(button(id).classList.contains('text-destructive')).toBe(false);
      });
    });

    describe('rendering', () => {
      it('should render actions in their saved order with their labels', async () => {
        addAction('First', 'close');
        addAction('Second', 'close');
        addAction('Third', 'close');
        createComponent();
        await fixture.whenStable();

        const labels = Array.from(
          el.querySelectorAll('[data-cy^="dialog-action-"]'),
        ).map(b => b.textContent?.trim());
        expect(labels).toEqual(['First', 'Second', 'Third']);
      });

      it('should render plain buttons that never submit a form', async () => {
        const id = addAction('Go', 'close');
        createComponent();
        await fixture.whenStable();

        expect(button(id).getAttribute('type')).toBe('button');
      });

      it('should render no buttons for a dialog without actions', async () => {
        createComponent();
        await fixture.whenStable();

        expect(el.querySelector('[data-cy^="dialog-action-"]')).toBeNull();
      });
    });
  });

  describe('opened for a row', () => {
    const withContext = (variables?: Record<string, string>) => {
      (context as { variables?: Record<string, string> }).variables = variables;
    };
    afterEach(() => withContext(undefined));

    const addWorkflowToast = (title: string) => {
      const toastId = notifications.addNotification({ name: title, title });
      const id = workflows.addWorkflow({ name: title });
      workflows.updateStepById(id, workflows.addStep(id, 'show-toast'), {
        toastId,
      });
      return id;
    };
    const addAction = (workflowId: string, patch = {}) => {
      dialogs.addAction(dialogId);
      const action = dialogs
        .dialogs()
        .find(d => d.id === dialogId)!
        .actions.at(-1)!;
      dialogs.updateAction(dialogId, action.id, {
        action: workflowId,
        ...patch,
      });
      return action.id;
    };
    const press = async (actionId: string) => {
      createComponent();
      await fixture.whenStable();
      el.querySelector<HTMLElement>(
        `[data-cy="dialog-action-${actionId}"]`,
      )!.click();
      await fixture.whenStable();
      await new Promise(resolve => setTimeout(resolve));
    };

    it('should show the row in the dialog’s page text', async () => {
      const page = pages.addPage({
        name: 'Detail',
        rows: [
          {
            id: 'r',
            fields: [
              {
                id: 'h',
                type: 'heading',
                label: 'H',
                content: 'Owner ${row.owner}',
                required: false,
              },
            ],
          },
        ],
      });
      dialogs.updateDialog(dialogId, { contentPageId: page });
      withContext({ 'row.owner': 'Ada' });
      createComponent();
      await fixture.whenStable();

      expect(el.textContent).toContain('Owner Ada');
    });

    it('should hand the row to an action’s workflow', async () => {
      const info = vi.spyOn(toast, 'info');
      const workflow = addWorkflowToast('Hi ${row.owner}');
      withContext({ 'row.owner': 'Ada' });

      await press(addAction(workflow));

      expect(info).toHaveBeenCalledWith('Hi Ada', expect.anything());
    });

    it('should keep the dialog open after a workflow action by default', async () => {
      const workflow = addWorkflowToast('x');

      await press(addAction(workflow));

      expect(close).not.toHaveBeenCalled();
    });

    describe('Close when it worked', () => {
      it('should close once the workflow has run to the end', async () => {
        const workflow = addWorkflowToast('ok');

        await press(addAction(workflow, { closeWhenDone: true }));

        expect(close).toHaveBeenCalledOnce();
      });

      it('should stay open when a step failed, so it can be tried again', async () => {
        const failing = workflows.addWorkflow({ name: 'Fails' });
        const api = TestBed.inject(ApisService).addApi({
          name: 'Bad',
          url: 'not a url',
          useMock: false,
        });
        workflows.updateStepById(
          failing,
          workflows.addStep(failing, 'call-api'),
          { endpointId: api },
        );

        await press(addAction(failing, { closeWhenDone: true }));

        expect(close).not.toHaveBeenCalled();
      });
    });

    describe('Check the form first', () => {
      const withRequiredField = () => {
        const page = pages.addPage({
          name: 'Form',
          rows: [
            {
              id: 'r',
              fields: [
                { id: 'f', type: 'text', label: 'Owner name', required: true },
              ],
            },
          ],
        });
        dialogs.updateDialog(dialogId, { contentPageId: page });
      };

      it('should not run the workflow while a required field is empty, and say which', async () => {
        const info = vi.spyOn(toast, 'info');
        withRequiredField();
        const workflow = addWorkflowToast('ran');

        await press(
          addAction(workflow, { submitsForm: true, closeWhenDone: true }),
        );

        expect(info).not.toHaveBeenCalled();
        expect(close).not.toHaveBeenCalled();
        expect(
          el.querySelector('[data-cy="field-error-ownerName"]')?.textContent,
        ).toContain('Owner name is required.');
      });

      it('should run it, and close, once the form is filled in', async () => {
        const info = vi.spyOn(toast, 'info');
        withRequiredField();
        TestBed.inject(FormStateService).set('ownerName', 'Ada');
        const workflow = addWorkflowToast('ran');

        await press(
          addAction(workflow, { submitsForm: true, closeWhenDone: true }),
        );

        expect(info).toHaveBeenCalledWith('ran', expect.anything());
        expect(close).toHaveBeenCalledOnce();
      });

      it('should not check anything unless asked', async () => {
        const info = vi.spyOn(toast, 'info');
        withRequiredField();
        const workflow = addWorkflowToast('ran');

        await press(addAction(workflow));

        expect(info).toHaveBeenCalledWith('ran', expect.anything());
      });
    });

    it('should still close with a plain Close action', async () => {
      dialogs.addAction(dialogId);
      const action = dialogs.dialogs().find(d => d.id === dialogId)!.actions[0];

      await press(action.id);

      expect(close).toHaveBeenCalledOnce();
    });
  });
});
