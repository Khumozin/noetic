import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { AppService } from '../../shared/services/app-service';

@Component({
  imports: [RouterOutlet],
  selector: 'app-apps',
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
export default class Apps {
  private readonly _router = inject(Router);
  private readonly _route = inject(ActivatedRoute);
  private readonly _appService = inject(AppService);

  constructor() {
    const alreadySelected = this._route.children.some(
      c => c.outlet === 'content',
    );

    if (!alreadySelected) {
      this._router.navigate(
        [
          {
            outlets: { content: ['metadata', this._appService.activeApp().id] },
          },
        ],
        { relativeTo: this._route },
      );
    }
  }
}
