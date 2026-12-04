import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { THEME_STORAGE_KEY, ThemeService } from './theme-service';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: key => data.get(key) ?? null,
    key: index => [...data.keys()][index] ?? null,
    removeItem: key => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  };
}

/** A controllable stand-in for the OS dark-mode setting. */
function stubSystemTheme(initialDark: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const query = {
    matches: initialDark,
    addEventListener: vi.fn(
      (_: string, cb: (event: MediaQueryListEvent) => void) =>
        listeners.add(cb),
    ),
    removeEventListener: vi.fn(
      (_: string, cb: (event: MediaQueryListEvent) => void) =>
        listeners.delete(cb),
    ),
  };
  const matchMedia = vi.fn(() => query);
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: matchMedia,
  });
  return {
    query,
    matchMedia,
    listeners,
    change(dark: boolean) {
      query.matches = dark;
      listeners.forEach(l => l({ matches: dark } as MediaQueryListEvent));
    },
  };
}

describe('ThemeService', () => {
  const root = document.documentElement;

  function create(stored?: string, osDark = false) {
    vi.stubGlobal(
      'localStorage',
      createMemoryStorage(
        stored === undefined ? {} : { [THEME_STORAGE_KEY]: stored },
      ),
    );
    const system = stubSystemTheme(osDark);
    const service = TestBed.inject(ThemeService);
    TestBed.tick();
    return { service, system };
  }

  afterEach(() => {
    root.classList.remove('dark');
    delete (window as { matchMedia?: unknown }).matchMedia;
    vi.unstubAllGlobals();
  });

  describe('the saved preference', () => {
    it('should default to following the system', () => {
      expect(create().service.preference()).toBe('system');
    });

    it.each(['light', 'dark', 'system'] as const)(
      'should restore a saved "%s"',
      saved => {
        expect(create(saved).service.preference()).toBe(saved);
      },
    );

    it.each(['purple', '', '"dark"', 'null'])(
      'should ignore an invalid saved value (%j)',
      saved => {
        expect(create(saved).service.preference()).toBe('system');
      },
    );

    it('should save a choice as the bare word', () => {
      const { service } = create();

      service.setPreference('dark');
      TestBed.tick();

      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    });

    it('should survive being created again (a reload)', () => {
      const first = create();
      first.service.setPreference('dark');
      TestBed.tick();
      const saved = localStorage.getItem(THEME_STORAGE_KEY)!;
      TestBed.resetTestingModule();

      expect(create(saved).service.preference()).toBe('dark');
    });

    it('should cope with storage being unavailable', () => {
      vi.stubGlobal('localStorage', {
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('blocked');
        },
      });
      stubSystemTheme(false);

      const service = TestBed.inject(ThemeService);

      expect(service.preference()).toBe('system');
      expect(() => {
        service.setPreference('dark');
        TestBed.tick();
      }).not.toThrow();
      expect(service.resolved()).toBe('dark');
    });
  });

  describe('resolving the theme', () => {
    it('should show light for an explicit light, whatever the OS says', () => {
      expect(create('light', true).service.resolved()).toBe('light');
    });

    it('should show dark for an explicit dark, whatever the OS says', () => {
      expect(create('dark', false).service.resolved()).toBe('dark');
    });

    it('should follow the OS when set to system', () => {
      expect(create('system', true).service.resolved()).toBe('dark');
      TestBed.resetTestingModule();
      expect(create('system', false).service.resolved()).toBe('light');
    });

    it('should fall back to light when the environment has no matchMedia', () => {
      vi.stubGlobal('localStorage', createMemoryStorage());
      delete (window as { matchMedia?: unknown }).matchMedia;

      expect(TestBed.inject(ThemeService).resolved()).toBe('light');
    });
  });

  describe('the dark class on <html>', () => {
    it('should be absent for light', () => {
      create('light');

      expect(root.classList.contains('dark')).toBe(false);
    });

    it('should be present for dark', () => {
      create('dark');

      expect(root.classList.contains('dark')).toBe(true);
    });

    it('should be present for system when the OS is dark', () => {
      create('system', true);

      expect(root.classList.contains('dark')).toBe(true);
    });

    it('should follow a change of preference', () => {
      const { service } = create('light');

      service.setPreference('dark');
      TestBed.tick();
      expect(root.classList.contains('dark')).toBe(true);

      service.setPreference('light');
      TestBed.tick();
      expect(root.classList.contains('dark')).toBe(false);
    });

    it('should leave other classes on <html> alone', () => {
      root.classList.add('keep-me');
      create('dark');

      expect(root.classList.contains('keep-me')).toBe(true);
      root.classList.remove('keep-me');
    });
  });

  describe('following the OS live', () => {
    it('should switch when the OS setting changes while on system', () => {
      const { service, system } = create('system', false);
      expect(service.resolved()).toBe('light');

      system.change(true);
      TestBed.tick();

      expect(service.resolved()).toBe('dark');
      expect(root.classList.contains('dark')).toBe(true);

      system.change(false);
      TestBed.tick();

      expect(service.resolved()).toBe('light');
      expect(root.classList.contains('dark')).toBe(false);
    });

    it('should ignore OS changes once the user picked a theme', () => {
      const { service, system } = create('light', false);

      system.change(true);
      TestBed.tick();

      expect(service.resolved()).toBe('light');
      expect(root.classList.contains('dark')).toBe(false);
    });

    it('should start following again when set back to system', () => {
      const { service, system } = create('light', true);
      expect(service.resolved()).toBe('light');

      service.setPreference('system');

      expect(service.resolved()).toBe('dark');
      system.change(false);
      expect(service.resolved()).toBe('light');
    });

    it('should ask the right question', () => {
      const { system } = create();

      expect(system.matchMedia).toHaveBeenCalledWith(
        '(prefers-color-scheme: dark)',
      );
    });

    it('should stop listening when the service is destroyed', () => {
      const { system } = create();
      expect(system.listeners.size).toBe(1);

      TestBed.resetTestingModule();

      expect(system.query.removeEventListener).toHaveBeenCalledOnce();
      expect(system.listeners.size).toBe(0);
    });
  });

  describe('toggle', () => {
    it('should flip light to dark and back', () => {
      const { service } = create('light');

      service.toggle();
      expect(service.resolved()).toBe('dark');
      expect(service.preference()).toBe('dark');

      service.toggle();
      expect(service.resolved()).toBe('light');
    });

    it('should flip what is showing when on system, not what was chosen', () => {
      const { service } = create('system', true);
      expect(service.resolved()).toBe('dark');

      service.toggle();

      expect(service.preference()).toBe('light');
      expect(service.resolved()).toBe('light');
    });
  });
});
