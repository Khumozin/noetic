import { DIALOG_DATA } from '@angular/cdk/dialog';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { DialogsService } from '../../services/dialogs-service';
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
});
