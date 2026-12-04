import { Component, computed, input } from '@angular/core';
import { HlmFieldImports } from '@neotic/helm/field';
import { HlmSelectImports } from '@neotic/helm/select';
import { FormField } from '../../models/field';
import { fieldOptions } from '../../utils/field-options';
import { fieldValue } from '../../utils/field-value';
import {
  getLabelAlignmentClass,
  getValueForViewport,
} from '../../utils/responsive-helpers';

@Component({
  imports: [HlmFieldImports, HlmSelectImports],
  selector: 'app-select-field',
  styles: ``,
  template: `
    <div
      hlmField
      [class.flex]="labelPosition() || labelAlignment()"
      [class.flex-col]="labelPosition() === 'top'"
      [class.flex-row]="labelPosition() === 'right'"
      [class.flex-row-reverse]="labelPosition() === 'left'"
      [class.items-center]="labelPosition() !== 'top'">
      @if (shouldShowLabel()) {
        <label hlmFieldLabel [for]="field().id" [class]="labelClass()">
          {{ field().label }}
        </label>
      }
      <hlm-select
        class="inline-block w-full"
        [value]="state.value()"
        (valueChange)="state.set('' + ($event ?? ''))">
        <hlm-select-trigger buttonId="{{ field().id }}" class="w-full">
          <hlm-select-value [placeholder]="field().placeholder || ''" />
        </hlm-select-trigger>
        <hlm-select-content *hlmSelectPortal>
          <hlm-select-group>
            @for (option of choices.options(); track option.value) {
              <hlm-select-item [value]="option.value">
                {{ option.label }}
              </hlm-select-item>
            }
          </hlm-select-group>
        </hlm-select-content>
      </hlm-select>
      @if (choices.status() === 'loading') {
        <p hlmFieldDescription role="status">Loading options…</p>
      } @else if (choices.status() === 'error') {
        <p hlmFieldDescription role="alert" class="text-destructive">
          Could not load options: {{ choices.error() }}
        </p>
      }
    </div>
  `,
})
export class SelectField {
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
