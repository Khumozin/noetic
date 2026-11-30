import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { WorkflowsService } from '../../../../../../shared/services/workflows-service';
import { StepTypeOption } from '../workflow-step-fields/workflow-step-fields';
import { WorkflowBranchSteps } from './workflow-branch-steps';

const TYPES: StepTypeOption[] = [
  { value: 'show-toast', label: 'Show toast' },
  { value: 'show-dialog', label: 'Show dialog' },
];

describe('WorkflowBranchSteps', () => {
  let fixture: ComponentFixture<WorkflowBranchSteps>;
  let service: WorkflowsService;
  let el: HTMLElement;
  let workflowId: string;
  let conditionalStepId: string;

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
      imports: [WorkflowBranchSteps],
    }).compileComponents();

    service = TestBed.inject(WorkflowsService);
    workflowId = service.addWorkflow();
    service.addStep(workflowId);
    conditionalStepId = service.workflows()[0].steps[0].id;

    fixture = TestBed.createComponent(WorkflowBranchSteps);
    fixture.componentRef.setInput('workflowId', workflowId);
    fixture.componentRef.setInput('conditionalStepId', conditionalStepId);
    fixture.componentRef.setInput('branch', 'thenSteps');
    fixture.componentRef.setInput('label', 'Then');
    fixture.componentRef.setInput('steps', []);
    fixture.componentRef.setInput('availableTypes', TYPES);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function refreshSteps(): void {
    const workflow = service.workflows()[0];
    const step = workflow.steps.find(s => s.id === conditionalStepId)!;
    fixture.componentRef.setInput('steps', step.thenSteps);
  }

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should show the branch label', () => {
    expect(el.textContent).toContain('Then');
  });

  it('should add a step to the branch via the add button', async () => {
    const addButton = el.querySelector<HTMLButtonElement>(
      `[data-cy=add-then-step-${conditionalStepId}]`,
    )!;

    addButton.click();
    await fixture.whenStable();

    const workflow = service.workflows()[0];
    expect(workflow.steps[0].thenSteps).toHaveLength(1);
  });

  it('should remove a step from the branch', async () => {
    service.addBranchStep(workflowId, conditionalStepId, 'thenSteps');
    refreshSteps();
    await fixture.whenStable();

    const removeButton = el.querySelector<HTMLButtonElement>(
      '[data-cy=remove-then-step]',
    )!;
    removeButton.click();
    await fixture.whenStable();

    const workflow = service.workflows()[0];
    expect(workflow.steps[0].thenSteps).toEqual([]);
  });
});
