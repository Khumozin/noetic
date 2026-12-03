import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { StepSettings } from './features/step-settings/step-settings';
import { WorkflowCanvas } from './features/workflow-canvas/workflow-canvas';

/**
 * Workflow builder shell: list (routed, left) · canvas (centre) · Step
 * Settings (right). The canvas and settings follow `WorkflowsService`
 * selection state rather than the URL.
 */
@Component({
  imports: [RouterOutlet, StepSettings, WorkflowCanvas],
  selector: 'app-workflows',
  styles: ``,
  template: `
    <aside class="border-border h-full w-64 shrink-0 overflow-y-auto border-r">
      <router-outlet />
    </aside>
    <section class="h-full min-w-0 flex-1">
      <app-workflow-canvas />
    </section>
    <section
      class="border-border h-full w-72 shrink-0 overflow-y-auto border-l"
      aria-label="Step settings">
      <app-step-settings />
    </section>
  `,
  host: {
    class: 'flex h-full w-full',
  },
})
export default class Workflows {}
