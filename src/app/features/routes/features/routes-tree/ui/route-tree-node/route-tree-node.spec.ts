import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { RoutesService } from '../../../../../../shared/services/routes-service';
import { RouteTreeNode } from './route-tree-node';

@Component({ template: '' })
class DetailStub {}

describe('RouteTreeNode', () => {
  let fixture: ComponentFixture<RouteTreeNode>;
  let service: RoutesService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [RouteTreeNode],
      providers: [
        provideRouter([
          { path: 'detail/:id', outlet: 'content', component: DetailStub },
        ]),
      ],
    }).compileComponents();

    service = TestBed.inject(RoutesService);
    fixture = TestBed.createComponent(RouteTreeNode);
    el = fixture.nativeElement;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function render(routeId: string) {
    const route = service.routes().find(r => r.id === routeId)!;
    fixture.componentRef.setInput('route', route);
    fixture.detectChanges();
  }

  it('should create', () => {
    const id = service.addRoute(null, { name: 'A' });
    render(id);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should show the route name and path', () => {
    const id = service.addRoute(null, { name: 'Users', path: 'users' });
    render(id);

    expect(el.textContent).toContain('Users');
    expect(el.textContent).toContain('/users');
  });

  it('should add a child route via the add-child button', async () => {
    const id = service.addRoute(null, { name: 'Parent' });
    render(id);

    el.querySelector<HTMLButtonElement>(
      `[data-cy=add-child-route-${id}]`,
    )!.click();
    await fixture.whenStable();

    expect(service.routes()[0].children).toHaveLength(1);
  });

  it('should delete the route via the delete button', async () => {
    const id = service.addRoute(null, { name: 'A' });
    render(id);

    el.querySelector<HTMLButtonElement>('[data-cy=delete-route]')!.click();
    await fixture.whenStable();

    expect(service.routes()).toEqual([]);
  });

  it('should mark the active route with aria-current', async () => {
    const id = service.addRoute(null, { name: 'A' });
    service.selectRoute(id);
    render(id);
    await fixture.whenStable();

    const trigger = el.querySelector(`[data-cy=route-item-${id}]`)!;
    expect(trigger.getAttribute('aria-current')).toBe('true');
  });

  it('should render a nested child inside its own list item', async () => {
    const parentId = service.addRoute(null, { name: 'Parent' });
    const childId = service.addRoute(parentId, { name: 'Child' });
    render(parentId);
    await fixture.whenStable();

    expect(el.querySelector(`[data-cy=route-item-${childId}]`)).not.toBeNull();
  });

  describe('list semantics', () => {
    it('should be the list item itself, so the list above has valid children', () => {
      const id = service.addRoute(null, { name: 'Home' });

      render(id);

      expect(el.getAttribute('role')).toBe('listitem');
      expect(el.querySelector('li')).toBeNull(); // no li inside a custom element
    });

    it('should hold nested children in their own list', () => {
      const parent = service.addRoute(null, { name: 'Parent' });
      service.addRoute(parent, { name: 'Child' });

      render(parent);

      const nested = el.querySelector('ul');
      expect(nested).not.toBeNull();
      expect(
        nested!.querySelector(':scope > app-route-tree-node[role="listitem"]'),
      ).not.toBeNull();
    });
  });
});
