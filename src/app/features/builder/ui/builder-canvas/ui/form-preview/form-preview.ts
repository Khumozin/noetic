import { Component, computed, inject, input } from '@angular/core';
import { FormField } from '../../../../../../shared/models/field';
import { FormRow } from '../../../../../../shared/models/form';
import { PagesService } from '../../../../../../shared/services/pages-service';
import { getValueForViewport } from '../../../../../../shared/utils/responsive-helpers';
import { FieldPreview } from '../field-preview/field-preview';

const VIEWPORT_WIDTHS = {
  sm: 'max-w-[370px] w-full',
  md: 'max-w-[818px] w-full',
  lg: 'w-full',
} as const;

@Component({
  imports: [FieldPreview],
  selector: 'app-form-preview',
  styles: ``,
  template: `
    <div
      [class]="
        embedded()
          ? 'my-2 flex w-full flex-col gap-4'
          : 'flex w-full justify-center py-6'
      ">
      <div
        [class]="embedded() ? '' : deviceWidth()"
        [class.border-border]="!embedded()"
        [class.bg-background]="!embedded()"
        [class.border]="!embedded()"
        [class.p-6]="!embedded()"
        [class.shadow-md]="!embedded()"
        class="flex flex-col gap-4 rounded-lg transition-[width] duration-300 ease-in-out">
        @for (row of rows(); track row.id) {
          <div class="flex flex-wrap gap-4">
            @for (field of row.fields; track field.id) {
              @if (isFieldVisible(field)) {
                <app-field-preview class="flex-1" [field]="field" />
              }
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class FormPreview {
  private readonly _pagesService = inject(PagesService);

  rows = input.required<FormRow[]>();
  /** When rendered inside another surface (e.g. a dialog), drop the card chrome. */
  embedded = input(false);

  protected readonly deviceWidth = computed(
    () => VIEWPORT_WIDTHS[this._pagesService.viewportSize()],
  );

  protected isFieldVisible(field: FormField): boolean {
    return getValueForViewport(
      field.visible,
      this._pagesService.viewportSize(),
      true,
    );
  }
}
