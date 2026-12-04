import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { ApiDataService } from '../shared/services/api-data-service';
import { AppService } from '../shared/services/app-service';
import { FormStateService } from '../shared/services/form-state-service';
import { PagesService } from '../shared/services/pages-service';
import { makeApp, page, route } from './make-test-app';
import { RunStub } from './run-stub';
import { EMPTY_RUNTIME_CONFIG } from './runtime-config';
import { RuntimeService } from './runtime-service';

describe('RuntimeService', () => {
  let runtime: RuntimeService;
  let apps: AppService;
  let router: Router;

  const app = () =>
    makeApp({
      pages: [
        page({ id: 'home', name: 'Home', slug: 'home' }),
        page({ id: 'acc', name: 'Accounts', slug: 'accounts' }),
      ],
      routes: [
        route({ id: 'r', name: 'Accounts', path: 'accounts', pageId: 'acc' }),
      ],
    });

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: RunStub }])],
    });
    runtime = TestBed.inject(RuntimeService);
    apps = TestBed.inject(AppService);
    router = TestBed.inject(Router);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('should not be running at first', () => {
    expect(runtime.active()).toBe(false);
    expect(runtime.base()).toBeNull();
    expect(apps.isRunning()).toBe(false);
  });

  describe('start', () => {
    it('should show the app, read-only', () => {
      runtime.start(app(), EMPTY_RUNTIME_CONFIG, '/run/bank');

      expect(apps.isRunning()).toBe(true);
      expect(apps.activeApp().metadata.name).toBe('Bank');
    });

    it('should remember where the app lives', () => {
      runtime.start(app(), EMPTY_RUNTIME_CONFIG, '/run/bank/');

      expect(runtime.base()).toBe('/run/bank');
      expect(runtime.active()).toBe(true);
    });

    it('should apply the config to the app it shows', () => {
      runtime.start(
        app(),
        { ...EMPTY_RUNTIME_CONFIG, environment: { base: 'http://x' } },
        '',
      );

      expect(apps.activeApp().environments[0].variables[0].value).toBe(
        'http://x',
      );
    });

    it('should report config that matched nothing', () => {
      const warn = vi
        .spyOn(console, 'warn')
        .mockImplementation(() => undefined);

      runtime.start(
        app(),
        { ...EMPTY_RUNTIME_CONFIG, credentials: { nope: 'x' } },
        '',
      );

      expect(runtime.warnings()).toHaveLength(1);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('nope'));
    });

    it('should take the sign-in state from the config', () => {
      runtime.start(app(), { ...EMPTY_RUNTIME_CONFIG, signedIn: true }, '');

      expect(runtime.signedIn()).toBe(true);
    });

    it('should switch to the working mode, where buttons work', () => {
      runtime.start(app(), EMPTY_RUNTIME_CONFIG, '');

      expect(TestBed.inject(PagesService).activeTab()).toBe('preview');
    });

    it('should start with no data or form values from before', () => {
      TestBed.inject(FormStateService).set('a', '1');
      TestBed.inject(ApiDataService).clear = vi.fn();

      runtime.start(app(), EMPTY_RUNTIME_CONFIG, '');

      expect(TestBed.inject(FormStateService).values()).toEqual({});
      expect(TestBed.inject(ApiDataService).clear).toHaveBeenCalled();
    });

    it('should not write anything to the saved apps', () => {
      const before = apps.apps();

      runtime.start(app(), EMPTY_RUNTIME_CONFIG, '');

      expect(apps.apps()).toEqual(before);
    });
  });

  describe('stop', () => {
    beforeEach(() => runtime.start(app(), EMPTY_RUNTIME_CONFIG, '/run/bank'));

    it('should give the builder its own app back', () => {
      runtime.stop();

      expect(apps.isRunning()).toBe(false);
      expect(apps.activeApp().metadata.name).not.toBe('Bank');
    });

    it('should clear what it knew', () => {
      runtime.stop();

      expect(runtime.active()).toBe(false);
      expect(runtime.signedIn()).toBe(false);
      expect(TestBed.inject(PagesService).activeTab()).toBe('editor');
    });
  });

  describe('urlForPage / goToPage', () => {
    it('should give the URL of a routed page under the base', () => {
      runtime.start(app(), EMPTY_RUNTIME_CONFIG, '/run/bank');

      expect(runtime.urlForPage('acc')).toBe('/run/bank/accounts');
    });

    it('should give / for the home page of a standalone app', () => {
      runtime.start(app(), EMPTY_RUNTIME_CONFIG, '');

      expect(runtime.urlForPage('home')).toBe('/');
    });

    it('should give the base itself for the home page under a base', () => {
      runtime.start(app(), EMPTY_RUNTIME_CONFIG, '/run/bank');

      expect(runtime.urlForPage('home')).toBe('/run/bank/');
    });

    it('should be null for a page no route reaches', () => {
      runtime.start(
        makeApp({
          pages: [page({ id: 'x', slug: 'x' }), page({ id: 'home' })],
          routes: [route({ pageId: 'home', path: 'h' })],
        }),
        EMPTY_RUNTIME_CONFIG,
        '',
      );

      expect(runtime.urlForPage('x')).toBeNull();
    });

    it('should be null when nothing is running', () => {
      expect(runtime.urlForPage('acc')).toBeNull();
    });

    it('should navigate to a page', async () => {
      runtime.start(app(), EMPTY_RUNTIME_CONFIG, '/run/bank');

      expect(runtime.goToPage('acc')).toBe(true);
      await vi.waitFor(() => expect(router.url).toBe('/run/bank/accounts'));
    });

    it('should not navigate when nothing is running', () => {
      expect(runtime.goToPage('acc')).toBe(false);
    });

    it('should not navigate to a page no route reaches', () => {
      runtime.start(app(), EMPTY_RUNTIME_CONFIG, '');

      expect(runtime.goToPage('nope')).toBe(false);
    });
  });
});
