import {
  ComponentFixture,
  DeferBlockBehavior,
  TestBed,
} from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { APP_PERSISTENCE, AppService } from '../shared/services/app-service';
import { makeApp, page } from './make-test-app';
import { RunStub } from './run-stub';
import { RuntimeApp } from './runtime-app';
import { RuntimeService } from './runtime-service';

describe('RuntimeApp (standalone)', () => {
  let fixture: ComponentFixture<RuntimeApp>;
  let el: HTMLElement;
  let files: Record<string, { body: string; status?: number }>;
  let setItem: ReturnType<typeof vi.fn>;

  const app = () =>
    makeApp({
      pages: [
        page({
          id: 'home',
          name: 'Home',
          rows: [
            {
              id: 'r',
              fields: [
                {
                  id: 'h',
                  type: 'heading',
                  label: 'H',
                  content: 'Standalone home',
                  required: false,
                },
              ],
            },
          ],
        }),
      ],
    });

  beforeEach(() => {
    setItem = vi.fn();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem });
    files = {
      'app.noetic.json': {
        body: JSON.stringify({ schemaVersion: 1, app: app() }),
      },
      'config.json': { body: '{"environment":{"base":"http://prod"}}' },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const file = files[url];
        return file
          ? new Response(file.body, { status: file.status ?? 200 })
          : new Response('', { status: 404 });
      }),
    );
    TestBed.configureTestingModule({
      imports: [RuntimeApp],
      providers: [
        { provide: APP_PERSISTENCE, useValue: false },
        provideRouter([{ path: '**', component: RunStub }]),
      ],
      deferBlockBehavior: DeferBlockBehavior.Playthrough,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function boot() {
    fixture = TestBed.createComponent(RuntimeApp);
    el = fixture.nativeElement;
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  const cy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy=${name}]`);

  it('should load the app and show it at the root', async () => {
    await boot();

    expect(cy('run-shell')).not.toBeNull();
    expect(el.textContent).toContain('Standalone home');
  });

  it('should read both files from beside the page', async () => {
    await boot();

    const fetched = (
      fetch as unknown as ReturnType<typeof vi.fn>
    ).mock.calls.map(c => c[0]);
    expect(fetched).toEqual(['app.noetic.json', 'config.json']);
  });

  it('should apply the config', async () => {
    await boot();

    const apps = TestBed.inject(AppService);
    expect(apps.activeApp().environments[0].variables[0].value).toBe(
      'http://prod',
    );
  });

  it('should run read-only at the root of the site', async () => {
    await boot();

    expect(TestBed.inject(RuntimeService).base()).toBe('');
    expect(TestBed.inject(AppService).isRunning()).toBe(true);
  });

  it('should write nothing to the host’s browser storage', async () => {
    await boot();
    TestBed.tick();

    const keys = setItem.mock.calls.map(c => c[0]);
    expect(keys).not.toContain('noetic-apps');
    expect(keys).not.toContain('noetic-app-active-id');
  });

  it('should run without a config.json', async () => {
    delete files['config.json'];

    await boot();

    expect(cy('run-shell')).not.toBeNull();
  });

  it('should show a loading note first', () => {
    fixture = TestBed.createComponent(RuntimeApp);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Loading');
  });

  describe('when it cannot start', () => {
    it('should say the app file is missing', async () => {
      delete files['app.noetic.json'];

      await boot();

      expect(cy('run-error-message')!.textContent).toContain(
        'Could not load app.noetic.json (404)',
      );
      expect(cy('run-shell')).toBeNull();
    });

    it('should say the app file is not an app', async () => {
      files['app.noetic.json'] = { body: '{"a":1}' };

      await boot();

      expect(cy('run-error-message')!.textContent).toContain(
        'not a Noetic app',
      );
    });

    it('should say the app file is not JSON', async () => {
      files['app.noetic.json'] = { body: '<html>' };

      await boot();

      expect(cy('run-error-message')!.textContent).toContain('not valid JSON');
    });

    it('should say the config is wrong rather than ignore it', async () => {
      files['config.json'] = { body: '{"signedIn":"yes"}' };

      await boot();

      expect(cy('run-error-message')!.textContent).toContain(
        'config.json is not valid',
      );
    });

    it('should announce the problem to assistive technology', async () => {
      delete files['app.noetic.json'];

      await boot();

      expect(cy('run-error')!.getAttribute('role')).toBe('alert');
      expect(cy('run-error')!.querySelector('h1')).not.toBeNull();
    });

    it('should not start anything', async () => {
      files['app.noetic.json'] = { body: '{"a":1}' };

      await boot();

      expect(TestBed.inject(RuntimeService).active()).toBe(false);
    });
  });
});
