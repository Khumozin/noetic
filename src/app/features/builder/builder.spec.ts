import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import Builder from './builder';

describe('Builder', () => {
  let component: Builder;
  let fixture: ComponentFixture<Builder>;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [Builder],
    }).compileComponents();

    fixture = TestBed.createComponent(Builder);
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
});
