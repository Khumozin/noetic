import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import BuilderPagesView from './builder-pages-view';

describe('BuilderPagesView', () => {
  let component: BuilderPagesView;
  let fixture: ComponentFixture<BuilderPagesView>;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [BuilderPagesView],
    }).compileComponents();

    fixture = TestBed.createComponent(BuilderPagesView);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should lay out the left panel and canvas side by side', () => {
    const aside = el.querySelector('aside');
    const section = el.querySelector('section');

    expect(el.classList).toContain('flex');
    expect(aside?.querySelector('app-builder-left-panel')).toBeTruthy();
    expect(section?.querySelector('app-builder-canvas')).toBeTruthy();
    expect(aside?.nextElementSibling).toBe(section);
  });

  describe('landmarks', () => {
    it('should give the two side panels distinct names', () => {
      const names = Array.from(el.querySelectorAll('aside')).map(a =>
        a.getAttribute('aria-label'),
      );

      expect(names).toEqual(['Elements and pages', 'Field settings']);
    });
  });
});
