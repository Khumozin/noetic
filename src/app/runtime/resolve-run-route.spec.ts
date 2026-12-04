import { makeApp, page, route } from './make-test-app';
import {
  buildRunNav,
  normalizePath,
  pathForPage,
  resolveRunPath,
} from './resolve-run-route';

const pages = [
  page({ id: 'home', name: 'Home', slug: 'home' }),
  page({ id: 'acc', name: 'Accounts', slug: 'accounts' }),
  page({ id: 'tx', name: 'Transactions', slug: 'transactions' }),
  page({ id: 'login', name: 'Login', slug: 'login' }),
];

const tree = () =>
  makeApp({
    pages,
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
          route({ id: 'r-new', name: 'New', path: '/new/', pageId: 'acc' }),
        ],
      }),
    ],
  });

describe('normalizePath', () => {
  it.each([
    ['', ''],
    ['/', ''],
    ['a', 'a'],
    ['/a/', 'a'],
    ['a//b', 'a/b'],
    [' a / b ', 'a/b'],
  ])('should turn %j into %j', (input, expected) => {
    expect(normalizePath(input)).toBe(expected);
  });
});

describe('buildRunNav', () => {
  it('should follow the route tree, with full paths', () => {
    const nav = buildRunNav(tree());

    expect(nav.map(i => [i.name, i.path, i.pageId])).toEqual([
      ['Accounts', 'accounts', 'acc'],
      ['Money', 'money', null],
    ]);
    expect(nav[1].children.map(c => [c.name, c.path])).toEqual([
      ['Transactions', 'money/transactions'],
      ['New', 'money/new'],
    ]);
  });

  it('should carry the icon', () => {
    expect(buildRunNav(tree())[0].icon).toBe('lucideUsers');
  });

  it('should list the pages when the app has no routes, the home page first at the root', () => {
    const nav = buildRunNav(makeApp({ pages: [pages[1], pages[0], pages[2]] }));

    expect(nav.map(i => [i.name, i.path])).toEqual([
      ['Home', ''],
      ['Accounts', 'accounts'],
      ['Transactions', 'transactions'],
    ]);
  });

  it('should be empty for an app with nothing in it', () => {
    expect(buildRunNav(makeApp({ pages: [] }))).toEqual([]);
  });
});

describe('pathForPage', () => {
  it('should find the route that opens a page', () => {
    expect(pathForPage(tree(), 'tx')).toBe('money/transactions');
  });

  it('should use the first route when several open the page', () => {
    expect(pathForPage(tree(), 'acc')).toBe('accounts');
  });

  it('should send the home page to the root when no route reaches it', () => {
    expect(pathForPage(tree(), 'home')).toBe('');
  });

  it('should be null for a page nothing reaches', () => {
    expect(pathForPage(tree(), 'login')).toBeNull();
  });

  it('should use slugs when there are no routes', () => {
    const app = makeApp({ pages });

    expect(pathForPage(app, 'acc')).toBe('accounts');
    expect(pathForPage(app, 'home')).toBe('');
  });

  it('should be null for a page that does not exist', () => {
    expect(pathForPage(makeApp({ pages }), 'nope')).toBeNull();
  });
});

