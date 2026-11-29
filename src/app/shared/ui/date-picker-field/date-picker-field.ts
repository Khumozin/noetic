import { Component, computed, input } from '@angular/core';
import { HlmDatePickerImports } from '@neotic/helm/date-picker';
import { HlmLabelImports } from '@neotic/helm/label';
import { FormField } from '../../models/field';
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

      <hlm-date-picker [id]="field().id" class="w-full">
        <hlm-date-picker-trigger class="w-full" [buttonId]="field().id">
          {{ field().placeholder }}
        </hlm-date-picker-trigger>
      </hlm-date-picker>
    </div>
  `,
})
export class DatePickerField {
  field = input.required<FormField>();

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
