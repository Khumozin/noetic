import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import WorkflowsList from './workflows-list';

describe('WorkflowsList', () => {
  let component: WorkflowsList;
  let fixture: ComponentFixture<WorkflowsList>;
  let service: WorkflowsService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [WorkflowsList],
      providers: [provideRouter([])],
    }).compileComponents();

    service = TestBed.inject(WorkflowsService);
    fixture = TestBed.createComponent(WorkflowsList);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const rows = () => el.querySelectorAll('li');
  const selectButtons = () =>
    el.querySelectorAll<HTMLButtonElement>('li button:not([aria-label])');
  const createButton = () =>
    el.querySelector<HTMLButtonElement>(
      'button[aria-label="Create workflow"]',
    )!;
  const deleteButton = (name: string) =>
    el.querySelector<HTMLButtonElement>(`button[aria-label="Delete ${name}"]`);

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render no workflows initially', () => {
    expect(rows()).toHaveLength(0);
    expect(el.querySelector('h2')?.textContent).toContain('Workflows');
  });

  it('should render one row per workflow with its name', async () => {
    service.addWorkflow({ name: 'Greeting' });
    await fixture.whenStable();

    expect(rows()).toHaveLength(1);
    expect(el.textContent).toContain('Greeting');
  });

  it('should show the trigger name under each workflow name', async () => {
    const manual = service.addWorkflow({ name: 'A' });
    const enter = service.addWorkflow({
      name: 'B',
      trigger: { type: 'page-enter', pageId: null, endpointId: null },
    });
    const click = service.addWorkflow({
      name: 'C',
      trigger: { type: 'button-click', pageId: null, endpointId: null },
    });
    await fixture.whenStable();

    const trigger = (id: string) =>
      el.querySelector(`[data-cy=workflow-trigger-${id}]`)!.textContent!.trim();
    expect(trigger(manual)).toBe('Manual');
    expect(trigger(enter)).toBe('Page enter');
    expect(trigger(click)).toBe('Button click');
  });

  it('should create a workflow from the header button', async () => {
    createButton().click();
    await fixture.whenStable();

    expect(service.workflows()).toHaveLength(1);
  });

  it('should give the create button an accessible name with no visible text', () => {
    const button = createButton();

    expect(button.textContent?.trim()).toBe('');
    expect(button.querySelector('ng-icon')).toBeTruthy();
  });

  it('should always show the delete button, even for the only workflow', async () => {
    service.addWorkflow({ name: 'Only' });
    await fixture.whenStable();

    expect(deleteButton('Only')).toBeTruthy();
  });

  it('should delete a workflow on delete click, even down to zero', async () => {
    service.addWorkflow({ name: 'One' });
    await fixture.whenStable();

    deleteButton('One')!.click();
    await fixture.whenStable();

    expect(service.workflows()).toEqual([]);
  });

  it('should mark the active workflow with aria-current', async () => {
    const first = service.addWorkflow({ name: 'One' });
    service.addWorkflow({ name: 'Two' });
    service.selectWorkflow(first);
    await fixture.whenStable();

    const [firstBtn, secondBtn] = Array.from(selectButtons());
    expect(firstBtn.getAttribute('aria-current')).toBe('true');
    expect(secondBtn.hasAttribute('aria-current')).toBe(false);
  });

  it('should select a workflow on click', async () => {
    const first = service.addWorkflow({ name: 'One' });
    service.addWorkflow({ name: 'Two' });
    await fixture.whenStable();

    selectButtons()[0].click();

    expect(service.activeWorkflow()?.id).toBe(first);
  });

  it('should hide decorative icons from assistive tech', async () => {
    service.addWorkflow({ name: 'One' });
    await fixture.whenStable();

    el.querySelectorAll('ng-icon').forEach(icon =>
      expect(icon.getAttribute('aria-hidden')).toBe('true'),
    );
  });
});
