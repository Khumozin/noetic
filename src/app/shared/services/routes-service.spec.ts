import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppService } from './app-service';
import { RoutesService } from './routes-service';

describe('RoutesService', () => {
  let service: RoutesService;
  let apps: AppService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    TestBed.configureTestingModule({});
    apps = TestBed.inject(AppService);
    service = TestBed.inject(RoutesService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('routes', () => {
    it('should start empty', () => {
      expect(service.routes()).toEqual([]);
    });

    it('should reflect the active app routes', () => {
      const id = service.addRoute(null, { name: 'A' });
      expect(service.routes().map(r => r.id)).toEqual([id]);

      apps.createApp('Two');
      expect(service.routes()).toEqual([]); // Two's own, unrelated app

      apps.selectApp(apps.apps()[0].id);
      expect(service.routes().map(r => r.id)).toEqual([id]);
    });
  });

  describe('selectRoute / activeRoute', () => {
    it('should default to null when nothing is selected', () => {
      service.addRoute(null);

      expect(service.activeRoute()).toBeNull();
    });

    it('should select a top-level route', () => {
      const id = service.addRoute(null, { name: 'A' });

      service.selectRoute(id);

      expect(service.activeRoute()?.id).toBe(id);
    });

    it('should select a nested child route', () => {
      const parentId = service.addRoute(null, { name: 'Parent' });
      const childId = service.addRoute(parentId, { name: 'Child' });

      service.selectRoute(childId);

      expect(service.activeRoute()?.id).toBe(childId);
      expect(service.activeRoute()?.name).toBe('Child');
    });

    it('should not fall back to the first route when the selected one is gone', () => {
      const id = service.addRoute(null, { name: 'A' });
      service.selectRoute(id);

      service.deleteRoute(id);

      expect(service.activeRoute()).toBeNull();
      expect(service.routes()).toEqual([]);
    });
  });

  describe('addRoute', () => {
    it('should apply sensible defaults for a top-level route', () => {
      const id = service.addRoute(null);

      expect(service.routes()[0]).toEqual({
        id,
        name: 'New Route',
        path: '',
        pageId: null,
        children: [],
        lazyLoad: false,
        guards: [],
        redirectTo: null,
        icon: '',
      });
    });

    it('should nest a route under its parent, not add it top-level', () => {
      const parentId = service.addRoute(null, { name: 'Parent' });

      const childId = service.addRoute(parentId, { name: 'Child' });

      expect(service.routes()).toHaveLength(1);
      expect(service.routes()[0].children).toEqual([
        expect.objectContaining({ id: childId, name: 'Child' }),
      ]);
    });

    it('should nest several levels deep', () => {
      const a = service.addRoute(null, { name: 'A' });
      const b = service.addRoute(a, { name: 'B' });
      const c = service.addRoute(b, { name: 'C' });

      service.selectRoute(c);

      expect(service.activeRoute()?.name).toBe('C');
    });
  });

  describe('updateRoute', () => {
    it('should merge the given fields on a top-level route', () => {
      const id = service.addRoute(null, { name: 'A' });

      service.updateRoute(id, { name: 'B', path: 'b' });

      expect(service.routes()[0]).toEqual(
        expect.objectContaining({ name: 'B', path: 'b' }),
      );
    });

    it('should merge the given fields on a nested route', () => {
      const parentId = service.addRoute(null, { name: 'Parent' });
      const childId = service.addRoute(parentId, { name: 'Child' });

      service.updateRoute(childId, { name: 'Renamed' });

      expect(service.routes()[0].children[0]).toEqual(
        expect.objectContaining({ name: 'Renamed' }),
      );
    });
  });

  describe('deleteRoute', () => {
    it('should remove a top-level route, even if it is the only one', () => {
      const id = service.addRoute(null);

      service.deleteRoute(id);

      expect(service.routes()).toEqual([]);
    });

    it('should remove a nested route and leave its parent and siblings intact', () => {
      const parentId = service.addRoute(null, { name: 'Parent' });
      const childId = service.addRoute(parentId, { name: 'Child' });
      const siblingId = service.addRoute(parentId, { name: 'Sibling' });

      service.deleteRoute(childId);

      expect(service.routes()[0].id).toBe(parentId);
      expect(service.routes()[0].children.map(c => c.id)).toEqual([siblingId]);
    });

    it('should remove all descendants when a parent route is deleted', () => {
      const parentId = service.addRoute(null, { name: 'Parent' });
      const childId = service.addRoute(parentId, { name: 'Child' });
      service.selectRoute(childId);

      service.deleteRoute(parentId);

      expect(service.routes()).toEqual([]);
      expect(service.activeRoute()).toBeNull();
    });
  });

  describe('reordering', () => {
    it('should move a top-level route up, and no-op when already first', () => {
      const first = service.addRoute(null, { name: 'A' });
      const second = service.addRoute(null, { name: 'B' });

      service.moveRouteUp(second);
      expect(service.routes().map(r => r.id)).toEqual([second, first]);

      service.moveRouteUp(second);
      expect(service.routes().map(r => r.id)).toEqual([second, first]);
    });

    it('should move a top-level route down, and no-op when already last', () => {
      const first = service.addRoute(null, { name: 'A' });
      const second = service.addRoute(null, { name: 'B' });

      service.moveRouteDown(first);
      expect(service.routes().map(r => r.id)).toEqual([second, first]);

      service.moveRouteDown(first);
      expect(service.routes().map(r => r.id)).toEqual([second, first]);
    });

    it('should reorder nested siblings without touching the parent array', () => {
      const parentId = service.addRoute(null, { name: 'Parent' });
      const first = service.addRoute(parentId, { name: 'A' });
      const second = service.addRoute(parentId, { name: 'B' });

      service.moveRouteDown(first);

      expect(service.routes()).toHaveLength(1);
      expect(service.routes()[0].children.map(c => c.id)).toEqual([
        second,
        first,
      ]);
    });
  });

  describe('guard mutators', () => {
    it('should add a guard with sensible defaults', () => {
      const id = service.addRoute(null);

      service.addGuard(id);

      expect(service.routes()[0].guards).toEqual([
        { id: expect.any(String), type: 'auth', redirectTo: null },
      ]);
    });

    it('should patch only the targeted guard', () => {
      const id = service.addRoute(null);
      service.addGuard(id);
      service.addGuard(id);
      const [first, second] = service.routes()[0].guards;

      service.updateGuard(id, second.id, {
        type: 'can-deactivate',
        redirectTo: '/login',
      });

      expect(service.routes()[0].guards[0]).toEqual(
        expect.objectContaining({ id: first.id, type: 'auth' }),
      );
      expect(service.routes()[0].guards[1]).toEqual(
        expect.objectContaining({
          id: second.id,
          type: 'can-deactivate',
          redirectTo: '/login',
        }),
      );
    });

    it('should remove only the targeted guard', () => {
      const id = service.addRoute(null);
      service.addGuard(id);
      service.addGuard(id);
      const [first, second] = service.routes()[0].guards;

      service.removeGuard(id, first.id);

      expect(service.routes()[0].guards).toEqual([second]);
    });

    it('should add a guard on a nested route', () => {
      const parentId = service.addRoute(null, { name: 'Parent' });
      const childId = service.addRoute(parentId, { name: 'Child' });

      service.addGuard(childId);

      expect(service.routes()[0].children[0].guards).toHaveLength(1);
    });
  });
});
