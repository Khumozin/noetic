import { Component, input } from '@angular/core';
import { FormField } from '../../models/field';
import { AppBadge } from '../app-badge/app-badge';

/** A small coloured label with an optional icon. */
@Component({
  imports: [AppBadge],
  selector: 'app-badge-field',
  styles: ``,
  template: `
    <app-badge
      [variant]="field().badgeVariant ?? 'default'"
      [icon]="field().icon ?? ''">
      {{ field().content || field().label }}
    </app-badge>
  `,
})
export class BadgeField {
  field = input.required<FormField>();
}
