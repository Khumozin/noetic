import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { validateApp } from '../utils/validate-app';
import { ApisService } from './apis-service';
import { AppService } from './app-service';
import { DialogsService } from './dialogs-service';
import { COALESCE_WINDOW_MS, HistoryService } from './history-service';
import { NotificationsService } from './notifications-service';
import { PagesService } from './pages-service';
import { RoutesService } from './routes-service';
import { TablesService } from './tables-service';
import { WorkflowsService } from './workflows-service';

/**
 * Undo/redo end to end: real services mutating a real app, so these cover
 * what every feature relies on (each edit goes through
 * `AppService.updateActiveApp`), not just the history data structure.
 */
describe('undo / redo across the app', () => {
  let app: AppService;
  let history: HistoryService;
  let pages: PagesService;
  let notifications: NotificationsService;
  let workflows: WorkflowsService;
  let tables: TablesService;
  let dialogs: DialogsService;
  let apis: ApisService;
  let routes: RoutesService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    app = TestBed.inject(AppService);
    history = TestBed.inject(HistoryService);
    pages = TestBed.inject(PagesService);
    notifications = TestBed.inject(NotificationsService);
    workflows = TestBed.inject(WorkflowsService);
    tables = TestBed.inject(TablesService);
    dialogs = TestBed.inject(DialogsService);
    apis = TestBed.inject(ApisService);
    routes = TestBed.inject(RoutesService);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const snapshot = () => app.activeApp();
  const pause = () => vi.advanceTimersByTime(COALESCE_WINDOW_MS + 1);

  it('should start with nothing to undo', () => {
    expect(history.canUndo()).toBe(false);
    app.undo(); // harmless
    expect(history.canRedo()).toBe(false);
  });

  describe.each([
    {
      name: 'pages',
      make: () => pages.addPage({ name: 'Extra' }),
      count: () => snapshot().pages.length,
    },
    {
      name: 'notifications',
      make: () => notifications.addNotification({ name: 'N' }),
      count: () => snapshot().notifications.length,
    },
    {
      name: 'workflows',
      make: () => workflows.addWorkflow({ name: 'W' }),
      count: () => snapshot().workflows.length,
    },
    {
      name: 'tables',
      make: () => tables.addTable({ name: 'T' }),
      count: () => snapshot().tables.length,
    },
    {
      name: 'dialogs',
      make: () => dialogs.addDialog({ name: 'D' }),
      count: () => snapshot().dialogs.length,
    },
    {
      name: 'APIs',
      make: () => apis.addApi({ name: 'A' }),
      count: () => snapshot().apis.length,
    },
    {
      name: 'routes',
      make: () => routes.addRoute(null, { name: 'R' }),
      count: () => snapshot().routes.length,
    },
  ])('$name', ({ make, count }) => {
    it('should undo and redo an addition', () => {
      const before = count();

      make();
      expect(count()).toBe(before + 1);

      app.undo();
      expect(count()).toBe(before);

      app.redo();
      expect(count()).toBe(before + 1);
    });

    it('should restore the exact same data on redo', () => {
      make();
      const added = snapshot();

      app.undo();
      app.redo();

      expect(snapshot()).toBe(added);
    });
  });

  it('should undo and redo an app settings change', () => {
    const original = snapshot().metadata.name;

    app.updateActiveAppMetadata({ name: 'Renamed' });
    expect(snapshot().metadata.name).toBe('Renamed');

    app.undo();
    expect(snapshot().metadata.name).toBe(original);

    app.redo();
    expect(snapshot().metadata.name).toBe('Renamed');
  });

  it('should undo a removal and put the item back in its place', () => {
    const first = notifications.addNotification({ name: 'First' });
    const second = notifications.addNotification({ name: 'Second' });
    const third = notifications.addNotification({ name: 'Third' });
    pause();

    notifications.deleteNotification(second);
    expect(snapshot().notifications.map(n => n.id)).toEqual([first, third]);

    app.undo();

    expect(snapshot().notifications.map(n => n.id)).toEqual([
      first,
      second,
      third,
    ]);
  });

  it('should undo a step reorder', () => {
    const wf = workflows.addWorkflow({ name: 'W' });
    const a = workflows.addStep(wf);
    const b = workflows.addStep(wf);
    pause();

    workflows.moveStepDown(wf, a);
    expect(snapshot().workflows[0].steps.map(s => s.id)).toEqual([b, a]);

    app.undo();

    expect(snapshot().workflows[0].steps.map(s => s.id)).toEqual([a, b]);
  });

  describe('cross-references', () => {
    it('should resolve references again after undoing a delete', () => {
      const toastId = notifications.addNotification({ name: 'Saved' });
      const wf = workflows.addWorkflow({ name: 'Flow' });
      const step = workflows.addStep(wf, 'show-toast');
      workflows.updateStepById(wf, step, { toastId });
      pause();
      expect(validateApp(snapshot())).toEqual([]);

      notifications.deleteNotification(toastId);
      expect(validateApp(snapshot())).toHaveLength(1); // now dangling

      app.undo();

      expect(validateApp(snapshot())).toEqual([]);
      expect(snapshot().workflows[0].steps[0].toastId).toBe(toastId);
    });

    it('should restore every reference to a deleted page', () => {
      const pageId = pages.addPage({ name: 'Body' });
      dialogs.addDialog({ name: 'Confirm', contentPageId: pageId });
      routes.addRoute(null, { name: 'Body route', pageId });
      pause();

      pages.deletePage(pageId);
      expect(validateApp(snapshot()).length).toBeGreaterThan(0);

      app.undo();

      expect(validateApp(snapshot())).toEqual([]);
      expect(snapshot().pages.some(p => p.id === pageId)).toBe(true);
    });
  });

  describe('typing into one field', () => {
    it('should merge rapid edits into a single step', () => {
      const wf = workflows.addWorkflow({ name: 'W' });
      const step = workflows.addStep(wf, 'set-variable');
      pause();

      for (const value of ['r', 'ro', 'rol', 'role']) {
        workflows.updateStepById(wf, step, { variableName: value });
        vi.advanceTimersByTime(200);
      }
      expect(snapshot().workflows[0].steps[0].variableName).toBe('role');

      app.undo();

      expect(snapshot().workflows[0].steps[0].variableName).toBeNull();
      expect(snapshot().workflows[0].steps).toHaveLength(1); // step itself stays
    });

    it('should keep separate steps for edits a pause apart', () => {
      const wf = workflows.addWorkflow({ name: 'W' });
      const step = workflows.addStep(wf, 'set-variable');
      pause();

      workflows.updateStepById(wf, step, { variableName: 'one' });
      pause();
      workflows.updateStepById(wf, step, { variableName: 'two' });

      app.undo();
      expect(snapshot().workflows[0].steps[0].variableName).toBe('one');
      app.undo();
      expect(snapshot().workflows[0].steps[0].variableName).toBeNull();
    });

    it('should not merge edits to two different steps', () => {
      const wf = workflows.addWorkflow({ name: 'W' });
      const a = workflows.addStep(wf, 'set-variable');
      const b = workflows.addStep(wf, 'set-variable');
      pause();

      workflows.updateStepById(wf, a, { variableName: 'x' });
      workflows.updateStepById(wf, b, { variableName: 'y' });

      app.undo();
      const [stepA, stepB] = snapshot().workflows[0].steps;
      expect(stepA.variableName).toBe('x');
      expect(stepB.variableName).toBeNull();
    });

    it('should not merge an edit with the addition that came right before it', () => {
      const wf = workflows.addWorkflow({ name: 'W' });
      const step = workflows.addStep(wf, 'set-variable');
      workflows.updateStepById(wf, step, { variableName: 'x' });

      app.undo(); // only the edit
      expect(snapshot().workflows[0].steps).toHaveLength(1);
      expect(snapshot().workflows[0].steps[0].variableName).toBeNull();
    });
  });

  describe('no-op edits', () => {
    it('should not create a step when a value is set to what it already is', () => {
      const wf = workflows.addWorkflow({ name: 'Same' });
      pause();

      workflows.updateWorkflow(wf, { name: 'Same' });

      app.undo(); // reverts the addition, not a phantom edit
      expect(snapshot().workflows).toHaveLength(0);
    });
  });

  describe('transactions across services', () => {
    it('should undo a multi-resource build as one step', () => {
      pause();

      history.transaction('Build a flow', () => {
        const toast = notifications.addNotification({ name: 'Hi' });
        const wf = workflows.addWorkflow({ name: 'Flow' });
        const step = workflows.addStep(wf, 'show-toast');
        workflows.updateStepById(wf, step, { toastId: toast });
        pages.addPage({ name: 'Extra' });
      });
      expect(snapshot().workflows).toHaveLength(1);

      app.undo();

      expect(snapshot().notifications).toHaveLength(0);
      expect(snapshot().workflows).toHaveLength(0);
      expect(snapshot().pages).toHaveLength(1);
      expect(history.canUndo()).toBe(false);

      app.redo();
      expect(validateApp(snapshot())).toEqual([]);
      expect(snapshot().workflows[0].steps).toHaveLength(1);
    });
  });

  describe('redo', () => {
    it('should be dropped by a new edit', () => {
      notifications.addNotification({ name: 'A' });
      app.undo();
      expect(history.canRedo()).toBe(true);

      pages.addPage({ name: 'Different' });

      expect(history.canRedo()).toBe(false);
      app.redo();
      expect(snapshot().notifications).toHaveLength(0);
    });
  });

  describe('apps', () => {
    it('should start fresh history when another app is selected', () => {
      notifications.addNotification({ name: 'A' });
      expect(history.canUndo()).toBe(true);

      app.createApp('Second');

      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
    });

    it('should not touch other apps when undoing', () => {
      const firstId = snapshot().id;
      notifications.addNotification({ name: 'In first' });
      app.createApp('Second');
      const second = snapshot();
      pages.addPage({ name: 'In second' });

      app.undo();

      expect(snapshot()).toBe(second);
      expect(
        app.apps().find(a => a.id === firstId)!.notifications,
      ).toHaveLength(1);
    });

    it('should clear history when the active app is deleted', () => {
      const firstId = snapshot().id;
      app.createApp('Second');
      pages.addPage({ name: 'x' });

      app.deleteApp(snapshot().id);

      expect(app.activeApp().id).toBe(firstId);
      expect(history.canUndo()).toBe(false);
    });

    it('should keep history when a different app is deleted', () => {
      const firstId = snapshot().id;
      const secondId = app.createApp('Second');
      app.selectApp(firstId);
      pages.addPage({ name: 'x' });

      app.deleteApp(secondId);

      expect(history.canUndo()).toBe(true);
    });

    it('should make replacing the active app via import undoable', () => {
      const original = snapshot();
      notifications.addNotification({ name: 'Mine' });
      const edited = snapshot();
      const incoming = {
        ...edited,
        metadata: { ...edited.metadata, name: 'From file' },
        notifications: [],
      };

      app.importApp(incoming, true);
      expect(snapshot().metadata.name).toBe('From file');
      expect(snapshot().notifications).toHaveLength(0);

      app.undo();

      expect(snapshot()).toBe(edited);
      expect(snapshot().notifications).toHaveLength(1);
      expect(snapshot()).not.toBe(original);
    });

    it('should start fresh history after importing a different app', () => {
      notifications.addNotification({ name: 'A' });

      app.importApp({ ...snapshot(), id: 'imported', notifications: [] });

      expect(history.canUndo()).toBe(false);
    });
  });
});
