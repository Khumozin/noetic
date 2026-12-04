import { computed, inject, Service } from '@angular/core';
import {
  AngularApp,
  ApplicationMetadata,
  storedAppsSchema,
} from '../models/app.schema';
import { AppPage } from '../models/page.schema';
import { persistedSignal } from '../utils/persisted-signal';
import { HistoryService } from './history-service';

export type { AngularApp, ApplicationMetadata };

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'app'
  );
}

function createHomePage(id: string): AppPage {
  return {
    id,
    name: 'Home',
    slug: 'home',
    type: 'form',
    title: '',
    rows: [{ id: crypto.randomUUID(), fields: [] }],
    tableConfigId: null,
    dataSources: [],
  } satisfies AppPage;
}

function createDefaultApp(name = 'My Apps'): AngularApp {
  const homePageId = crypto.randomUUID();

  return {
    id: crypto.randomUUID(),
    homePageId,
    metadata: {
      name,
      slug: slugify(name),
      description: '',
      prefix: 'app',
      version: '1.0.0',
    },
    pages: [createHomePage(homePageId)],
    notifications: [],
    workflows: [],
    tables: [],
    dialogs: [],
    apis: [],
    routes: [],
    environments: [],
    activeEnvironmentId: null,
  } satisfies AngularApp;
}

const APPS_STORAGE_KEY = 'noetic-apps';
const ACTIVE_APP_ID_STORAGE_KEY = 'noetic-app-active-id';

@Service()
export class AppService {
  private readonly _history = inject(HistoryService);

  private readonly _apps = persistedSignal<AngularApp[]>(APPS_STORAGE_KEY, {
    fallback: () => [createDefaultApp()],
    // null (invalid shape) fails isValid, so the default app is used instead
    deserialize: raw => {
      const result = storedAppsSchema.safeParse(JSON.parse(raw));
      return result.success ? result.data : null;
    },
    isValid: (v): v is AngularApp[] => Array.isArray(v),
  });

  // stored as a plain string (not JSON) for backwards compatibility
  private readonly _activeAppId = persistedSignal<string>(
    ACTIVE_APP_ID_STORAGE_KEY,
    {
      fallback: () => '',
      isValid: (v): v is string => typeof v === 'string',
      serialize: id => id,
      deserialize: raw => raw,
    },
  );

  readonly apps = computed(() => this._apps());

  readonly activeApp = computed<AngularApp>(
    () =>
      this._apps().find(a => a.id === this._activeAppId()) ?? this._apps()?.[0],
  );

  constructor() {
    // validate active app id; fix if it points to a non-existent app
    const apps = this._apps();
    if (!apps.find(a => a.id === this._activeAppId())) {
      this._activeAppId.set(apps[0]?.id ?? '');
    }
  }

  createApp(name = 'New App'): string {
    const app = createDefaultApp(name);
    this._apps.update(apps => [...apps, app]);
    this.selectApp(app.id);
    return app.id;
  }

  /**
   * Adds an app that came from outside (an import file) and selects it.
   * With `replace`, an existing app with the same id is overwritten in
   * place; otherwise the caller must already have given it a fresh id.
   */
  importApp(app: AngularApp, replace = false): string {
    const exists = this._apps().some(a => a.id === app.id);
    if (replace && exists) {
      // replacing the app being edited is a big, destructive change, so keep
      // it undoable; replacing another app is not (it gets selected, which
      // starts a fresh history)
      if (app.id === this.activeApp().id) {
        this._history.record(this.activeApp(), app);
      }
      this._apps.update(apps => apps.map(a => (a.id === app.id ? app : a)));
    } else {
      this._apps.update(apps => [...apps, app]);
    }
    this.selectApp(app.id);
    return app.id;
  }

  selectApp(id: string): void {
    // history belongs to the app being edited
    if (id !== this._activeAppId()) this._history.clear();
    this._activeAppId.set(id);
  }

  deleteApp(id: string): void {
    const remaining = this._apps().filter(a => a.id !== id);
    if (remaining.length === 0) return; // protect from deleting the last app

    this._apps.set(remaining);
    if (this._activeAppId() !== remaining[0].id) {
      this.selectApp(remaining[0].id);
    }
  }

  updateActiveAppMetadata(data: Partial<ApplicationMetadata>): void {
    this.updateActiveApp(app => ({
      ...app,
      metadata: { ...app.metadata, ...data },
    }));
  }

  updateActiveApp(fn: (app: AngularApp) => AngularApp): void {
    const before = this.activeApp();
    const after = fn(before);
    this._history.record(before, after);
    this._apps.update(apps => apps.map(a => (a.id === before.id ? after : a)));
  }

  /** Reverts the last change to the active app. */
  undo(): void {
    const snapshot = this._history.undo(this.activeApp());
    if (snapshot) this._restore(snapshot);
  }

  /** Re-applies the change that was last undone. */
  redo(): void {
    const snapshot = this._history.redo(this.activeApp());
    if (snapshot) this._restore(snapshot);
  }

  /** Puts a snapshot back without recording it as a new change. */
  private _restore(app: AngularApp): void {
    this._apps.update(apps => apps.map(a => (a.id === app.id ? app : a)));
  }
}
