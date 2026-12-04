import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { APP_PERSISTENCE, AppService } from '../shared/services/app-service';
import { PagesService } from '../shared/services/pages-service';
import { makeApp, page } from './make-test-app';

describe('AppService, running an app', () => {
  let apps: AppService;
  let setItem: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    setItem = vi.fn();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem });
    apps = TestBed.inject(AppService);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('should show the running app instead of the stored one', () => {
    apps.runWith(
      makeApp({
        id: 'run',
        metadata: { ...makeApp().metadata, name: 'Run me' },
      }),
    );

    expect(apps.activeApp().id).toBe('run');
    expect(apps.isRunning()).toBe(true);
  });

  it('should not list the running app among the saved ones', () => {
    apps.runWith(makeApp({ id: 'run' }));

    expect(apps.apps().some(a => a.id === 'run')).toBe(false);
  });

  it('should ignore edits while running', () => {
    apps.runWith(makeApp({ id: 'run' }));

    apps.updateActiveApp(a => ({ ...a, homePageId: 'changed' }));

    expect(apps.activeApp().homePageId).toBe('home');
  });

  it('should not let services edit the running app', () => {
    apps.runWith(makeApp({ id: 'run', pages: [page({ id: 'home' })] }));

    TestBed.inject(PagesService).addPage({ name: 'Sneaky' });

    expect(apps.activeApp().pages).toHaveLength(1);
  });

  it('should ignore undo and redo while running', () => {
    apps.updateActiveApp(a => ({ ...a, homePageId: 'x' }));
    apps.runWith(makeApp({ id: 'run' }));

    apps.undo();
    apps.redo();

    expect(apps.activeApp().id).toBe('run');
  });

  it('should save nothing for the running app', () => {
    TestBed.tick();
    setItem.mockClear();

    apps.runWith(makeApp({ id: 'run' }));
    TestBed.tick();

    for (const [, value] of setItem.mock.calls) {
      expect(String(value)).not.toContain('"run"');
    }
  });

  it('should give the stored app back after the run', () => {
    const stored = apps.activeApp().id;
    apps.runWith(makeApp({ id: 'run' }));

    apps.runWith(null);

    expect(apps.isRunning()).toBe(false);
    expect(apps.activeApp().id).toBe(stored);
  });

  it('should allow edits again after the run', () => {
    apps.runWith(makeApp({ id: 'run' }));
    apps.runWith(null);

    apps.updateActiveApp(a => ({ ...a, homePageId: 'back' }));

    expect(apps.activeApp().homePageId).toBe('back');
  });
});

describe('AppService without persistence', () => {
  it('should never touch browser storage', () => {
    const getItem = vi.fn(() => null);
    const setItem = vi.fn();
    vi.stubGlobal('localStorage', { getItem, setItem });
    TestBed.configureTestingModule({
      providers: [{ provide: APP_PERSISTENCE, useValue: false }],
    });

    const apps = TestBed.inject(AppService);
    apps.updateActiveApp(a => ({ ...a, homePageId: 'x' }));
    TestBed.tick();

    expect(setItem).not.toHaveBeenCalled();
    expect(getItem).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('should still work as an in-memory app', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: APP_PERSISTENCE, useValue: false }],
    });
    const apps = TestBed.inject(AppService);

    apps.updateActiveApp(a => ({ ...a, homePageId: 'x' }));

    expect(apps.activeApp().homePageId).toBe('x');
  });
});
