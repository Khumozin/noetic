import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppService } from './app-service';
import { NotificationsService } from './notifications-service';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let apps: AppService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    TestBed.configureTestingModule({});
    apps = TestBed.inject(AppService);
    service = TestBed.inject(NotificationsService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('notifications', () => {
    it('should start empty', () => {
      expect(service.notifications()).toEqual([]);
    });

    it('should reflect the active app notifications', () => {
      const id = service.addNotification({ name: 'A' });
      expect(service.notifications().map(n => n.id)).toEqual([id]);

      apps.createApp('Two');
      expect(service.notifications()).toEqual([]); // Two's own, unrelated app

      apps.selectApp(apps.apps()[0].id);
      expect(service.notifications().map(n => n.id)).toEqual([id]);
    });
  });

  describe('selectNotification / activeNotification', () => {
    it('should default to null when nothing is selected', () => {
      service.addNotification();

      expect(service.activeNotification()).toBeNull();
    });

    it('should select the matching notification', () => {
      const id = service.addNotification({ name: 'A' });

      service.selectNotification(id);

      expect(service.activeNotification()?.id).toBe(id);
    });

    it('should not fall back to the first notification when the selected one is gone', () => {
      const id = service.addNotification({ name: 'A' });
      service.selectNotification(id);

      service.deleteNotification(id);

      expect(service.activeNotification()).toBeNull();
      expect(service.notifications()).toEqual([]);
    });
  });

  describe('addNotification', () => {
    it('should apply sensible defaults', () => {
      const id = service.addNotification();

      expect(service.notifications()[0]).toEqual({
        id,
        name: 'New Notification',
        title: 'Notification title',
        description: '',
        variant: 'info',
        duration: 4000,
        closeButton: false,
        dismissible: true,
        position: 'default',
        invert: false,
        important: false,
      });
    });

    it('should accept overrides', () => {
      service.addNotification({
        name: 'Saved',
        title: 'Saved successfully',
        variant: 'success',
        duration: 2000,
      });

      expect(service.notifications()[0]).toEqual(
        expect.objectContaining({
          name: 'Saved',
          title: 'Saved successfully',
          variant: 'success',
          duration: 2000,
        }),
      );
    });
  });

  describe('updateNotification', () => {
    it('should merge the given fields', () => {
      const id = service.addNotification({ name: 'A' });

      service.updateNotification(id, { name: 'B', variant: 'error' });

      expect(service.notifications()[0]).toEqual(
        expect.objectContaining({ name: 'B', variant: 'error' }),
      );
    });
  });

  describe('deleteNotification', () => {
    it('should remove the notification, even if it is the only one', () => {
      const id = service.addNotification();

      service.deleteNotification(id);

      expect(service.notifications()).toEqual([]);
    });

    it('should leave other notifications untouched', () => {
      const first = service.addNotification({ name: 'A' });
      service.addNotification({ name: 'B' });

      service.deleteNotification(first);

      expect(service.notifications()).toHaveLength(1);
      expect(service.notifications()[0].name).toBe('B');
    });
  });
});
