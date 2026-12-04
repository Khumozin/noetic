import { computed, inject, Service, signal } from '@angular/core';
import { AppRoute, RouteGuard } from '../models/route.schema';
import { AppService } from './app-service';

function createRoute(
  data?: Partial<Omit<AppRoute, 'id' | 'children'>>,
): AppRoute {
  return {
    name: 'New Route',
    path: '',
    pageId: null,
    children: [],
    lazyLoad: false,
    guards: [],
    redirectTo: null,
    icon: '',
    ...data,
    id: crypto.randomUUID(),
  };
}

function findRoute(routes: AppRoute[], id: string | null): AppRoute | null {
  if (!id) return null;
  for (const route of routes) {
    if (route.id === id) return route;
    const found = findRoute(route.children, id);
    if (found) return found;
  }
  return null;
}

function mapRoute(
  routes: AppRoute[],
  id: string,
  fn: (route: AppRoute) => AppRoute,
): AppRoute[] {
  return routes.map(route =>
    route.id === id
      ? fn(route)
      : { ...route, children: mapRoute(route.children, id, fn) },
  );
}

function removeRoute(routes: AppRoute[], id: string): AppRoute[] {
  return routes
    .filter(route => route.id !== id)
    .map(route => ({ ...route, children: removeRoute(route.children, id) }));
}

function addChildRoute(
  routes: AppRoute[],
  parentId: string | null,
  route: AppRoute,
): AppRoute[] {
  if (parentId === null) return [...routes, route];
  return routes.map(r =>
    r.id === parentId
      ? { ...r, children: [...r.children, route] }
      : { ...r, children: addChildRoute(r.children, parentId, route) },
  );
}

function moveRoute(routes: AppRoute[], id: string, by: -1 | 1): AppRoute[] {
  const index = routes.findIndex(r => r.id === id);
  if (index === -1) {
    return routes.map(r => ({ ...r, children: moveRoute(r.children, id, by) }));
  }

  const targetIndex = index + by;
  if (targetIndex < 0 || targetIndex >= routes.length) return routes;

  const reordered = [...routes];
  const [moved] = reordered.splice(index, 1);
  reordered.splice(targetIndex, 0, moved);
  return reordered;
}

@Service()
export class RoutesService {
  private readonly _appService = inject(AppService);

  private readonly _activeRouteId = signal<string | null>(null);

  readonly routes = computed(() => this._appService.activeApp().routes);

  /**
   * Unlike `PagesService.activePage`, this does NOT fall back to the first
   * route: having zero routes, or none selected, are both legitimate states
   * here.
   */
  readonly activeRoute = computed<AppRoute | null>(() =>
    findRoute(this.routes(), this._activeRouteId()),
  );

  selectRoute(id: string | null): void {
    this._activeRouteId.set(id);
  }

  /** `parentId: null` adds a top-level route; otherwise nests under that route's `children`. */
  addRoute(
    parentId: string | null,
    data?: Partial<Omit<AppRoute, 'id' | 'children'>>,
  ): string {
    const route = createRoute(data);
    this._appService.updateActiveApp(app => ({
      ...app,
      routes: addChildRoute(app.routes, parentId, route),
    }));
    return route.id;
  }

  updateRoute(
    id: string,
    data: Partial<Omit<AppRoute, 'id' | 'children'>>,
  ): void {
    this._mapRoutes(id, route => ({ ...route, ...data }));
  }

  deleteRoute(id: string): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      routes: removeRoute(app.routes, id),
    }));
    if (!findRoute(this.routes(), this._activeRouteId())) {
      this._activeRouteId.set(null);
    }
  }

  /** Moves a route one position earlier among its siblings, if it isn't already first. */
  moveRouteUp(id: string): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      routes: moveRoute(app.routes, id, -1),
    }));
  }

  /** Moves a route one position later among its siblings, if it isn't already last. */
  moveRouteDown(id: string): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      routes: moveRoute(app.routes, id, 1),
    }));
  }

  addGuard(routeId: string): void {
    const guard: RouteGuard = {
      id: crypto.randomUUID(),
      type: 'auth',
      redirectTo: null,
    };
    this._mapRoutes(routeId, route => ({
      ...route,
      guards: [...route.guards, guard],
    }));
  }

  updateGuard(
    routeId: string,
    guardId: string,
    data: Partial<Omit<RouteGuard, 'id'>>,
  ): void {
    this._mapRoutes(routeId, route => ({
      ...route,
      guards: route.guards.map(g => (g.id === guardId ? { ...g, ...data } : g)),
    }));
  }

  removeGuard(routeId: string, guardId: string): void {
    this._mapRoutes(routeId, route => ({
      ...route,
      guards: route.guards.filter(g => g.id !== guardId),
    }));
  }

  private _mapRoutes(id: string, fn: (route: AppRoute) => AppRoute): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      routes: mapRoute(app.routes, id, fn),
    }));
  }
}
