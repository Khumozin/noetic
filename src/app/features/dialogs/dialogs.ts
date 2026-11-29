import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { DialogsService } from '../../shared/services/dialogs-service';

@Component({
  imports: [RouterOutlet],
  selector: 'app-dialogs',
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
export default class Dialogs {
  private readonly _router = inject(Router);
  private readonly _route = inject(ActivatedRoute);
  private readonly _dialogsService = inject(DialogsService);

  constructor() {
    const alreadySelected = this._route.children.some(
      c => c.outlet === 'content',
    );
    const dialog = this._dialogsService.activeDialog();

    if (!alreadySelected && dialog) {
      this._router.navigate([{ outlets: { content: ['detail', dialog.id] } }], {
        relativeTo: this._route,
      });
    }
  }
}
