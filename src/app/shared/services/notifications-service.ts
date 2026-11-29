import { computed, inject, Service, signal } from '@angular/core';
import {
  DEFAULT_TOAST_DURATION_MS,
  ToastConfig,
} from '../models/notification.schema';
import { AppService } from './app-service';

@Service()
export class NotificationsService {
  private readonly _appService = inject(AppService);

  private readonly _activeNotificationId = signal<string | null>(null);

  readonly notifications = computed(
    () => this._appService.activeApp().notifications,
  );

  /**
   * Unlike `PagesService.activePage`, this does NOT fall back to the first
   * notification: having zero notifications, or none selected, are both
   * legitimate states here.
   */
  readonly activeNotification = computed<ToastConfig | null>(() => {
    const id = this._activeNotificationId();
    if (!id) return null;
    return this.notifications().find(n => n.id === id) ?? null;
  });

  selectNotification(id: string | null): void {
    this._activeNotificationId.set(id);
  }

  addNotification(data?: Partial<Omit<ToastConfig, 'id'>>): string {
    const id = crypto.randomUUID();
    const notification: ToastConfig = {
      name: 'New Notification',
      title: 'Notification title',
      description: '',
      variant: 'info',
      duration: DEFAULT_TOAST_DURATION_MS,
      closeButton: false,
      dismissible: true,
      position: 'default',
      invert: false,
      important: false,
      ...data,
      id,
    };

    this._appService.updateActiveApp(app => ({
      ...app,
      notifications: [...app.notifications, notification],
    }));
    return id;
  }

  updateNotification(id: string, data: Partial<Omit<ToastConfig, 'id'>>): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      notifications: app.notifications.map(n =>
        n.id === id ? { ...n, ...data } : n,
      ),
    }));
  }

  deleteNotification(id: string): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      notifications: app.notifications.filter(n => n.id !== id),
    }));
    if (this._activeNotificationId() === id) {
      this._activeNotificationId.set(null);
    }
  }
}
