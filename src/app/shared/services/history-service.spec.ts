import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AngularApp } from '../models/app.schema';
import {
  COALESCE_WINDOW_MS,
  HistoryService,
  MAX_HISTORY,
} from './history-service';

function makeApp(overrides: Partial<AngularApp> = {}): AngularApp {
  return {
    id: 'app-1',
    homePageId: null,
    metadata: {
      name: 'App',
      slug: 'app',
      description: '',
      prefix: 'app',
      version: '1.0.0',
    },
    pages: [],
    notifications: [],
    workflows: [],
    tables: [],
    dialogs: [],
    apis: [],
    routes: [],
    environments: [],
    activeEnvironmentId: null,
    ...overrides,
  };
}

const named = (app: AngularApp, name: string): AngularApp => ({
  ...app,
  metadata: { ...app.metadata, name },
});

const withNotification = (app: AngularApp, id: string): AngularApp => ({
  ...app,
  notifications: [...app.notifications, { id } as never],
});

describe('HistoryService', () => {
  let history: HistoryService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    history = TestBed.inject(HistoryService);
  });

  afterEach(() => vi.useRealTimers());

  /** Moves the clock past the merge window so the next edit is its own step. */
  const pause = () => vi.advanceTimersByTime(COALESCE_WINDOW_MS + 1);

  describe('initially', () => {
    it('should have nothing to undo or redo', () => {
      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
      expect(history.undoLabel()).toBeNull();
      expect(history.redoLabel()).toBeNull();
    });

    it('should return null from undo and redo', () => {
      expect(history.undo(makeApp())).toBeNull();
      expect(history.redo(makeApp())).toBeNull();
    });

    it('should start empty for every new instance (session-only)', () => {
      history.record(makeApp(), named(makeApp(), 'B'));
      expect(history.canUndo()).toBe(true);

      TestBed.resetTestingModule();

      expect(TestBed.inject(HistoryService).canUndo()).toBe(false);
    });
  });

  describe('record / undo / redo', () => {
    it('should undo to the state before the change', () => {
      const a = makeApp();
      const b = named(a, 'B');
      history.record(a, b);

      expect(history.canUndo()).toBe(true);
      expect(history.undo(b)).toBe(a);
      expect(history.canUndo()).toBe(false);
    });

    it('should redo to the state that was undone', () => {
      const a = makeApp();
      const b = named(a, 'B');
      history.record(a, b);
      history.undo(b);

      expect(history.canRedo()).toBe(true);
      expect(history.redo(a)).toBe(b);
      expect(history.canRedo()).toBe(false);
      expect(history.canUndo()).toBe(true);
    });

    it('should walk back through several steps in order', () => {
      const a = makeApp();
      const b = withNotification(a, 'n1');
      const c = withNotification(b, 'n2');
      history.record(a, b);
      history.record(b, c);

      expect(history.undo(c)).toBe(b);
      expect(history.undo(b)).toBe(a);
      expect(history.undo(a)).toBeNull();
      expect(history.redo(a)).toBe(b);
      expect(history.redo(b)).toBe(c);
    });

    it('should clear redo when a new change is made', () => {
      const a = makeApp();
      const b = withNotification(a, 'n1');
      history.record(a, b);
      history.undo(b);
      expect(history.canRedo()).toBe(true);

      history.record(a, withNotification(a, 'other'));

      expect(history.canRedo()).toBe(false);
    });

    it('should ignore a change where nothing really changed', () => {
      const a = makeApp();

      history.record(a, a); // same reference
      history.record(a, { ...a }); // new reference, same content
      history.record(a, { ...a, notifications: [] });

      expect(history.canUndo()).toBe(false);
    });

    it('should expose labels for the next undo and redo', () => {
      const a = makeApp();
      const b = withNotification(a, 'n1');
      history.record(a, b);

      expect(history.undoLabel()).toBe('Change notifications');
      history.undo(b);
      expect(history.undoLabel()).toBeNull();
      expect(history.redoLabel()).toBe('Change notifications');
    });
  });

  describe('labels', () => {
    it.each([
      ['metadata', 'Change app settings'],
      ['homePageId', 'Change home page'],
      ['apis', 'Change APIs'],
    ])('should name a %s change', (section, label) => {
      const a = makeApp();
      const b =
        section === 'metadata'
          ? named(a, 'B')
          : section === 'homePageId'
            ? { ...a, homePageId: 'p' }
            : { ...a, apis: [{ id: 'x' } as never] };

      history.record(a, b);

      expect(history.undoLabel()).toBe(label);
    });

    it('should call a change that spans sections "Change app"', () => {
      const a = makeApp();
      history.record(a, { ...named(a, 'B'), homePageId: 'p' });

      expect(history.undoLabel()).toBe('Change app');
    });
  });

  describe('bounding', () => {
    it('should keep only the newest MAX_HISTORY steps', () => {
      let app = makeApp();
      const first = app;
      for (let i = 0; i < MAX_HISTORY + 20; i++) {
        const next = withNotification(app, `n${i}`);
        history.record(app, next);
        app = next;
      }

      let steps = 0;
      let current = app;
      let oldest = app;
      for (let s = history.undo(current); s; s = history.undo(current)) {
        current = s;
        oldest = s;
        steps++;
      }

      expect(steps).toBe(MAX_HISTORY);
      expect(oldest).not.toBe(first); // the earliest steps were dropped
    });
  });

  describe('coalescing', () => {
    it('should merge rapid edits to the same field into one step', () => {
      const a = makeApp();
      const b = named(a, 'Ab');
      const c = named(a, 'Abc');
      history.record(a, b);
      vi.advanceTimersByTime(300);
      history.record(b, c);

      expect(history.undo(c)).toBe(a); // straight back to before the first edit
      expect(history.canUndo()).toBe(false);
    });

    it('should keep merging while typing continues (sliding window)', () => {
      let app = makeApp();
      const original = app;
      for (const name of ['A', 'Ab', 'Abc', 'Abcd', 'Abcde']) {
        const next = named(app, name);
        history.record(app, next);
        app = next;
        vi.advanceTimersByTime(COALESCE_WINDOW_MS - 100);
      }

      expect(history.undo(app)).toBe(original);
      expect(history.canUndo()).toBe(false);
    });

    it('should not merge once the window has passed', () => {
      const a = makeApp();
      const b = named(a, 'B');
      const c = named(a, 'C');
      history.record(a, b);
      pause();
      history.record(b, c);

      expect(history.undo(c)).toBe(b);
      expect(history.undo(b)).toBe(a);
    });

    it('should not merge edits to different fields', () => {
      const a = makeApp();
      const b = named(a, 'B');
      const c = { ...b, homePageId: 'p' };
      history.record(a, b);
      history.record(b, c);

      expect(history.undo(c)).toBe(b);
      expect(history.undo(b)).toBe(a);
    });

    it('should not merge structural changes, even to the same list', () => {
      const a = makeApp();
      const b = withNotification(a, 'n1');
      const c = withNotification(b, 'n2');
      history.record(a, b);
      history.record(b, c);

      expect(history.undo(c)).toBe(b);
      expect(history.undo(b)).toBe(a);
    });

    it('should not merge the first edit after an undo into an older step', () => {
      const a = makeApp();
      const b = named(a, 'B');
      history.record(a, b);
      history.undo(b);

      const c = named(a, 'C');
      history.record(a, c);

      expect(history.undo(c)).toBe(a);
      // and the earlier step is not part of it: redo is gone, one step total
      expect(history.canUndo()).toBe(false);
    });

    it('should clear redo when a merged edit arrives', () => {
      const a = makeApp();
      const b = named(a, 'B');
      history.record(a, b);
      history.undo(b);
      history.redo(a);
      history.undo(b);
      expect(history.canRedo()).toBe(true);

      history.record(a, named(a, 'C'));

      expect(history.canRedo()).toBe(false);
    });

    it('should not merge edits to different apps', () => {
      const a = makeApp({ id: 'one' });
      const x = makeApp({ id: 'two' });
      history.record(a, named(a, 'B'));
      history.record(x, named(x, 'B'));

      expect(history.undo(named(x, 'B'))).toBe(x);
      expect(history.canUndo()).toBe(true);
    });
  });

  describe('transactions', () => {
    it('should turn many changes into one undo step', () => {
      const a = makeApp();
      const b = withNotification(a, 'n1');
      const c = withNotification(b, 'n2');
      const d = named(c, 'Done');

      history.transaction('Build', () => {
        history.record(a, b);
        history.record(b, c);
        history.record(c, d);
      });

      expect(history.undo(d)).toBe(a);
      expect(history.canUndo()).toBe(false);
    });

    it('should use the transaction label', () => {
      const a = makeApp();
      history.transaction('Run AI build', () =>
        history.record(a, withNotification(a, 'n1')),
      );

      expect(history.undoLabel()).toBe('Run AI build');
    });

    it('should return the value of the callback', () => {
      expect(history.transaction('x', () => 42)).toBe(42);
    });

    it('should fold nested transactions into the outer one', () => {
      const a = makeApp();
      const b = withNotification(a, 'n1');
      const c = withNotification(b, 'n2');

      history.transaction('Outer', () => {
        history.record(a, b);
        history.transaction('Inner', () => history.record(b, c));
      });

      expect(history.undoLabel()).toBe('Outer');
      expect(history.undo(c)).toBe(a);
      expect(history.canUndo()).toBe(false);
    });

    it('should record nothing when the changes cancel out', () => {
      const a = makeApp();
      const b = withNotification(a, 'n1');

      history.transaction('Net zero', () => {
        history.record(a, b);
        history.record(b, makeApp());
      });

      expect(history.canUndo()).toBe(false);
    });

    it('should record nothing for an empty transaction', () => {
      history.transaction('Nothing', () => undefined);

      expect(history.canUndo()).toBe(false);
    });

    it('should still record the changes made before the callback throws', () => {
      const a = makeApp();
      const b = withNotification(a, 'n1');

      expect(() =>
        history.transaction('Fails', () => {
          history.record(a, b);
          throw new Error('boom');
        }),
      ).toThrow('boom');

      expect(history.undo(b)).toBe(a);
    });

    it('should leave history usable after a throwing transaction', () => {
      expect(() =>
        history.transaction('Fails', () => {
          throw new Error('boom');
        }),
      ).toThrow();
      const a = makeApp();
      const b = withNotification(a, 'n1');

      history.record(a, b);

      expect(history.undo(b)).toBe(a);
    });

    it('should never merge a transaction with a neighbouring edit', () => {
      const a = makeApp();
      const b = named(a, 'B');
      const c = named(a, 'C');
      history.record(a, b);
      history.transaction('Tx', () => history.record(b, c));

      expect(history.undo(c)).toBe(b);
      expect(history.undo(b)).toBe(a);
    });
  });

  describe('clear', () => {
    it('should forget undo and redo', () => {
      const a = makeApp();
      const b = withNotification(a, 'n1');
      history.record(a, b);
      history.undo(b);

      history.clear();

      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
    });
  });
});
