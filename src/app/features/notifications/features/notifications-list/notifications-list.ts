import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmItemImports } from '@neotic/helm/item';
import { HlmTooltipImports } from '@neotic/helm/tooltip';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCircleCheck,
  lucideInfo,
  lucideOctagonX,
  lucidePlus,
  lucideTrash2,
  lucideTriangleAlert,
} from '@ng-icons/lucide';
import { ToastVariant } from '../../../../shared/models/notification.schema';
import { NotificationsService } from '../../../../shared/services/notifications-service';

// mirrors the icons the toaster itself uses for each variant (libs/ui/sonner)
const VARIANT_ICON: Record<ToastVariant, string> = {
  success: 'lucideCircleCheck',
  error: 'lucideOctagonX',
  warning: 'lucideTriangleAlert',
  info: 'lucideInfo',
};

const VARIANT_MEDIA_CLASS: Record<ToastVariant, string> = {
  success: 'bg-emerald-500/10 text-emerald-600',
  error: 'bg-destructive/10 text-destructive',
  warning: 'bg-amber-500/10 text-amber-600',
  info: 'bg-primary/5 text-primary',
};

@Component({
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmItemImports,
    HlmTooltipImports,
    RouterLink,
  ],
  providers: [
    provideIcons({
      lucideCircleCheck,
      lucideInfo,
      lucideOctagonX,
      lucidePlus,
      lucideTrash2,
      lucideTriangleAlert,
    }),
  ],
  selector: 'app-notifications-list',
  styles: ``,
  template: `
    <div class="flex h-full w-full flex-col">
      <div
        class="border-border flex h-12 shrink-0 items-center justify-between border-b px-3">
        <h2
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Notifications
          <span class="text-muted-foreground/70 ms-1 font-normal">
            {{ _notificationsService.notifications().length }}
          </span>
        </h2>
        <button
          hlmBtn
          size="icon"
          variant="ghost"
          class="size-7"
          hlmTooltip="Create notification"
          aria-label="Create notification"
          data-cy="add-notification"
          (click)="add()">
          <ng-icon hlm name="lucidePlus" aria-hidden="true" class="text-base" />
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-3">
        <ul hlmItemGroup class="gap-2">
          @for (
            notification of _notificationsService.notifications();
            track notification.id
          ) {
            <li
              hlmItem
              variant="outline"
              [attr.data-cy]="'notification-item-' + notification.id"
              class="group hover:bg-muted/50 has-[button[aria-current]]:border-primary/40 has-[button[aria-current]]:bg-primary/5 rounded-lg shadow-xs">
              <div
                hlmItemMedia
                class="bg-primary/5 text-primary size-8 rounded-lg">
                <ng-icon
                  hlm
                  [name]="variantIcon(notification.variant)"
                  class="text-base"
                  aria-hidden="true" />
              </div>
              <button
                hlmItemContent
                type="button"
                class="focus-visible:ring-ring min-w-0 cursor-pointer rounded-md text-left outline-none focus-visible:ring-2"
                [attr.aria-current]="isActive(notification.id) ? 'true' : null"
                [routerLink]="[
                  './',
                  { outlets: { content: ['detail', notification.id] } },
                ]"
                (click)="
                  _notificationsService.selectNotification(notification.id)
                ">
                <span hlmItemTitle class="truncate">
                  {{ notification.name }}
                </span>
                <span hlmItemDescription class="truncate text-xs capitalize">
                  {{ notification.variant }}
                </span>
              </button>
              <div hlmItemActions>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="text-muted-foreground hover:text-destructive size-7 shrink-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
                  [attr.aria-label]="'Delete ' + notification.name"
                  data-cy="delete-notification"
                  (click)="
                    _notificationsService.deleteNotification(notification.id)
                  ">
                  <ng-icon
                    hlm
                    name="lucideTrash2"
                    class="text-base"
                    aria-hidden="true" />
                </button>
              </div>
            </li>
          }
        </ul>
      </div>
    </div>
  `,
})
export default class NotificationsList {
  protected readonly _notificationsService = inject(NotificationsService);

  isActive(id: string): boolean {
    return this._notificationsService.activeNotification()?.id === id;
  }

  add(): void {
    this._notificationsService.addNotification();
  }

  protected variantIcon(variant: ToastVariant): string {
    return VARIANT_ICON[variant];
  }

  protected variantMediaClass(variant: ToastVariant): string {
    return VARIANT_MEDIA_CLASS[variant];
  }
}
