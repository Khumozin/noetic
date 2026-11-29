import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { FormField } from '../../../../../../shared/models/field';
import { FieldTypesService } from '../../../../../../shared/services/field-types-service';

@Component({
  imports: [NgComponentOutlet],
  selector: 'app-field-preview',
  styles: ``,
  template: `
    <ng-container
      [ngComponentOutlet]="previewComponent()"
      [ngComponentOutletInputs]="{ field: field() }" />
  `,
})
export class FieldPreview {
  private readonly _fieldTypesService = inject(FieldTypesService);

  field = input.required<FormField>();

  protected readonly previewComponent = computed(
    () =>
      this._fieldTypesService.getFieldType(this.field().type)?.component ??
      null,
  );
}
