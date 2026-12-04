import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AnimatedNumber } from './animated-number';

describe('AnimatedNumber', () => {
  let fixture: ComponentFixture<AnimatedNumber>;
  let el: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(AnimatedNumber);
    el = fixture.nativeElement;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const set = (inputs: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(inputs))
      fixture.componentRef.setInput(k, v);
    TestBed.tick();
  };
  const shown = () =>
    el.querySelector('[data-cy=number-shown]')!.textContent?.trim();
  const final = () =>
    el.querySelector('[data-cy=number-final]')!.textContent?.trim();
  const money = {
    format: 'currency' as const,
    currency: 'USD',
    locale: 'en-US',
  };

  it('should show the first value at once, written the way the format says', () => {
    set({ value: 1250.5, format: money });

    expect(shown()).toBe('$1,250.50');
  });

  it('should write a plain number with grouping when there is no format', () => {
    set({ value: 1234567, format: { locale: 'en-US' } });

    expect(shown()).toBe('1,234,567');
  });

  it('should show nothing for no value', () => {
    set({ value: null });

    expect(shown()).toBe('');
    expect(final()).toBe('');
  });

  it('should give screen readers the final value, and hide the moving one', () => {
    set({ value: 10, format: money });

    expect(el.querySelector('[data-cy=number-final]')!.className).toContain(
      'sr-only',
    );
    expect(
      el.querySelector('[data-cy=number-shown]')!.getAttribute('aria-hidden'),
    ).toBe('true');
  });

  describe('when the value changes', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      set({ value: 100, format: money, durationMs: 1000 });
    });

    it('should count towards it, not jump', async () => {
      set({ value: 200 });
      await vi.advanceTimersByTimeAsync(500);
      TestBed.tick();

      const midway = Number(shown()!.replace(/[^0-9.]/g, ''));
      expect(midway).toBeGreaterThan(100);
      expect(midway).toBeLessThan(200);
    });

    it('should end on the new value', async () => {
      set({ value: 200 });

      await vi.advanceTimersByTimeAsync(1500);
      TestBed.tick();

      expect(shown()).toBe('$200.00');
    });

    it('should tell assistive technology the new value at once', () => {
      set({ value: 200 });

      expect(final()).toBe('$200.00');
    });

    it('should be able to count down', async () => {
      set({ value: 40 });
      await vi.advanceTimersByTimeAsync(1500);
      TestBed.tick();

      expect(shown()).toBe('$40.00');
    });

    it('should start from where it was when interrupted', async () => {
      set({ value: 200 });
      await vi.advanceTimersByTimeAsync(300);
      set({ value: 300 });
      await vi.advanceTimersByTimeAsync(1500);
      TestBed.tick();

      expect(shown()).toBe('$300.00');
    });

    it('should jump when animation is switched off', () => {
      set({ animate: false, value: 200 });

      expect(shown()).toBe('$200.00');
    });

    it('should jump when the duration is zero', () => {
      set({ durationMs: 0, value: 200 });

      expect(shown()).toBe('$200.00');
    });
  });

  it('should not move for people who prefer less motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    set({ value: 100, format: money });

    set({ value: 200 });

    expect(shown()).toBe('$200.00');
  });

  it('should stop its animation when it goes away', async () => {
    vi.useFakeTimers();
    set({ value: 100, format: money, durationMs: 1000 });
    set({ value: 200 });

    fixture.destroy();

    expect(() => vi.advanceTimersByTime(2000)).not.toThrow();
  });
});
