import { Component, input } from '@angular/core';
import { FormField } from '../../models/field';

/** Pairs of a name and a value, e.g. the details of one account. */
@Component({
  selector: 'app-description-list-field',
  styles: ``,
  template: `
    <div class="flex flex-col gap-2">
      @if (field().label) {
        <h3 class="text-sm font-semibold">{{ field().label }}</h3>
      }
      <dl class="grid grid-cols-2 gap-x-4 gap-y-3">
        @for (item of field().options ?? []; track $index) {
          <div class="flex flex-col gap-0.5">
            <dt class="text-muted-foreground text-xs font-medium">
              {{ item.label }}
            </dt>
            <dd class="text-sm break-words" data-cy="description-value">
              {{ item.value }}
            </dd>
          </div>
        }
      </dl>
    </div>
  `,
})
export class DescriptionListField {
  field = input.required<FormField>();
}
