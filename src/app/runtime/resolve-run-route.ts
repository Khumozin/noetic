import { AngularApp } from '../shared/models/app.schema';
import { AppRoute } from '../shared/models/route.schema';

/** One entry of the running app's sidebar. */
export interface RunNavItem {
  id: string;
  name: string;
  icon: string;
  /** The URL path below the app's base, no slashes at either end; '' is the home page. */
  path: string;
  /** The page it opens; null for a group that only holds children. */
  pageId: string | null;
  children: RunNavItem[];
}

export interface RunTrailStep {
  name: string;
  path: string;
}

export type RunResolution =
  | { kind: 'page'; pageId: string; path: string; trail: RunTrailStep[] }
  | { kind: 'redirect'; to: string }
  | { kind: 'forbidden'; path: string }
  | { kind: 'not-found'; path: string };

const MAX_REDIRECTS = 6;

/** `/a//b/` → `a/b`. */
export function normalizePath(path: string): string {
  return path
    .split('/')
    .map(part => part.trim())
    .filter(part => part !== '')
    .join('/');
}

const join = (prefix: string, own: string) => normalizePath(`${prefix}/${own}`);

interface FlatRoute {
  route: AppRoute;
  fullPath: string;
  /** The routes from the top down to this one. */
  chain: { route: AppRoute; fullPath: string }[];
}

function flatten(
  routes: AppRoute[],
  prefix = '',
  parents: FlatRoute['chain'] = [],
): FlatRoute[] {
  const result: FlatRoute[] = [];
  for (const route of routes) {
    const fullPath = join(prefix, route.path);
    const chain = [...parents, { route, fullPath }];
    result.push({ route, fullPath, chain });
    result.push(...flatten(route.children, fullPath, chain));
  }
  return result;
}

/**
 * The sidebar: the route tree if the app has one, else one link per page
 * (the home page first, at the root; the others at their slug).
 */
export function buildRunNav(app: AngularApp): RunNavItem[] {
  if (app.routes.length > 0) {
    const toItem = (route: AppRoute, prefix: string): RunNavItem => {
      const path = join(prefix, route.path);
      return {
        id: route.id,
        name: route.name,
        icon: route.icon,
        path,
        pageId: route.pageId,
        children: route.children.map(child => toItem(child, path)),
      };
    };
    return app.routes.map(route => toItem(route, ''));
  }
  const pages = [...app.pages].sort(
    (a, b) => Number(b.id === app.homePageId) - Number(a.id === app.homePageId),
  );
  return pages.map(page => ({
    id: page.id,
    name: page.name,
    icon: '',
    path: page.id === app.homePageId ? '' : normalizePath(page.slug),
    pageId: page.id,
    children: [],
  }));
}

/** The URL path that opens `pageId`, or null when no route or slug reaches it. */
export function pathForPage(app: AngularApp, pageId: string): string | null {
  if (app.routes.length > 0) {
    const flat = flatten(app.routes).find(f => f.route.pageId === pageId);
    if (flat) return flat.fullPath;
    return pageId === app.homePageId ? '' : null;
  }
  const page = app.pages.find(p => p.id === pageId);
  if (!page) return null;
  return page.id === app.homePageId ? '' : normalizePath(page.slug);
}

/**
 * Decides what a URL path shows. Follows route redirects, and refuses a route
 * behind an `auth` guard unless the user is signed in (sending them to the
 * guard's redirect when it has one). Pure.
 */
export function resolveRunPath(
  app: AngularApp,
  rawPath: string,
  signedIn: boolean,
): RunResolution {
  const original = normalizePath(rawPath);
  let path = original;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const outcome = resolveOnce(app, path, signedIn);
    if (outcome.kind !== 'redirect') {
      return path === original || outcome.kind !== 'page'
        ? outcome
        : { kind: 'redirect', to: path };
    }
    path = outcome.to;
  }
  return { kind: 'not-found', path: original };
}

function resolveOnce(
  app: AngularApp,
  path: string,
  signedIn: boolean,
): RunResolution {
  const pageExists = (id: string | null): id is string =>
    id !== null && app.pages.some(p => p.id === id);

  if (app.routes.length > 0) {
    const flat = flatten(app.routes);
    const hit = flat.find(
      f => f.fullPath === path && (f.route.pageId || f.route.redirectTo),
    );

    if (!hit) {
      if (path === '') {
        // no route claims the root: the home page, else the first page
        const first = flat.find(f => pageExists(f.route.pageId));
        const home = pageExists(app.homePageId)
          ? app.homePageId
          : (first?.route.pageId ?? null);
        if (!pageExists(home)) return { kind: 'not-found', path };
        // when a route also reaches the home page, that route is the current one
        const via = flat.find(f => f.route.pageId === home);
        return {
          kind: 'page',
          pageId: home,
          path: via?.fullPath ?? '',
          trail: via
            ? via.chain.map(c => ({ name: c.route.name, path: c.fullPath }))
            : [],
        };
      }
      return { kind: 'not-found', path };
    }

    for (const { route } of hit.chain) {
      const guarded = route.guards.some(g => g.type === 'auth');
      if (guarded && !signedIn) {
        const guard = route.guards.find(g => g.type === 'auth')!;
        const to =
          guard.redirectTo === null ? null : normalizePath(guard.redirectTo);
        if (to === null || to === path) return { kind: 'forbidden', path };
        return { kind: 'redirect', to };
      }
    }

    if (hit.route.redirectTo) {
      return { kind: 'redirect', to: normalizePath(hit.route.redirectTo) };
    }
    if (!pageExists(hit.route.pageId)) return { kind: 'not-found', path };

    return {
      kind: 'page',
      pageId: hit.route.pageId,
      path,
      trail: hit.chain.map(c => ({ name: c.route.name, path: c.fullPath })),
    };
  }

  // no route tree: pages by slug, the home page at the root
  const page =
    path === ''
      ? app.pages.find(p => p.id === app.homePageId)
      : app.pages.find(p => normalizePath(p.slug) === path);
  return page
    ? {
        kind: 'page',
        pageId: page.id,
        path,
        trail: path ? [{ name: page.name, path }] : [],
      }
    : { kind: 'not-found', path };
}
