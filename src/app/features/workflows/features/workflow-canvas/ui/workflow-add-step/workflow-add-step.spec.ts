import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { WorkflowStepType } from '../../../../../../shared/models/workflow.schema';
import { BRANCH_STEP_TYPES, STEP_TYPES } from '../../../../workflow-meta';
import { WorkflowAddStep } from './workflow-add-step';

@Component({
  imports: [WorkflowAddStep],
  template: `
    <app-workflow-add-step
      [types]="types"
      label="Add Then step"
      dataCy="add-then"
      (add)="added.push($event)" />
  `,
})
class Host {
  types = BRANCH_STEP_TYPES;
  added: WorkflowStepType[] = [];
}

describe('WorkflowAddStep', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let el: HTMLElement;

  beforeEach(async () => {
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
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    document
      .querySelectorAll('.cdk-overlay-container *')
      .forEach(n => n.remove());
    vi.unstubAllGlobals();
  });

  const trigger = () =>
    el.querySelector<HTMLButtonElement>('[data-cy=add-then]')!;
  const items = () =>
    Array.from(
      document.querySelectorAll<HTMLElement>('[data-cy^="add-then-"]'),
    );

  async function open() {
    trigger().click();
    await fixture.whenStable();
  }

  it('should show the label', () => {
    expect(trigger().textContent).toContain('Add Then step');
  });

  it('should list one menu item per allowed type', async () => {
    await open();

    expect(items().map(i => i.textContent?.trim())).toEqual(
      BRANCH_STEP_TYPES.map(t => t.label),
    );
  });

  it('should not offer conditional when given the branch types', async () => {
    await open();

    expect(BRANCH_STEP_TYPES.some(t => t.value === 'conditional')).toBe(false);
    expect(STEP_TYPES.some(t => t.value === 'conditional')).toBe(true);
    expect(
      document.querySelector('[data-cy="add-then-conditional"]'),
    ).toBeNull();
  });

  it('should emit add with the chosen type', async () => {
    await open();

    document
      .querySelector<HTMLElement>('[data-cy="add-then-set-variable"]')!
      .click();
    await fixture.whenStable();

    expect(host.added).toEqual(['set-variable']);
  });
});
