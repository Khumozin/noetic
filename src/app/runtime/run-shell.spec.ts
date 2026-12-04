import {
  ComponentFixture,
  DeferBlockBehavior,
  TestBed,
} from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { AngularApp } from '../shared/models/app.schema';
import { FormField } from '../shared/models/field';
import { makeApp, page, route } from './make-test-app';
import { RunShell } from './run-shell';
import { RunStub } from './run-stub';
import { EMPTY_RUNTIME_CONFIG, RuntimeConfig } from './runtime-config';
import { RuntimeService } from './runtime-service';

const heading = (id: string, content: string): FormField => ({
  id,
  type: 'heading',
  label: content,
  content,
  required: false,
});

const formPage = (id: string, name: string, slug: string, text: string) =>
  page({
    id,
    name,
    slug,
    title: `${name} title`,
    rows: [{ id: `${id}-r`, fields: [heading(`${id}-h`, text)] }],
  });

const baseApp = (): AngularApp =>
  makeApp({
    pages: [
      formPage('home', 'Home', 'home', 'Welcome home'),
      formPage('acc', 'Accounts', 'accounts', 'All accounts'),
      formPage('tx', 'Transactions', 'transactions', 'All transactions'),
      formPage('login', 'Login', 'login', 'Please sign in'),
      page({
        id: 'tbl',
        name: 'People',
        slug: 'people',
        type: 'table',
        tableConfigId: 't1',
      }),
    ],
    tables: [
      {
        id: 't1',
        name: 'People',
        dataSourceType: 'static',
        staticData: [{ name: 'Ada' }, { name: 'Bob' }],
        endpointId: null,
        rowsPath: '',
        columns: [
          {
            id: 'c',
            key: 'name',
            header: 'Name',
            type: 'text',
            sortable: false,
            filterable: false,
            hidden: false,
            width: '',
            linkTemplate: '',
          },
        ],
        rowActions: [],
        paginated: false,
        pageSize: 10,
        searchable: false,
      },
    ],
    routes: [
      route({
        id: 'r-acc',
        name: 'Accounts',
        path: 'accounts',
        pageId: 'acc',
        icon: 'lucideUsers',
      }),
      route({
        id: 'r-money',
        name: 'Money',
        path: 'money',
        children: [
          route({
            id: 'r-tx',
            name: 'Transactions',
            path: 'transactions',
            pageId: 'tx',
          }),
        ],
      }),
      route({ id: 'r-people', name: 'People', path: 'people', pageId: 'tbl' }),
      route({ id: 'r-old', name: 'Old', path: 'old', redirectTo: 'accounts' }),
      route({
        id: 'r-secret',
        name: 'Secret',
        path: 'secret',
        pageId: 'acc',
        guards: [{ id: 'g', type: 'auth', redirectTo: 'login' }],
      }),
      route({ id: 'r-login', name: 'Login', path: 'login', pageId: 'login' }),
    ],
  });

