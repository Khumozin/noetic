import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppService } from './app-service';
import { DialogsService } from './dialogs-service';

describe('DialogsService', () => {
  let service: DialogsService;
  let apps: AppService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    TestBed.configureTestingModule({});
    apps = TestBed.inject(AppService);
    service = TestBed.inject(DialogsService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('dialogs', () => {
    it('should start empty', () => {
      expect(service.dialogs()).toEqual([]);
    });

    it('should reflect the active app dialogs', () => {
      const id = service.addDialog({ name: 'A' });
      expect(service.dialogs().map(d => d.id)).toEqual([id]);

      apps.createApp('Two');
      expect(service.dialogs()).toEqual([]); // Two's own, unrelated app

      apps.selectApp(apps.apps()[0].id);
      expect(service.dialogs().map(d => d.id)).toEqual([id]);
    });
  });

  describe('selectDialog / activeDialog', () => {
    it('should default to null when nothing is selected', () => {
      service.addDialog();

      expect(service.activeDialog()).toBeNull();
    });

    it('should select the matching dialog', () => {
      const id = service.addDialog({ name: 'A' });

      service.selectDialog(id);

      expect(service.activeDialog()?.id).toBe(id);
    });

    it('should not fall back to the first dialog when the selected one is gone', () => {
      const id = service.addDialog({ name: 'A' });
      service.selectDialog(id);

      service.deleteDialog(id);

      expect(service.activeDialog()).toBeNull();
      expect(service.dialogs()).toEqual([]);
    });
  });

  describe('addDialog', () => {
    it('should apply sensible defaults', () => {
      const id = service.addDialog();

      expect(service.dialogs()[0]).toEqual({
        id,
        name: 'New Dialog',
        title: 'Dialog title',
        description: '',
        size: 'md',
        contentPageId: null,
        actions: [],
      });
    });

    it('should accept overrides', () => {
      service.addDialog({ name: 'Confirm', size: 'sm' });

      expect(service.dialogs()[0]).toEqual(
        expect.objectContaining({ name: 'Confirm', size: 'sm' }),
      );
    });
  });

  describe('updateDialog', () => {
    it('should merge the given fields', () => {
      const id = service.addDialog({ name: 'A' });

      service.updateDialog(id, { name: 'B', contentPageId: 'p1' });

      expect(service.dialogs()[0]).toEqual(
        expect.objectContaining({ name: 'B', contentPageId: 'p1' }),
      );
    });
  });

  describe('deleteDialog', () => {
    it('should remove the dialog, even if it is the only one', () => {
      const id = service.addDialog();

      service.deleteDialog(id);

      expect(service.dialogs()).toEqual([]);
    });

    it('should leave other dialogs untouched', () => {
      const first = service.addDialog({ name: 'A' });
      service.addDialog({ name: 'B' });

      service.deleteDialog(first);

      expect(service.dialogs()).toHaveLength(1);
      expect(service.dialogs()[0].name).toBe('B');
    });
  });

  describe('action mutators', () => {
    it('should append a close action with sensible defaults', () => {
      const id = service.addDialog();

      service.addAction(id);

      expect(service.dialogs()[0].actions).toHaveLength(1);
      expect(service.dialogs()[0].actions[0]).toEqual(
        expect.objectContaining({ action: 'close', variant: 'default' }),
      );
    });

    it('should patch only the targeted action', () => {
      const id = service.addDialog();
      service.addAction(id);
      service.addAction(id);
      const [first, second] = service.dialogs()[0].actions;

      service.updateAction(id, second.id, {
        label: 'Submit',
        action: 'submit',
      });

      expect(service.dialogs()[0].actions[0]).toEqual(
        expect.objectContaining({ id: first.id, label: 'Action' }),
      );
      expect(service.dialogs()[0].actions[1]).toEqual(
        expect.objectContaining({
          id: second.id,
          label: 'Submit',
          action: 'submit',
        }),
      );
    });

    it('should remove only the targeted action', () => {
      const id = service.addDialog();
      service.addAction(id);
      service.addAction(id);
      const [first, second] = service.dialogs()[0].actions;

      service.removeAction(id, first.id);

      expect(service.dialogs()[0].actions).toEqual([second]);
    });

    it('should move an action up, and no-op when already first', () => {
      const id = service.addDialog();
      service.addAction(id);
      service.addAction(id);
      const [first, second] = service.dialogs()[0].actions;

      service.moveActionUp(id, second.id);
      expect(service.dialogs()[0].actions.map(a => a.id)).toEqual([
        second.id,
        first.id,
      ]);

      service.moveActionUp(id, second.id);
      expect(service.dialogs()[0].actions.map(a => a.id)).toEqual([
        second.id,
        first.id,
      ]);
    });

    it('should move an action down, and no-op when already last', () => {
      const id = service.addDialog();
      service.addAction(id);
      service.addAction(id);
      const [first, second] = service.dialogs()[0].actions;

      service.moveActionDown(id, first.id);
      expect(service.dialogs()[0].actions.map(a => a.id)).toEqual([
        second.id,
        first.id,
      ]);

      service.moveActionDown(id, first.id);
      expect(service.dialogs()[0].actions.map(a => a.id)).toEqual([
        second.id,
        first.id,
      ]);
    });
  });
});
