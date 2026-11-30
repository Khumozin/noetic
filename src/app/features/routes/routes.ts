import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { RoutesService } from '../../shared/services/routes-service';

@Component({
  imports: [RouterOutlet],
  selector: 'app-routes',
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
export default class AppRoutesShell {
  private readonly _router = inject(Router);
  private readonly _route = inject(ActivatedRoute);
  private readonly _routesService = inject(RoutesService);

  constructor() {
    const alreadySelected = this._route.children.some(
      c => c.outlet === 'content',
    );
    const route = this._routesService.activeRoute();

    if (!alreadySelected && route) {
      this._router.navigate([{ outlets: { content: ['detail', route.id] } }], {
        relativeTo: this._route,
      });
    }
  }
}
