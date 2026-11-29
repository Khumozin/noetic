import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { WorkflowsService } from '../../shared/services/workflows-service';

@Component({
  imports: [RouterOutlet],
  selector: 'app-workflows',
  styles: ``,
  template: `
    <aside class="h-full min-w-0 basis-4/5 overflow-y-auto">
      <router-outlet />
    </aside>
    <section
      class="border-border h-full min-w-0 basis-1/5 overflow-y-auto border-l">
      <router-outlet name="content" />
    </section>
  `,
  host: {
    class: 'flex h-full w-full',
  },
})
export default class Workflows {
  private readonly _router = inject(Router);
  private readonly _route = inject(ActivatedRoute);
  private readonly _workflowsService = inject(WorkflowsService);

  constructor() {
    const alreadySelected = this._route.children.some(
      c => c.outlet === 'content',
    );
    const workflow = this._workflowsService.activeWorkflow();

    if (!alreadySelected && workflow) {
      this._router.navigate(
        [{ outlets: { content: ['detail', workflow.id] } }],
        { relativeTo: this._route },
      );
    }
  }
}
