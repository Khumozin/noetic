import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { FormField } from '../../models/field';
import { NotificationsService } from '../../services/notifications-service';
import { PagesService } from '../../services/pages-service';
import { WorkflowsService } from '../../services/workflows-service';
import { PAGE_VARIABLES } from '../../utils/page-variables';
import { ButtonField } from './button-field';

function makeField(overrides: Partial<FormField> = {}): FormField {
  return {
    id: 'f1',
    type: 'button',
    required: false,
    label: 'Button',
    content: 'Click me',
    variant: 'outline',
    ...overrides,
  };
}

describe('ButtonField', () => {
  let component: ButtonField;
  let fixture: ComponentFixture<ButtonField>;
  let el: HTMLElement;
  let pages: PagesService;
  let workflows: WorkflowsService;
  let notifications: NotificationsService;

  async function setField(field: FormField) {
    fixture = TestBed.createComponent(ButtonField);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('field', field);
    el = fixture.nativeElement;
    await fixture.whenStable();
  }

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [ButtonField],
    }).compileComponents();

    pages = TestBed.inject(PagesService);
    workflows = TestBed.inject(WorkflowsService);
    notifications = TestBed.inject(NotificationsService);

    await setField(makeField());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render the content as the button text', () => {
    expect(el.querySelector('button')!.textContent?.trim()).toBe('Click me');
  });

  it('should use the field type as the native button type', async () => {
    await setField(makeField({ type: 'submit' }));

    expect(el.querySelector('button')!.type).toBe('submit');
  });

  it('should apply the variant', () => {
    const button = el.querySelector('button')!;
    expect(button.className).toContain('border');
  });

  describe('on click', () => {
    it('should do nothing in editor mode, even with a configured workflow', async () => {
      const notificationId = notifications.addNotification({ name: 'Saved' });
      const workflowId = workflows.addWorkflow({ name: 'Greet' });
      workflows.addStep(workflowId);
      workflows.updateStep(workflowId, workflows.workflows()[0].steps[0].id, {
        toastId: notificationId,
      });
      const info = vi.spyOn(toast, 'info');
      await setField(makeField({ onClickWorkflowId: workflowId }));

      el.querySelector<HTMLButtonElement>('button')!.click();

      expect(info).not.toHaveBeenCalled();
    });

    it('should run the configured workflow in preview mode', async () => {
      pages.activeTab.set('preview');
      const notificationId = notifications.addNotification({ name: 'Saved' });
      const workflowId = workflows.addWorkflow({ name: 'Greet' });
      workflows.addStep(workflowId);
      workflows.updateStep(workflowId, workflows.workflows()[0].steps[0].id, {
        toastId: notificationId,
      });
      const info = vi.spyOn(toast, 'info');
      await setField(makeField({ onClickWorkflowId: workflowId }));

      el.querySelector<HTMLButtonElement>('button')!.click();

      expect(info).toHaveBeenCalledOnce();
    });

    it('should do nothing in preview mode with no workflow configured', async () => {
      pages.activeTab.set('preview');
      const info = vi.spyOn(toast, 'info');
      await setField(makeField());

      el.querySelector<HTMLButtonElement>('button')!.click();

      expect(info).not.toHaveBeenCalled();
    });

    it('should not throw in preview mode with a stale/unknown workflow id', async () => {
      pages.activeTab.set('preview');
      await setField(makeField({ onClickWorkflowId: 'missing' }));

      expect(() =>
        el.querySelector<HTMLButtonElement>('button')!.click(),
      ).not.toThrow();
    });
  });

  describe('on a page opened with the clicked row', () => {
    it('should run its workflow with what the page was opened with', async () => {
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [ButtonField],
        providers: [
          {
            provide: PAGE_VARIABLES,
            useValue: signal({ 'row.accountId': 'a1' }),
          },
        ],
      }).compileComponents();
      pages = TestBed.inject(PagesService);
      workflows = TestBed.inject(WorkflowsService);
      notifications = TestBed.inject(NotificationsService);
      pages.activeTab.set('preview');
      const info = vi.spyOn(toast, 'info');
      const toastId = notifications.addNotification({
        name: 'N',
        title: 'For ${row.accountId}',
      });
      const id = workflows.addWorkflow({ name: 'W' });
      workflows.updateStepById(id, workflows.addStep(id, 'show-toast'), {
        toastId,
      });
      await setField(makeField({ onClickWorkflowId: id }));

      el.querySelector('button')!.click();

      expect(info).toHaveBeenCalledWith('For a1', expect.anything());
    });
  });
});
