import { Component, input } from '@angular/core';
import { FormField } from '../../models/field';
import { AppIcon } from '../app-icon/app-icon';

/** A bordered box with a title, a line under it and some text. */
@Component({
  imports: [AppIcon],
  selector: 'app-card-field',
  styles: ``,
  template: `
    <section
      class="bg-card text-card-foreground flex flex-col gap-1 rounded-lg border p-4 shadow-xs">
      <h3 class="flex items-center gap-2 text-base font-semibold">
        <app-icon [name]="field().icon ?? ''" />
        {{ field().label }}
      </h3>
      @if (field().hint) {
        <p class="text-muted-foreground text-sm">{{ field().hint }}</p>
      }
      @if (field().content) {
        <p class="mt-1 text-sm whitespace-pre-line">{{ field().content }}</p>
      }
    </section>
  `,
})
export class CardField {
  field = input.required<FormField>();
}
