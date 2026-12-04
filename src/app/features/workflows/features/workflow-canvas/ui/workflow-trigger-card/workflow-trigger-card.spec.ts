import { Component, inject } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ApisService } from '../../../../../../shared/services/apis-service';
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
      endpointId: null,
    });
  });

  describe('API triggers', () => {
    const endpointTrigger = () =>
      el.querySelector<HTMLElement>('#workflow-trigger-endpoint');

    it('should not show the endpoint picker for other triggers', () => {
      expect(endpointTrigger()).toBeNull();
    });

    it.each([
      ['API success', 'api-success'],
      ['API error', 'api-error'],
    ])(
      'should offer the %s trigger with an endpoint picker',
      async (label, type) => {
        await choose(typeTrigger(), label);

        expect(service.workflows()[0].trigger.type).toBe(type);
        expect(endpointTrigger()).not.toBeNull();
      },
    );

    it('should store the picked endpoint on the trigger', async () => {
      const endpointId = TestBed.inject(ApisService).addApi({ name: 'Users' });
      await choose(typeTrigger(), 'API success');

      await choose(endpointTrigger()!, 'Users');

      expect(service.workflows()[0].trigger).toEqual({
        type: 'api-success',
        pageId: null,
        endpointId,
      });
    });

    it('should clear the endpoint when None is picked', async () => {
      TestBed.inject(ApisService).addApi({ name: 'Users' });
      await choose(typeTrigger(), 'API error');
      await choose(endpointTrigger()!, 'Users');

      await choose(endpointTrigger()!, 'None');

      expect(service.workflows()[0].trigger.endpointId).toBeNull();
    });

    it('should explain which variables the workflow can read', async () => {
      await choose(typeTrigger(), 'API error');

      expect(el.textContent).toContain('${apiStatus}');
      expect(el.textContent).toContain('${apiError}');
    });

    it('should only mention apiError for failures', async () => {
      await choose(typeTrigger(), 'API success');

      expect(el.textContent).toContain('${apiStatus}');
      expect(el.textContent).not.toContain('${apiError}');
    });

    it('should hide the endpoint picker again for a manual trigger', async () => {
      await choose(typeTrigger(), 'API success');
      await choose(typeTrigger(), 'Manual');

      expect(endpointTrigger()).toBeNull();
    });
  });

  describe('form-submit trigger', () => {
    it('should offer it and show the page picker', async () => {
      await choose(typeTrigger(), 'Form submit');

      expect(service.workflows()[0].trigger.type).toBe('form-submit');
      expect(pageTrigger()).not.toBeNull();
    });

    it('should store the picked page', async () => {
      const pageId = TestBed.inject(PagesService).addPage({ name: 'Signup' });
      await choose(typeTrigger(), 'Form submit');

      await choose(pageTrigger()!, 'Signup');

      expect(service.workflows()[0].trigger).toEqual({
        type: 'form-submit',
        pageId,
        endpointId: null,
      });
    });

    it('should explain when it starts and what the workflow can read', async () => {
      await choose(typeTrigger(), 'Form submit');

      expect(el.textContent).toContain('Submit the form');
      expect(el.textContent).toContain('${fieldName}');
    });

    it('should not show that explanation for page-enter', async () => {
      await choose(typeTrigger(), 'Page enter');

      expect(el.textContent).not.toContain('Submit the form');
    });

    it('should not show an endpoint picker', async () => {
      await choose(typeTrigger(), 'Form submit');

      expect(el.querySelector('#workflow-trigger-endpoint')).toBeNull();
    });
  });
});
