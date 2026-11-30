import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { RoutesService } from '../../../../shared/services/routes-service';
import RoutesTree from './routes-tree';

@Component({ template: '' })
class DetailStub {}

describe('RoutesTree', () => {
  let component: RoutesTree;
  let fixture: ComponentFixture<RoutesTree>;
  let service: RoutesService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [RoutesTree],
      providers: [
        provideRouter([
          { path: 'detail/:id', outlet: 'content', component: DetailStub },
        ]),
      ],
    }).compileComponents();

    service = TestBed.inject(RoutesService);
    fixture = TestBed.createComponent(RoutesTree);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const items = () => el.querySelectorAll('[data-cy^=route-item-]');
  const createButton = () =>
    el.querySelector<HTMLButtonElement>(
      'button[aria-label="Create root route"]',
    )!;

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render an empty state with no routes', () => {
    expect(items()).toHaveLength(0);
    expect(el.textContent).toContain('No routes yet.');
    expect(el.querySelector('h2')?.textContent).toContain('0');
  });

  it('should create a root route from the header button', async () => {
    createButton().click();
    await fixture.whenStable();

    expect(service.routes()).toHaveLength(1);
    expect(items()).toHaveLength(1);
  });

  it('should render nested children indented under their parent', async () => {
    const parentId = service.addRoute(null, { name: 'Parent' });
    service.addRoute(parentId, { name: 'Child' });
    await fixture.whenStable();

    expect(items()).toHaveLength(2);
    expect(el.textContent).toContain('Parent');
    expect(el.textContent).toContain('Child');
  });

  it('should navigate to the detail content outlet on select', async () => {
    const router = TestBed.inject(Router);
    const id = service.addRoute(null, { name: 'A' });
    await fixture.whenStable();

    el.querySelector<HTMLButtonElement>(`[data-cy=route-item-${id}]`)!.click();
    await fixture.whenStable();

    expect(router.url).toContain(`(content:detail/${id})`);
  });
});