describe('resolveRunPath', () => {
  describe('with routes', () => {
    const resolve = (path: string, signedIn = false) =>
      resolveRunPath(tree(), path, signedIn);

    it('should open the page of a route', () => {
      expect(resolve('accounts')).toEqual({
        kind: 'page',
        pageId: 'acc',
        path: 'accounts',
        trail: [{ name: 'Accounts', path: 'accounts' }],
      });
    });

    it('should open a nested route with its trail', () => {
      expect(resolve('money/transactions')).toEqual({
        kind: 'page',
        pageId: 'tx',
        path: 'money/transactions',
        trail: [
          { name: 'Money', path: 'money' },
          { name: 'Transactions', path: 'money/transactions' },
        ],
      });
    });

    it('should ignore slashes and whitespace around the path', () => {
      expect(resolve('/accounts/')).toMatchObject({
        kind: 'page',
        pageId: 'acc',
      });
    });

    it('should open the home page at the root', () => {
      expect(resolve('')).toEqual({
        kind: 'page',
        pageId: 'home',
        path: '',
        trail: [],
      });
    });

    it('should report the route that reaches the home page as the current one', () => {
      const app = makeApp({
        pages,
        routes: [
          route({
            id: 'r-home',
            name: 'Home',
            path: 'overview',
            pageId: 'home',
          }),
        ],
      });

      expect(resolveRunPath(app, '', false)).toEqual({
        kind: 'page',
        pageId: 'home',
        path: 'overview',
        trail: [{ name: 'Home', path: 'overview' }],
      });
    });

    it('should open the first routed page at the root when there is no home page', () => {
      const app = { ...tree(), homePageId: null };

      expect(resolveRunPath(app, '', false)).toMatchObject({
        kind: 'page',
        pageId: 'acc',
      });
    });

    it('should be not found for an address no route has', () => {
      expect(resolve('nope')).toEqual({ kind: 'not-found', path: 'nope' });
    });

    it('should not open a group that has no page', () => {
      expect(resolve('money')).toEqual({ kind: 'not-found', path: 'money' });
    });

    it('should be not found when the route points to a page that was deleted', () => {
      const app = makeApp({
        pages,
        routes: [route({ path: 'gone', pageId: 'deleted' })],
      });

      expect(resolveRunPath(app, 'gone', false).kind).toBe('not-found');
    });

    it('should not fall back to a slug when the app has routes', () => {
      expect(resolve('transactions').kind).toBe('not-found');
    });

    it('should let a route own the root', () => {
      const app = makeApp({
        pages,
        routes: [route({ path: '', pageId: 'tx' })],
      });

      expect(resolveRunPath(app, '', false)).toMatchObject({ pageId: 'tx' });
    });
  });

  describe('redirects', () => {
    const app = (redirects: Record<string, string>) =>
      makeApp({
        pages,
        routes: [
          route({ id: 'a', path: 'old', redirectTo: redirects['old'] ?? null }),
          route({
            id: 'b',
            path: 'older',
            redirectTo: redirects['older'] ?? null,
          }),
          route({ id: 'c', path: 'accounts', pageId: 'acc' }),
        ],
      });

    it('should send a redirecting route to its target', () => {
      expect(resolveRunPath(app({ old: 'accounts' }), 'old', false)).toEqual({
        kind: 'redirect',
        to: 'accounts',
      });
    });

    it('should accept a target written with slashes', () => {
      expect(resolveRunPath(app({ old: '/accounts/' }), 'old', false)).toEqual({
        kind: 'redirect',
        to: 'accounts',
      });
    });

    it('should follow a chain of redirects to the end', () => {
      expect(
        resolveRunPath(app({ older: 'old', old: 'accounts' }), 'older', false),
      ).toEqual({ kind: 'redirect', to: 'accounts' });
    });

    it('should give up on a loop', () => {
      expect(
        resolveRunPath(app({ old: 'older', older: 'old' }), 'old', false),
      ).toEqual({ kind: 'not-found', path: 'old' });
    });

    it('should be not found when the target does not exist', () => {
      expect(resolveRunPath(app({ old: 'nowhere' }), 'old', false)).toEqual({
        kind: 'not-found',
        path: 'nowhere',
      });
    });

    it('should redirect to the root (written /), which shows the home page', () => {
      expect(resolveRunPath(app({ old: '/' }), 'old', false)).toEqual({
        kind: 'redirect',
        to: '',
      });
    });
  });

  describe('auth guards', () => {
    const guarded = (
      redirectTo: string | null,
      signedIn: boolean,
      path = 'secret',
    ) =>
      resolveRunPath(
        makeApp({
          pages,
          routes: [
            route({
              id: 's',
              path: 'secret',
              pageId: 'acc',
              guards: [{ id: 'g', type: 'auth', redirectTo }],
            }),
            route({ id: 'l', path: 'login', pageId: 'login' }),
            route({
              id: 'p',
              path: 'parent',
              guards: [{ id: 'g2', type: 'auth', redirectTo: 'login' }],
              children: [route({ id: 'c', path: 'child', pageId: 'tx' })],
            }),
          ],
        }),
        path,
        signedIn,
      );

    it('should send a signed-out visitor to the guard’s redirect', () => {
      expect(guarded('login', false)).toEqual({
        kind: 'redirect',
        to: 'login',
      });
    });

    it('should forbid it when the guard has no redirect', () => {
      expect(guarded(null, false)).toEqual({
        kind: 'forbidden',
        path: 'secret',
      });
    });

    it('should let a signed-in visitor in', () => {
      expect(guarded('login', true)).toMatchObject({
        kind: 'page',
        pageId: 'acc',
      });
    });

    it('should forbid it rather than loop when the redirect is the route itself', () => {
      expect(guarded('secret', false)).toEqual({
        kind: 'forbidden',
        path: 'secret',
      });
    });

    it('should guard the children of a guarded route', () => {
      expect(guarded(null, false, 'parent/child')).toEqual({
        kind: 'redirect',
        to: 'login',
      });
      expect(guarded(null, true, 'parent/child')).toMatchObject({
        pageId: 'tx',
      });
    });

    it('should ignore can-deactivate guards', () => {
      const app = makeApp({
        pages,
        routes: [
          route({
            path: 'x',
            pageId: 'acc',
            guards: [{ id: 'g', type: 'can-deactivate', redirectTo: null }],
          }),
        ],
      });

      expect(resolveRunPath(app, 'x', false)).toMatchObject({ kind: 'page' });
    });

    it('should not guard a route that has no guards', () => {
      expect(guarded(null, false, 'login')).toMatchObject({ pageId: 'login' });
    });
  });

  describe('without routes', () => {
    const app = makeApp({ pages });

    it('should open the home page at the root', () => {
      expect(resolveRunPath(app, '', false)).toEqual({
        kind: 'page',
        pageId: 'home',
        path: '',
        trail: [],
      });
    });

    it('should open a page at its slug', () => {
      expect(resolveRunPath(app, 'accounts', false)).toEqual({
        kind: 'page',
        pageId: 'acc',
        path: 'accounts',
        trail: [{ name: 'Accounts', path: 'accounts' }],
      });
    });

    it('should be not found for an unknown slug', () => {
      expect(resolveRunPath(app, 'nope', false).kind).toBe('not-found');
    });

    it('should be not found at the root when there is no home page', () => {
      expect(
        resolveRunPath(makeApp({ pages, homePageId: null }), '', false).kind,
      ).toBe('not-found');
    });
  });
});
