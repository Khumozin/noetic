import { Component, computed, input } from '@angular/core';
import { HlmLabelImports } from '@neotic/helm/label';
import { HlmRadioGroupImports } from '@neotic/helm/radio-group';
import { FormField } from '../../models/field';
import { fieldOptions } from '../../utils/field-options';
import { fieldValue } from '../../utils/field-value';
import {
  getLabelAlignmentClass,
  getValueForViewport,
} from '../../utils/responsive-helpers';

@Component({
  imports: [HlmLabelImports, HlmRadioGroupImports],
  selector: 'app-radio-group-field',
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

      <hlm-radio-group
        [value]="state.value()"
        (valueChange)="state.set('' + ($event ?? ''))">
        @for (option of choices.options(); track option.value) {
          <div class="flex items-center gap-3">
            <hlm-radio
              [inputId]="field().id + '-' + option.value"
              [value]="option.value">
              <hlm-radio-indicator indicator />
            </hlm-radio>
            <label hlmLabel [for]="field().id + '-' + option.value">
              {{ option.label }}
            </label>
          </div>
        }
      </hlm-radio-group>
    </div>
  `,
})
export class RadioGroupField {
  field = input.required<FormField>();

  protected readonly state = fieldValue(this.field);
  protected readonly choices = fieldOptions(this.field);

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
