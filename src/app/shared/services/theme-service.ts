import { DOCUMENT } from '@angular/common';
import {
  computed,
  DestroyRef,
  effect,
  inject,
  Service,
  signal,
} from '@angular/core';
import { persistedSignal } from '../utils/persisted-signal';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

/**
 * Also read by the inline script in `index.html`, which applies the class
 * before Angular boots so a dark theme never flashes light.
 */
export const THEME_STORAGE_KEY = 'noetic-theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

/**
 * The app's colour theme: the user's choice (light, dark, or follow the
 * system), persisted, and applied as the `dark` class on `<html>`, which the
 * design tokens in `styles.css` key off. "System" tracks the OS setting live.
 */
@Service()
export class ThemeService {
  private readonly _document = inject(DOCUMENT);

  private readonly _preference = persistedSignal<ThemePreference>(
    THEME_STORAGE_KEY,
    {
      fallback: () => 'system',
      isValid: isThemePreference,
      // stored as the bare word, so the `index.html` script can read it
      serialize: value => value,
      deserialize: raw => raw,
    },
  );

  private readonly _systemDark = signal(false);

  /** What the user picked. */
  readonly preference = this._preference.asReadonly();

  /** What is actually showing: "system" resolved against the OS setting. */
  readonly resolved = computed<ResolvedTheme>(() => {
    const preference = this._preference();
    if (preference === 'system') return this._systemDark() ? 'dark' : 'light';
    return preference;
  });

  constructor() {
    this._trackSystemTheme();

    effect(() => {
      this._document.documentElement.classList.toggle(
        'dark',
        this.resolved() === 'dark',
      );
    });
  }

  setPreference(preference: ThemePreference): void {
    this._preference.set(preference);
  }

  /** Flips what is showing; an explicit choice replaces "system". */
  toggle(): void {
    this.setPreference(this.resolved() === 'dark' ? 'light' : 'dark');
  }

  private _trackSystemTheme(): void {
    // not every environment has matchMedia (e.g. jsdom)
    const query = this._document.defaultView?.matchMedia?.(DARK_QUERY);
    if (!query) return;

    this._systemDark.set(query.matches);
    const onChange = (event: MediaQueryListEvent) =>
      this._systemDark.set(event.matches);
    query.addEventListener('change', onChange);
    inject(DestroyRef).onDestroy(() =>
      query.removeEventListener('change', onChange),
    );
  }
}
