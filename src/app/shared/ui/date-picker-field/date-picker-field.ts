import { Component, computed, input } from '@angular/core';
import { HlmDatePickerImports } from '@neotic/helm/date-picker';
import { HlmLabelImports } from '@neotic/helm/label';
import { FormField } from '../../models/field';
import { fieldValue } from '../../utils/field-value';
import {
  getLabelAlignmentClass,
  getValueForViewport,
} from '../../utils/responsive-helpers';

@Component({
  imports: [HlmDatePickerImports, HlmLabelImports],
  selector: 'app-date-picker-field',
  styles: ``,
  template: `
    <div
      [class.flex]="labelPosition() || labelAlignment()"
      [class.flex-col]="labelPosition() === 'top'"
      [class.flex-row]="labelPosition() === 'right'"
      [class.flex-row-reverse]="labelPosition() === 'left'"
      [class.items-center]="labelPosition() !== 'top'">
      @if (shouldShowLabel()) {
        <label
          hlmLabel
          [class.mb-2]="labelPosition() === 'top'"
          [class.me-2]="labelPosition() === 'right'"
          [class]="labelClass()"
          [for]="field().id">
          {{ field().label }}
        </label>
      }

      <hlm-date-picker
        [id]="field().id"
        class="w-full"
        (dateChange)="onDate($any($event))">
        <hlm-date-picker-trigger class="w-full" [buttonId]="field().id">
          {{ field().placeholder }}
        </hlm-date-picker-trigger>
      </hlm-date-picker>
    </div>
  `,
})
export class DatePickerField {
  field = input.required<FormField>();

  protected readonly state = fieldValue(this.field);

  /** Stores the pick as `yyyy-mm-dd` (local date), or empty when cleared. */
  protected onDate(date: Date | null): void {
    if (!date) {
      this.state.set('');
      return;
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    this.state.set(
      `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    );
  }

  shouldShowLabel = computed(() =>
    getValueForViewport(this.field().showLabel, 'lg', true),
  );

  protected readonly labelPosition = computed(() =>
    getValueForViewport(this.field().labelPosition, 'lg', 'top'),
  );

  protected readonly labelAlignment = computed(() =>
    getValueForViewport(this.field().labelAlignment, 'lg', 'alignLeft'),
  );

  protected readonly labelClass = computed(() =>
    getLabelAlignmentClass(this.labelPosition(), this.labelAlignment()),
  );
}
