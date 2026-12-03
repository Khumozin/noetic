import { Component, inject } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PagesService } from '../../../../../../shared/services/pages-service';
import { WorkflowsService } from '../../../../../../shared/services/workflows-service';
import { WorkflowTriggerCard } from './workflow-trigger-card';

@Component({
  imports: [WorkflowTriggerCard],
  template: `
    @if (_service.activeWorkflow(); as wf) {
      <app-workflow-trigger-card [workflow]="wf" />
    }
  `,
})
class Host {
  protected readonly _service = inject(WorkflowsService);
}

describe('WorkflowTriggerCard', () => {
  let fixture: ComponentFixture<Host>;
  let service: WorkflowsService;
  let el: HTMLElement;
  let id: string;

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
      imports: [Host],
    }).compileComponents();
    service = TestBed.inject(WorkflowsService);
    id = service.addWorkflow({ name: 'W' });
    service.selectWorkflow(id);
    fixture = TestBed.createComponent(Host);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  async function choose(trigger: HTMLElement, label: string) {
    trigger.click();
    await fixture.whenStable();
    const item = Array.from(
      document.querySelectorAll<HTMLElement>('hlm-select-item'),
    ).find(i => i.textContent?.trim() === label)!;
    item.click();
    await fixture.whenStable();
  }

  const typeTrigger = () => el.querySelector<HTMLElement>('#workflow-trigger')!;
  const pageTrigger = () =>
    el.querySelector<HTMLElement>('#workflow-trigger-page');

  it('should show a labelled Trigger section defaulting to Manual', () => {
    expect(el.querySelector('h3')?.textContent).toContain('Trigger');
    expect(typeTrigger().textContent).toContain('Manual');
  });

  it('should hide the page picker for non page-enter triggers', () => {
    expect(pageTrigger()).toBeNull();
  });

  it('should change the trigger type', async () => {
    await choose(typeTrigger(), 'Button click');

    expect(service.workflows()[0].trigger.type).toBe('button-click');
  });

  it('should show the page picker once the trigger is page-enter', async () => {
    await choose(typeTrigger(), 'Page enter');

    expect(pageTrigger()).not.toBeNull();
  });

  it('should store the picked page on the trigger', async () => {
    const pageId = TestBed.inject(PagesService).addPage({ name: 'Landing' });
    await choose(typeTrigger(), 'Page enter');

    await choose(pageTrigger()!, 'Landing');

    expect(service.workflows()[0].trigger).toEqual({
      type: 'page-enter',
      pageId,
    });
  });
});
