import { computed, Service, signal } from '@angular/core';
import { AngularApp } from '../models/app.schema';
import { AppDiff, diffApp } from '../utils/diff-app';

/** Oldest steps are dropped beyond this many. */
export const MAX_HISTORY = 100;

/** Edits to the same field closer together than this become one step. */
export const COALESCE_WINDOW_MS = 1500;

/** A step that touches more fields than this is never merged. */
const MAX_COALESCED_PATHS = 5;

interface HistoryEntry {
  /** The app as it should be restored when this step is undone (or redone). */
  snapshot: AngularApp;
  label: string;
  /** Set only for plain value edits; equal keys within the window merge. */
  mergeKey: string | null;
  at: number;
}

const SECTION_LABELS: Record<string, string> = {
  pages: 'pages',
  notifications: 'notifications',
  workflows: 'workflows',
  tables: 'tables',
  dialogs: 'dialogs',
  apis: 'APIs',
  routes: 'routes',
  metadata: 'app settings',
  homePageId: 'home page',
};

function describe(diff: AppDiff): string {
  if (diff.truncated) return 'Change app';
  const sections = new Set(diff.paths.map(p => p.split(/[.[#]/)[0]));
  if (sections.size !== 1) return 'Change app';
  const [section] = sections;
  return `Change ${SECTION_LABELS[section] ?? section}`;
}

/**
 * Undo/redo for the active app. Every step is a whole-app snapshot; apps are
 * updated immutably, so snapshots share all untouched data and cost almost
 * nothing to keep. Session-only: nothing here is persisted, and it starts
 * empty on every load.
 *
 * Has no dependencies on purpose: `AppService` records each change into it
 * and applies the snapshot it hands back, so the two never need each other
 * at construction time.
 */
@Service()
export class HistoryService {
  private readonly _undo = signal<HistoryEntry[]>([]);
  private readonly _redo = signal<HistoryEntry[]>([]);

  readonly canUndo = computed(() => this._undo().length > 0);
  readonly canRedo = computed(() => this._redo().length > 0);

  /** What Undo would revert, e.g. "Change workflows"; null if nothing. */
  readonly undoLabel = computed(() => this._undo().at(-1)?.label ?? null);
  readonly redoLabel = computed(() => this._redo().at(-1)?.label ?? null);

  private _depth = 0;
  private _transactionLabel = '';
  private _transactionBase: AngularApp | null = null;
  private _transactionLast: AngularApp | null = null;

  /** After an undo/redo, the next edit must start a new step, not merge. */
  private _mergeBarrier = false;

  /**
   * Notes that `before` became `after`. No-op edits (nothing really
   * changed) are ignored. Inside a transaction the change is only collected;
   * the whole transaction becomes one step when it ends.
   */
  record(before: AngularApp, after: AngularApp): void {
    if (before === after) return;

    if (this._depth > 0) {
      this._transactionBase ??= before;
      this._transactionLast = after;
      return;
    }

    const diff = diffApp(before, after);
    if (!diff.truncated && diff.paths.length === 0) return;
    this._push(before, diff, describe(diff));
  }

  /**
   * Runs `fn` so that every change it makes to the app is a single undo
   * step labelled `label`. Nested transactions fold into the outer one.
   */
  transaction<T>(label: string, fn: () => T): T {
    if (this._depth === 0) this._transactionLabel = label;
    this._depth++;
    try {
      return fn();
    } finally {
      this._depth--;
      if (this._depth === 0) this._finishTransaction();
    }
  }

  /**
   * Steps back: returns the snapshot to restore, and remembers `current` so
   * the step can be redone. Null when there is nothing to undo.
   */
  undo(current: AngularApp): AngularApp | null {
    return this._step(this._undo, this._redo, current);
  }

  redo(current: AngularApp): AngularApp | null {
    return this._step(this._redo, this._undo, current);
  }

  /** Forgets everything, e.g. when another app is selected. */
  clear(): void {
    this._undo.set([]);
    this._redo.set([]);
    this._mergeBarrier = false;
  }

  private _step(
    from: ReturnType<typeof signal<HistoryEntry[]>>,
    to: ReturnType<typeof signal<HistoryEntry[]>>,
    current: AngularApp,
  ): AngularApp | null {
    const entry = from().at(-1);
    if (!entry) return null;

    from.update(entries => entries.slice(0, -1));
    to.update(entries => [
      ...entries,
      { snapshot: current, label: entry.label, mergeKey: null, at: Date.now() },
    ]);
    this._mergeBarrier = true;
    return entry.snapshot;
  }

  private _finishTransaction(): void {
    const base = this._transactionBase;
    const last = this._transactionLast;
    this._transactionBase = null;
    this._transactionLast = null;
    if (!base || !last) return;

    const diff = diffApp(base, last);
    if (!diff.truncated && diff.paths.length === 0) return; // net no-op

    // a transaction is one deliberate step; never merge it with its neighbours
    this._push(
      base,
      { ...diff, structural: true },
      this._transactionLabel || describe(diff),
    );
  }

  private _push(before: AngularApp, diff: AppDiff, label: string): void {
    const now = Date.now();
    const mergeable =
      !diff.truncated &&
      !diff.structural &&
      diff.paths.length <= MAX_COALESCED_PATHS;
    const mergeKey = mergeable ? [...diff.paths].sort().join('|') : null;

    const top = this._undo().at(-1);
    const merges =
      mergeKey !== null &&
      !this._mergeBarrier &&
      top !== undefined &&
      top.mergeKey === mergeKey &&
      top.snapshot.id === before.id &&
      now - top.at < COALESCE_WINDOW_MS;

    this._mergeBarrier = false;
    this._redo.set([]);

    if (merges) {
      // keep the older snapshot (the state before the first edit) and slide
      // the window, so continuous typing stays one step
      this._undo.update(entries => [
        ...entries.slice(0, -1),
        { ...top, at: now },
      ]);
      return;
    }

    this._undo.update(entries =>
      [...entries, { snapshot: before, label, mergeKey, at: now }].slice(
        -MAX_HISTORY,
      ),
    );
  }
}
