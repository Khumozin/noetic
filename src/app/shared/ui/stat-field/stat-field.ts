import { Component, computed, input } from '@angular/core';
import { FormField } from '../../models/field';
import { AnimatedNumber } from '../animated-number/animated-number';

/** A labelled figure, such as a balance: counts up to its value. */
@Component({
  imports: [AnimatedNumber],
  selector: 'app-stat-field',
  styles: ``,
  template: `
    <div class="flex flex-col gap-1">
      <span class="text-muted-foreground text-xs font-medium">
        {{ field().label }}
      </span>
      @if (number() !== null) {
        <app-animated-number
          class="text-2xl font-semibold"
          [value]="number()"
          [format]="spec()"
          [animate]="field().animate !== false" />
      } @else {
        <span class="text-2xl font-semibold">{{ field().content }}</span>
      }
    </div>
  `,
})
export class StatField {
  field = input.required<FormField>();

  /** The figure, when the field's text is one (a `${...}` still waiting for data is not). */
  protected readonly number = computed(() => {
    const text = (this.field().content ?? '').trim();
    const n = Number(text);
    return text !== '' && Number.isFinite(n) ? n : null;
  });

  protected readonly spec = computed(() => ({
    format: this.field().numberFormat ?? 'none',
    currency: this.field().currency,
    locale: this.field().locale,
  }));
}
