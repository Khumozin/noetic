import {
  ComponentFixture,
  DeferBlockBehavior,
  TestBed,
} from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AppService } from '../shared/services/app-service';
import { page } from './make-test-app';
import { RunLoader } from './run-loader';
import { RunStub } from './run-stub';
import { RuntimeService } from './runtime-service';

describe('RunLoader', () => {
  let fixture: ComponentFixture<RunLoader>;
  let el: HTMLElement;
  let apps: AppService;
  let runtime: RuntimeService;
  let fetchStub: ReturnType<typeof vi.fn>;

  const heading = (text: string) => ({
    id: 'r',
    fields: [
      { id: 'h', type: 'heading', label: text, content: text, required: false },
    ],
  });

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    // no config.json by default
    fetchStub = vi.fn(async () => new Response('', { status: 404 }));
    vi.stubGlobal('fetch', fetchStub);
    TestBed.configureTestingModule({
      imports: [RunLoader],
      providers: [provideRouter([{ path: '**', component: RunStub }])],
      deferBlockBehavior: DeferBlockBehavior.Playthrough,
    });
    apps = TestBed.inject(AppService);
    runtime = TestBed.inject(RuntimeService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function settle() {
    for (let i = 0; i < 3; i++) {
      await fixture.whenStable();
      await new Promise(resolve => setTimeout(resolve));
    }
    await fixture.whenStable();
  }

  async function run(slug: string) {
    fixture = TestBed.createComponent(RunLoader);
    fixture.componentRef.setInput('slug', slug);
    el = fixture.nativeElement;
    await settle();
  }

  const cy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy=${name}]`);

  /** Saves an app under a slug the way the builder would. */
  function save(slug: string, text = 'Hello from the app') {
    const id = apps.createApp('Saved app');
    apps.updateActiveAppMetadata({ slug });
    apps.updateActiveApp(a => ({
      ...a,
      pages: [
        page({ id: 'home', name: 'Home', slug: 'home', rows: [heading(text)] }),
      ],
      homePageId: 'home',
    }));
    return id;
  }

  it('should run the app with that slug, full screen', async () => {
    save('bank');

    await run('bank');

    expect(cy('run-shell')).not.toBeNull();
    expect(el.textContent).toContain('Hello from the app');
    expect(runtime.active()).toBe(true);
    expect(runtime.base()).toBe('/run/bank');
  });

  it('should say when no saved app has that slug', async () => {
    await run('nope');

    expect(cy('run-error-message')!.textContent).toContain('"nope"');
    expect(cy('run-shell')).toBeNull();
    expect(runtime.active()).toBe(false);
  });

  it('should explain that apps are saved per browser', async () => {
    await run('nope');

    expect(cy('run-error')!.textContent).toContain('saved per browser');
  });

  it('should run the first app when two share a slug', async () => {
    save('same', 'first');
    save('same', 'second');
    apps.selectApp(apps.apps().find(a => a.metadata.slug === 'same')!.id);

    await run('same');

    expect(el.textContent).toContain('first');
  });

  it('should show the app read-only, leaving the saved one untouched', async () => {
    save('bank');
    const before = JSON.stringify(apps.apps());

    await run('bank');
    apps.updateActiveApp(a => ({ ...a, homePageId: 'changed' }));

    expect(JSON.stringify(apps.apps())).toBe(before);
  });

  it('should give the builder its app back when it is closed', async () => {
    const id = save('bank');
    apps.selectApp(apps.apps()[0].id);
    await run('bank');

    fixture.destroy();

    expect(runtime.active()).toBe(false);
    expect(apps.isRunning()).toBe(false);
    expect(apps.apps().some(a => a.id === id)).toBe(true);
  });

  it('should switch to another app when the slug changes', async () => {
    save('one', 'First app');
    save('two', 'Second app');
    await run('one');

    fixture.componentRef.setInput('slug', 'two');
    await settle();

    expect(el.textContent).toContain('Second app');
    expect(runtime.base()).toBe('/run/two');
  });

  it('should ignore an answer for an app that was left meanwhile', async () => {
    save('one', 'First app');
    save('two', 'Second app');
    let release!: (r: Response) => void;
    fetchStub.mockImplementationOnce(
      () => new Promise<Response>(r => (release = r)),
    );
    fixture = TestBed.createComponent(RunLoader);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('slug', 'one');
    await fixture.whenStable();

    fixture.componentRef.setInput('slug', 'two');
    await fixture.whenStable();
    release(new Response('', { status: 404 }));
    await settle();

    expect(runtime.base()).toBe('/run/two');
    expect(el.textContent).toContain('Second app');
  });

  describe('config.json', () => {
    const config = (body: string) =>
      fetchStub.mockImplementation(
        async () => new Response(body, { status: 200 }),
      );

    it('should be optional', async () => {
      save('bank');

      await run('bank');

      expect(cy('run-error')).toBeNull();
    });

    it('should be ignored when the dev server answers with its index page', async () => {
      save('bank');
      config('<!doctype html><html></html>');

      await run('bank');

      expect(cy('run-shell')).not.toBeNull();
    });

    it('should be applied in memory', async () => {
      save('bank');
      config('{"environment":{"base":"http://prod"}}');

      await run('bank');

      expect(apps.activeApp().environments[0].variables[0].value).toBe(
        'http://prod',
      );
      expect(apps.apps().some(a => a.environments.length > 0)).toBe(false);
    });

    it('should stop the app with an error when it is wrong', async () => {
      save('bank');
      config('{"environment":{"base":5}}');

      await run('bank');

      expect(cy('run-error-message')!.textContent).toContain(
        'config.json is not valid',
      );
      expect(runtime.active()).toBe(false);
    });
  });
});
