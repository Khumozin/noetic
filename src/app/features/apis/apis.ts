import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { ApisService } from '../../shared/services/apis-service';

@Component({
  imports: [RouterOutlet],
  selector: 'app-apis',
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
export default class Apis {
  private readonly _router = inject(Router);
  private readonly _route = inject(ActivatedRoute);
  private readonly _apisService = inject(ApisService);

  constructor() {
    const alreadySelected = this._route.children.some(
      c => c.outlet === 'content',
    );
    const api = this._apisService.activeApi();

    if (!alreadySelected && api) {
      this._router.navigate([{ outlets: { content: ['detail', api.id] } }], {
        relativeTo: this._route,
      });
    }
  }
}
