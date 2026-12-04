import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ROUTE_ICONS } from '../../../../shared/models/route-icons';
import { PagesService } from '../../../../shared/services/pages-service';
import { RoutesService } from '../../../../shared/services/routes-service';
import RouteDetail from './route-detail';

describe('RouteDetail', () => {
  let component: RouteDetail;
  let fixture: ComponentFixture<RouteDetail>;
  let service: RoutesService;
  let pages: PagesService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    // the select's overlay panel needs these, which jsdom doesn't implement
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );

    await TestBed.configureTestingModule({
      imports: [RouteDetail],
    }).compileComponents();

    service = TestBed.inject(RoutesService);
    pages = TestBed.inject(PagesService);
    fixture = TestBed.createComponent(RouteDetail);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const input = (id: string) => el.querySelector<HTMLInputElement>(`#${id}`)!;
  const formButton = (label: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('form button')).find(
      b => b.textContent?.trim() === label,
    )!;
  const dataCy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy=${name}]`)!;

  async function type(id: string, value: string) {
    const control = input(id);
    control.value = value;
    control.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function click(target: HTMLElement) {
    target.click();
    await fixture.whenStable();
  }

  async function choose(trigger: HTMLElement, label: string) {
    await click(trigger);
    const item = Array.from(
      document.querySelectorAll<HTMLElement>('hlm-select-item'),
    ).find(i => i.textContent?.trim() === label)!;
    await click(item);
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show an empty state when no route is selected', () => {
    expect(el.textContent).toContain('Select a route to edit its settings.');
    expect(el.querySelector('form')).toBeNull();
  });

  describe('with a selected route', () => {
    let id: string;

    beforeEach(async () => {
      id = service.addRoute(null, { name: 'Users', path: 'users' });
      service.selectRoute(id);
      await fixture.whenStable();
    });

    it('should show the form with the route values', () => {
      expect(input('route-name').value).toBe('Users');
      expect(input('route-path').value).toBe('users');
    });

    it('should save a valid edit', async () => {
      const success = vi.spyOn(toast, 'success');

      await type('route-name', 'Renamed');
      await click(formButton('Save'));

      expect(service.routes()[0].name).toBe('Renamed');
      expect(success).toHaveBeenCalledOnce();
    });

    it('should reject an empty name', async () => {
      await type('route-name', '');
      await click(formButton('Save'));

      expect(el.textContent).toContain('Enter a route name.');
      expect(service.routes()[0].name).toBe('Users');
    });

    it('should toggle lazy-load immediately via the Signal Forms checkbox', async () => {
      await click(el.querySelector<HTMLElement>('#route-lazy-load')!);
      await click(formButton('Save'));

      expect(service.routes()[0].lazyLoad).toBe(true);
    });

    it('should link the route to a page immediately, no Save needed', async () => {
      const pageId = pages.addPage({ name: 'Users page' });
      await fixture.whenStable();

      await choose(input('route-page'), 'Users page');

      expect(service.routes()[0].pageId).toBe(pageId);
    });

    it('should pick an icon for the running app’s sidebar immediately', async () => {
      await choose(input('route-icon'), 'Wallet');

      expect(service.routes()[0].icon).toBe('lucideWallet');
    });

    it('should show the chosen icon’s name', async () => {
      service.updateRoute(id, { icon: 'lucideBell' });
      await fixture.whenStable();

      expect(input('route-icon').textContent).toContain('Notifications');
    });

    it('should clear the icon with None', async () => {
      service.updateRoute(id, { icon: 'lucideBell' });
      await fixture.whenStable();

      await choose(input('route-icon'), 'None');

      expect(service.routes()[0].icon).toBe('');
    });

    it('should offer every icon the runtime can draw', async () => {
      input('route-icon').click();
      await fixture.whenStable();

      const labels = Array.from(
        document.querySelectorAll('hlm-select-item'),
      ).map(i => i.textContent?.trim());
      expect(labels).toEqual(['None', ...ROUTE_ICONS.map(i => i.label)]);
    });

    it('should set a redirect immediately, no Save needed', async () => {
      await type('route-redirect', '/login');

      expect(service.routes()[0].redirectTo).toBe('/login');
    });

    it('should add, edit, and remove guards immediately, no Save needed', async () => {
      await click(dataCy('add-guard'));
      expect(service.routes()[0].guards).toHaveLength(1);
      expect(service.routes()[0].guards[0]).toEqual(
        expect.objectContaining({ type: 'auth', redirectTo: null }),
      );

      const redirectInput = el.querySelector<HTMLInputElement>(
        'input[placeholder="Redirect to"]',
      )!;
      redirectInput.value = '/login';
      redirectInput.dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(service.routes()[0].guards[0].redirectTo).toBe('/login');

      await click(dataCy('remove-guard'));
      expect(service.routes()[0].guards).toEqual([]);
    });

    it('should switch to a different route when selection changes', async () => {
      const other = service.addRoute(null, { name: 'Other' });
      await type('route-name', 'Unsaved edit');

      service.selectRoute(other);
      await fixture.whenStable();

      expect(input('route-name').value).toBe('Other');
      expect(service.routes()[0].name).toBe('Users');
    });
  });
});
