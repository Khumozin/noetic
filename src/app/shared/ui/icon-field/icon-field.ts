import { Component, input } from '@angular/core';
import { FormField } from '../../models/field';
import { AppIcon } from '../app-icon/app-icon';

/** A single icon, large enough to stand on its own. */
@Component({
  imports: [AppIcon],
  selector: 'app-icon-field',
  styles: ``,
  template: `
    <app-icon [name]="field().icon ?? ''" class="text-3xl" />
  `,
})
export class IconField {
  field = input.required<FormField>();
}
