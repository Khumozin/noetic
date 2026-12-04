import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgIcon } from '@ng-icons/core';
import { vi } from 'vitest';
import {
  THEME_STORAGE_KEY,
  ThemeService,
} from '../../../shared/services/theme-service';
import { ThemeToggle } from './theme-toggle';

describe('ThemeToggle', () => {
  let fixture: ComponentFixture<ThemeToggle>;
  let service: ThemeService;
  let el: HTMLElement;

  beforeEach(async () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    });
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
    await TestBed.configureTestingModule({
      imports: [ThemeToggle],
    }).compileComponents();

    service = TestBed.inject(ThemeService);
    fixture = TestBed.createComponent(ThemeToggle);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    document.documentElement.classList.remove('dark');
    document
      .querySelectorAll('.cdk-overlay-container *')
      .forEach(n => n.remove());
    vi.unstubAllGlobals();
  });

  const trigger = () =>
    el.querySelector<HTMLButtonElement>('[data-cy=theme-toggle]')!;
  const items = () =>
    Array.from(
      document.querySelectorAll<HTMLButtonElement>('[data-cy^="theme-"]'),
    ).filter(i => i.getAttribute('role') === 'menuitemradio');
  const item = (value: string) =>
    document.querySelector<HTMLButtonElement>(`[data-cy="theme-${value}"]`)!;
  const iconName = () =>
    fixture.debugElement
      .query(d => d.componentInstance instanceof NgIcon)
      .componentInstance.name();

  async function open() {
    trigger().click();
    await fixture.whenStable();
  }

  describe('the button', () => {
    it('should be an icon button with an accessible name for the current choice', () => {
      expect(trigger().textContent?.trim()).toBe('');
      expect(trigger().getAttribute('aria-label')).toBe('Theme: System');
    });

    it('should hide its decorative icon from assistive tech', () => {
      expect(
        trigger().querySelector('ng-icon')!.getAttribute('aria-hidden'),
      ).toBe('true');
    });

    it.each([
      ['light', 'Theme: Light', 'lucideSun'],
      ['dark', 'Theme: Dark', 'lucideMoon'],
      ['system', 'Theme: System', 'lucideMonitor'],
    ] as const)(
      'should show %s as "%s" with the %s icon',
      async (preference, label, icon) => {
        service.setPreference(preference);
        await fixture.whenStable();

        expect(trigger().getAttribute('aria-label')).toBe(label);
        expect(iconName()).toBe(icon);
      },
    );
  });

  describe('the menu', () => {
    it('should list Light, Dark and System', async () => {
      await open();

      expect(items().map(i => i.textContent?.trim())).toEqual([
        'Light',
        'Dark',
        'System',
      ]);
    });

    it('should mark the current choice as checked and the rest unchecked', async () => {
      service.setPreference('dark');
      await fixture.whenStable();
      await open();

      expect(items().map(i => i.getAttribute('aria-checked'))).toEqual([
        'false',
        'true',
        'false',
      ]);
    });

    it('should show a tick only beside the current choice', async () => {
      await open();

      expect(item('system').querySelector('[name=lucideCheck]')).not.toBeNull();
      expect(item('light').querySelector('[name=lucideCheck]')).toBeNull();
    });

    it.each(['light', 'dark', 'system'] as const)(
      'should switch to %s when chosen',
      async value => {
        await open();

        item(value).click();
        await fixture.whenStable();

        expect(service.preference()).toBe(value);
      },
    );

    it('should save the choice', async () => {
      await open();

      item('dark').click();
      TestBed.tick();

      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    });

    it('should apply dark straight away', async () => {
      await open();

      item('dark').click();
      TestBed.tick();

      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });
  });
});
