import { TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { FormField } from '../../models/field';
import { FormStateService } from '../../services/form-state-service';
import { NotificationsService } from '../../services/notifications-service';
import { PagesService } from '../../services/pages-service';
import { WorkflowsService } from '../../services/workflows-service';
import { ButtonField } from './button-field';

describe('ButtonField submitting a form', () => {
  let pages: PagesService;
  let workflows: WorkflowsService;
  let forms: FormStateService;
  let info: ReturnType<typeof vi.spyOn>;
  let pageId: string;

  const button: FormField = {
    id: 'btn',
    type: 'button',
    required: false,
    label: 'Submit',
    content: 'Submit',
    submitsForm: true,
  };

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
    forms = TestBed.inject(FormStateService);
    info = vi.spyOn(toast, 'info');

    pageId = pages.addPage({ name: 'Form' });
    pages.updatePage(pageId, {
      rows: [
        {
          id: 'r',
          fields: [
            { id: 'name', type: 'text', label: 'Name', required: true },
            button,
          ],
        },
      ],
    });
    pages.selectPage(pageId);
    pages.activeTab.set('preview');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function workflowWithToast(
    title: string,
    trigger: Parameters<typeof workflows.addWorkflow>[0],
  ) {
    const toastId = TestBed.inject(NotificationsService).addNotification({
      name: title,
      title,
    });
    const id = workflows.addWorkflow(trigger);
    workflows.updateStepById(id, workflows.addStep(id, 'show-toast'), {
      toastId,
    });
    return id;
  }

  async function click(field: FormField = button) {
    const fixture = TestBed.createComponent(ButtonField);
    fixture.componentRef.setInput('field', field);
    await fixture.whenStable();
    fixture.nativeElement.querySelector('button').click();
    await fixture.whenStable();
  }

  it('should check the page’s required fields first and stop when one is empty', async () => {
    workflowWithToast('submitted', {
      name: 'S',
      trigger: { type: 'form-submit', pageId, endpointId: null },
    });

    await click();

    expect(forms.errors()).toEqual({ name: 'Name is required.' });
    expect(info).not.toHaveBeenCalled();
  });

  it('should start the form-submit workflows once the form is valid', async () => {
    workflowWithToast('submitted', {
      name: 'S',
      trigger: { type: 'form-submit', pageId, endpointId: null },
    });
    forms.set('name', 'Ada');

    await click();

    expect(info).toHaveBeenCalledWith('submitted', expect.anything());
  });

  it('should also run its own On Click workflow when valid', async () => {
    const own = workflowWithToast('own', { name: 'Own' });
    forms.set('name', 'Ada');

    await click({ ...button, onClickWorkflowId: own });

    expect(info).toHaveBeenCalledWith('own', expect.anything());
  });

  it('should not run its own On Click workflow while the form is invalid', async () => {
    const own = workflowWithToast('own', { name: 'Own' });

    await click({ ...button, onClickWorkflowId: own });

    expect(info).not.toHaveBeenCalled();
  });

  it('should not check anything for a button that does not submit', async () => {
    const own = workflowWithToast('own', { name: 'Own' });

    await click({ ...button, submitsForm: false, onClickWorkflowId: own });

    expect(forms.errors()).toEqual({});
    expect(info).toHaveBeenCalledWith('own', expect.anything());
  });

  it('should do nothing in the editor', async () => {
    pages.activeTab.set('editor');
    workflowWithToast('submitted', {
      name: 'S',
      trigger: { type: 'form-submit', pageId, endpointId: null },
    });
    forms.set('name', 'Ada');

    await click();

    expect(info).not.toHaveBeenCalled();
  });
});
