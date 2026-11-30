import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { WorkflowStep } from '../../../../../../shared/models/workflow.schema';
import { StepTypeOption, WorkflowStepFields } from './workflow-step-fields';

const TYPES: StepTypeOption[] = [
  { value: 'show-toast', label: 'Show toast' },
  { value: 'show-dialog', label: 'Show dialog' },
  { value: 'call-api', label: 'Call api' },
  { value: 'navigate', label: 'Navigate' },
  { value: 'set-variable', label: 'Set variable' },
];

const STEP: WorkflowStep = {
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
};

describe('WorkflowStepFields', () => {
  let fixture: ComponentFixture<WorkflowStepFields>;
  let component: WorkflowStepFields;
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
      imports: [WorkflowStepFields],
    }).compileComponents();

    fixture = TestBed.createComponent(WorkflowStepFields);
    fixture.componentRef.setInput('step', STEP);
    fixture.componentRef.setInput('availableTypes', TYPES);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show the notification picker for a show-toast step', () => {
    expect(el.querySelector(`#step-select-${STEP.id}`)).not.toBeNull();
  });

  it('should show variable inputs for a set-variable step, no picker', async () => {
    fixture.componentRef.setInput('step', { ...STEP, type: 'set-variable' });
    await fixture.whenStable();

    expect(
      el.querySelector(`[data-cy=step-variable-name-${STEP.id}]`),
    ).not.toBeNull();
    expect(
      el.querySelector(`[data-cy=step-variable-value-${STEP.id}]`),
    ).not.toBeNull();
    expect(el.querySelector(`#step-select-${STEP.id}`)).toBeNull();
  });

  it('should emit an update when the variable name changes', async () => {
    fixture.componentRef.setInput('step', { ...STEP, type: 'set-variable' });
    await fixture.whenStable();
    const emitted = vi.fn();
    component.update.subscribe(emitted);

    const input = el.querySelector<HTMLInputElement>(
      `[data-cy=step-variable-name-${STEP.id}]`,
    )!;
    input.value = 'role';
    input.dispatchEvent(new Event('input'));

    expect(emitted).toHaveBeenCalledWith({ variableName: 'role' });
  });
});
