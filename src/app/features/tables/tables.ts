import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { TablesService } from '../../shared/services/tables-service';

@Component({
  imports: [RouterOutlet],
  selector: 'app-tables',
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
export default class Tables {
  private readonly _router = inject(Router);
  private readonly _route = inject(ActivatedRoute);
  private readonly _tablesService = inject(TablesService);

  constructor() {
    const alreadySelected = this._route.children.some(
      c => c.outlet === 'content',
    );
    const table = this._tablesService.activeTable();

    if (!alreadySelected && table) {
      this._router.navigate([{ outlets: { content: ['detail', table.id] } }], {
        relativeTo: this._route,
      });
    }
  }
}
