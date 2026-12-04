import {
  Component,
  computed,
  effect,
  input,
  signal,
  untracked,
} from '@angular/core';
import { FormatSpec, formatValue } from '../../utils/format-value';

const EASE_OUT = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * A number that counts up (or down) to its value, written the way `format`
 * says. Screen readers get the final value at once; people who prefer less
 * motion get no animation.
 */
@Component({
  selector: 'app-animated-number',
  styles: ``,
  template: `
    <span class="sr-only" data-cy="number-final">{{ finalText() }}</span>
    <span aria-hidden="true" data-cy="number-shown">{{ shownText() }}</span>
  `,
  host: { class: 'tabular-nums' },
})
export class AnimatedNumber {
  value = input<number | null>(null);
  format = input<FormatSpec>({});
  animate = input(true);
  durationMs = input(700);

  private readonly _shown = signal<number | null>(null);

  protected readonly finalText = computed(() => this._write(this.value()));
  protected readonly shownText = computed(() => this._write(this._shown()));

  constructor() {
    effect(onCleanup => {
      const target = this.value();
      const duration = this.durationMs();
      const from = untracked(() => this._shown());

      if (
        target === null ||
        from === null ||
        !this.animate() ||
        duration <= 0 ||
        from === target ||
        prefersReducedMotion()
      ) {
        this._shown.set(target);
        return;
      }

      const start = performance.now();
      let frame = 0;
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        this._shown.set(t >= 1 ? target : from + (target - from) * EASE_OUT(t));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      onCleanup(() => cancelAnimationFrame(frame));
    });
  }

  private _write(n: number | null): string {
    if (n === null) return '';
    const spec = this.format();
    return !spec.format || spec.format === 'none'
      ? new Intl.NumberFormat(spec.locale?.trim() || undefined).format(n)
      : formatValue(n, spec);
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
