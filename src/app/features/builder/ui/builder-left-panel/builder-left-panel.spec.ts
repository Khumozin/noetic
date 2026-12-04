import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FieldTypesService } from '../../../../shared/services/field-types-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { BuilderLeftPanel } from './builder-left-panel';

describe('BuilderLeftPanel', () => {
  let component: BuilderLeftPanel;
  let fixture: ComponentFixture<BuilderLeftPanel>;
  let pages: PagesService;
  let fieldTypes: FieldTypesService;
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
      imports: [BuilderLeftPanel],
    }).compileComponents();

    pages = TestBed.inject(PagesService);
    fieldTypes = TestBed.inject(FieldTypesService);
    fixture = TestBed.createComponent(BuilderLeftPanel);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('page list', () => {
    function openPagesTab(): void {
      Array.from(el.querySelectorAll<HTMLButtonElement>('button'))
        .find(b => b.textContent?.trim() === 'Pages')!
        .click();
    }

    it('should list the active app pages', async () => {
      openPagesTab();
      await fixture.whenStable();

      const items = el.querySelectorAll('[hlmItemContent]');
      expect(items.length).toBe(pages.pages().length);
    });

    it('should mark the active page as current', async () => {
      openPagesTab();
      await fixture.whenStable();

      const active = el.querySelector<HTMLButtonElement>(
        '[hlmItemContent][aria-current="true"]',
      );
      expect(active?.textContent).toContain(pages.activePage()?.name);
    });

    it('should select a page when clicked', async () => {
      const second = pages.addPage({ name: 'About' });
      openPagesTab();
      await fixture.whenStable();

      const button = Array.from(
        el.querySelectorAll<HTMLButtonElement>('[hlmItemContent]'),
      ).find(b => b.textContent?.includes('About'))!;
      button.click();
      await fixture.whenStable();

      expect(pages.activePage()?.id).toBe(second);
    });
  });

  describe('field palette', () => {
    it('should render every registered field group', () => {
      const groups = fieldTypes.getAllFieldGroupTypes();
      const headings = Array.from(el.querySelectorAll('h2')).map(h =>
        h.textContent?.trim(),
      );

      expect(headings).toEqual(groups.map(g => g.label));
    });

    it('should render one draggable item per field type', () => {
      const totalTypes = fieldTypes.getAllFieldTypes().length;

      expect(el.querySelectorAll('[cdkDrag]')).toHaveLength(totalTypes);
    });

    it('should label each item with its field type label', () => {
      const definition = fieldTypes.getFieldType('text')!;
      const button = Array.from(el.querySelectorAll('[cdkDrag]')).find(b =>
        b.textContent?.includes(definition.label),
      );

      expect(button).toBeTruthy();
    });
  });

  describe('accessibility', () => {
    it('should make each scrollable area a named, keyboard-focusable region', () => {
      const regions = Array.from(
        el.querySelectorAll<HTMLElement>('ng-scrollbar'),
      );

      expect(regions.length).toBeGreaterThan(0);
      for (const region of regions) {
        expect(region.getAttribute('role')).toBe('region');
        expect(region.getAttribute('tabindex')).toBe('0');
        expect(region.getAttribute('aria-label')).toBeTruthy();
      }
    });

    it('should use level-two headings for the palette groups', () => {
      expect(el.querySelector('h3')).toBeNull();
      expect(el.querySelectorAll('h2').length).toBeGreaterThan(0);
    });
  });
});
