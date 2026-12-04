import { Component, input } from '@angular/core';
import { FormField } from '../../models/field';

/** A thin line between blocks. */
@Component({
  selector: 'app-separator-field',
  styles: ``,
  template: `
    <hr class="border-border my-2 w-full" />
  `,
})
export class SeparatorField {
  field = input.required<FormField>();
}