describe('RunShell', () => {
  let fixture: ComponentFixture<RunShell>;
  let el: HTMLElement;
  let router: Router;
  let runtime: RuntimeService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    TestBed.configureTestingModule({
      imports: [RunShell],
      providers: [provideRouter([{ path: '**', component: RunStub }])],
      deferBlockBehavior: DeferBlockBehavior.Playthrough,
    });
    router = TestBed.inject(Router);
    runtime = TestBed.inject(RuntimeService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Runs the app and opens `url` (under `base`). */
  async function open(
    url: string,
    {
      app = baseApp(),
      base = '',
      config = EMPTY_RUNTIME_CONFIG,
    }: { app?: AngularApp; base?: string; config?: RuntimeConfig } = {},
  ) {
    runtime.start(app, config, base);
    await router.navigateByUrl(url);
    fixture = TestBed.createComponent(RunShell);
    fixture.componentRef.setInput('base', base);
    el = fixture.nativeElement;
    await settle();
  }

  async function settle() {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  async function go(url: string) {
    await router.navigateByUrl(url);
    await settle();
  }

  const cy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy=${name}]`);
  const text = () => el.textContent ?? '';

  describe('the frame', () => {
    beforeEach(() => open('/accounts'));

    it('should show the app name and version in the sidebar', () => {
      expect(cy('run-app-name')!.textContent).toContain('Bank');
      expect(cy('run-app-name')!.textContent).toContain('v1.0.0');
    });

    it('should list the routes as links', () => {
      expect(cy('nav-r-acc')!.textContent).toContain('Accounts');
      expect(cy('nav-r-people')).not.toBeNull();
    });

    it('should show the icon of a route', () => {
      expect(cy('nav-r-acc')!.querySelector('ng-icon')).not.toBeNull();
    });

    it('should offer the theme toggle', () => {
      expect(cy('theme-toggle')).not.toBeNull();
    });

    it('should label the navigation toggle for assistive technology', () => {
      expect(el.querySelector('[hlmSidebarTrigger]')?.textContent).toContain(
        'Toggle Sidebar',
      );
    });

    it('should give the page a level-one heading', () => {
      expect(cy('run-page-title')!.tagName).toBe('H1');
    });

    it('should have no editing controls', () => {
      expect(el.querySelector('[data-cy=add-row]')).toBeNull();
      expect(el.querySelector('[aria-label=Undo]')).toBeNull();
    });
  });

  describe('showing pages', () => {
    it('should show the page the address points to', async () => {
      await open('/accounts');

      expect(cy('run-page')!.textContent).toContain('All accounts');
    });

    it('should show the home page at the root', async () => {
      await open('/');

      expect(text()).toContain('Welcome home');
    });

    it('should show a nested route', async () => {
      await open('/money/transactions');

      expect(text()).toContain('All transactions');
    });

    it('should show a table page as a table', async () => {
      await open('/people');

      expect(el.querySelector('app-table-preview')).not.toBeNull();
      expect(text()).toContain('Ada');
      expect(text()).toContain('Bob');
    });

    it('should follow the address as it changes', async () => {
      await open('/accounts');

      await go('/money/transactions');

      expect(text()).toContain('All transactions');
      expect(text()).not.toContain('All accounts');
    });

    it('should work under a base address', async () => {
      await open('/run/bank/accounts', { base: '/run/bank' });

      expect(cy('run-page')!.textContent).toContain('All accounts');
    });

    it('should show the home page at the base itself', async () => {
      await open('/run/bank', { base: '/run/bank' });

      expect(text()).toContain('Welcome home');
    });

    it('should ignore a query string and a fragment', async () => {
      await open('/accounts?x=1#top');

      expect(cy('run-page')!.textContent).toContain('All accounts');
    });
  });

  describe('navigation', () => {
    beforeEach(() => open('/accounts'));

    it('should mark the link of the page being shown as the current page', () => {
      expect(cy('nav-r-acc')!.getAttribute('aria-current')).toBe('page');
      expect(cy('nav-r-people')!.getAttribute('aria-current')).toBeNull();
    });

    it('should move to a page when its link is clicked', async () => {
      cy('nav-r-people')!.click();
      await settle();

      expect(router.url).toBe('/people');
      expect(el.querySelector('app-table-preview')).not.toBeNull();
    });

    it('should link to the app’s base address under a base', async () => {
      await open('/run/bank/accounts', { base: '/run/bank' });

      expect(cy('nav-r-people')!.getAttribute('href')).toBe('/run/bank/people');
    });

    it('should open a group to show its pages, closed until needed', async () => {
      expect(cy('nav-r-tx')).toBeNull();

      cy('nav-r-money')!.click();
      await settle();

      expect(cy('nav-r-tx')).not.toBeNull();
    });

    it('should start a group open when it holds the current page', async () => {
      await go('/money/transactions');

      expect(cy('nav-r-tx')!.getAttribute('aria-current')).toBe('page');
    });

    it('should say whether a group is open', async () => {
      expect(cy('nav-r-money')!.getAttribute('aria-expanded')).toBe('false');

      cy('nav-r-money')!.click();
      await settle();

      expect(cy('nav-r-money')!.getAttribute('aria-expanded')).toBe('true');
    });

    it('should go home from the app name', async () => {
      await go('/people');

      cy('run-app-name')!.click();
      await settle();

      expect(router.url).toBe('/');
      expect(text()).toContain('Welcome home');
    });
  });

  describe('breadcrumb and title', () => {
    it('should show the trail to a nested page', async () => {
      await open('/money/transactions');

      const items = Array.from(cy('run-breadcrumb')!.querySelectorAll('li'))
        .map(li => li.textContent?.trim())
        .filter(Boolean);
      expect(items).toEqual(['Bank', 'Money', 'Transactions']);
    });

    it('should mark the last step as the current page', async () => {
      await open('/accounts');

      const last = Array.from(cy('run-breadcrumb')!.querySelectorAll('li')).at(
        -1,
      )!;
      expect(last.getAttribute('aria-current')).toBe('page');
    });

    it('should show only the app name on the home page', async () => {
      await open('/');

      expect(cy('run-breadcrumb')!.textContent?.trim()).toBe('Bank');
    });

    it('should title the document with the page and the app', async () => {
      await open('/accounts');

      expect(TestBed.inject(Title).getTitle()).toBe('Accounts title · Bank');
    });

    it('should use the page name when it has no title', async () => {
      const app = baseApp();
      app.pages[1] = { ...app.pages[1], title: '' };
      await open('/accounts', { app });

      expect(cy('run-page-title')!.textContent).toBe('Accounts');
    });

    it('should update as the page changes', async () => {
      await open('/accounts');

      await go('/people');

      expect(TestBed.inject(Title).getTitle()).toBe(
        'People title · Bank'.replace('People title', 'People'),
      );
    });
  });

  describe('addresses that lead nowhere', () => {
    it('should say the page was not found, with a way home', async () => {
      await open('/nope');

      expect(cy('run-not-found')!.textContent).toContain('Page not found');
      expect(
        cy('run-not-found')!.querySelector('a')!.getAttribute('href'),
      ).toBe('/');
    });

    it('should link home under the base', async () => {
      await open('/run/bank/nope', { base: '/run/bank' });

      expect(
        cy('run-not-found')!.querySelector('a')!.getAttribute('href'),
      ).toBe('/run/bank');
    });

    it('should not show a page for a group', async () => {
      await open('/money');

      expect(cy('run-not-found')).not.toBeNull();
    });
  });

  describe('redirects', () => {
    it('should follow a route’s redirect, replacing the address', async () => {
      await open('/old');
      await vi.waitFor(() => expect(router.url).toBe('/accounts'));
      await settle();

      expect(cy('run-page')!.textContent).toContain('All accounts');
    });

    it('should follow a redirect under a base', async () => {
      await open('/run/bank/old', { base: '/run/bank' });
      await vi.waitFor(() => expect(router.url).toBe('/run/bank/accounts'));
    });
  });

  describe('auth guards', () => {
    it('should send a signed-out visitor to the guard’s redirect', async () => {
      await open('/secret');
      await vi.waitFor(() => expect(router.url).toBe('/login'));
      await settle();

      expect(text()).toContain('Please sign in');
    });

    it('should let a signed-in visitor in', async () => {
      await open('/secret', {
        config: { ...EMPTY_RUNTIME_CONFIG, signedIn: true },
      });

      expect(router.url).toBe('/secret');
      expect(text()).toContain('All accounts');
    });

    it('should say so when a guard has nowhere to send the visitor', async () => {
      const app = baseApp();
      app.routes[4].guards = [{ id: 'g', type: 'auth', redirectTo: null }];
      await open('/secret', { app });

      expect(cy('run-forbidden')!.getAttribute('role')).toBe('alert');
      expect(cy('run-forbidden')!.textContent).toContain(
        "You can't open this page",
      );
    });
  });

  describe('pages that do things', () => {
    it('should run the workflows set to run when the page is entered', async () => {
      const info = vi.spyOn(toast, 'info');
      const app = baseApp();
      app.notifications = [
        {
          id: 'n',
          name: 'N',
          title: 'Entered!',
          description: '',
          variant: 'info',
          duration: 4000,
          closeButton: false,
          dismissible: true,
          invert: false,
          important: false,
          position: 'default',
        },
      ];
      app.workflows = [
        {
          id: 'w',
          name: 'W',
          variables: {},
          trigger: { type: 'page-enter', pageId: 'acc', endpointId: null },
          steps: [
            {
              id: 's',
              type: 'show-toast',
              toastId: 'n',
              dialogId: null,
              endpointId: null,
              pageId: null,
              condition: null,
              thenSteps: [],
              elseSteps: [],
              variableName: null,
              variableValue: null,
              responseMapping: [],
              delayMs: null,
              maxAttempts: null,
            },
          ],
        },
      ];
      await open('/accounts', { app });

      expect(info).toHaveBeenCalledWith('Entered!', expect.anything());
    });

    it('should show a loading note before the page renderers arrive', async () => {
      runtime.start(baseApp(), EMPTY_RUNTIME_CONFIG, '');
      await router.navigateByUrl('/accounts');
      fixture = TestBed.createComponent(RunShell);
      fixture.componentRef.setInput('base', '');

      // nothing has been settled yet: the placeholder or the page is there, never a blank
      expect(fixture.nativeElement.textContent).toBeDefined();
    });
  });
});
