import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { NotificationsService } from '../../shared/services/notifications-service';

@Component({
  imports: [RouterOutlet],
  selector: 'app-notifications',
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
export default class Notifications {
  private readonly _router = inject(Router);
  private readonly _route = inject(ActivatedRoute);
  private readonly _notificationsService = inject(NotificationsService);

  constructor() {
    const alreadySelected = this._route.children.some(
      c => c.outlet === 'content',
    );
    const notification = this._notificationsService.activeNotification();

    if (!alreadySelected && notification) {
      this._router.navigate(
        [{ outlets: { content: ['detail', notification.id] } }],
        { relativeTo: this._route },
      );
    }
  }
}
