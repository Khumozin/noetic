import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { FormField } from '../../../../../../shared/models/field';
import { FieldTypesService } from '../../../../../../shared/services/field-types-service';
import { FormStateService } from '../../../../../../shared/services/form-state-service';
import { PageContextService } from '../../../../../../shared/services/page-context-service';
import { interpolateWith } from '../../../../../../shared/utils/api-call';
import { fieldVariableName } from '../../../../../../shared/utils/field-variable';
import { injectPageVariables } from '../../../../../../shared/utils/page-variables';

/**
 * Renders one field. With a `pageId` (the running preview, a dialog) its text
 * has `${...}` filled in from the page's data, the forms and the environment,
 * and a failed form check shows under it; without one (the editor) the text
 * is shown as written.
 */
@Component({
  imports: [NgComponentOutlet],
  selector: 'app-field-preview',
  styles: ``,
  template: `
    <ng-container
      [ngComponentOutlet]="previewComponent()"
      [ngComponentOutletInputs]="{ field: resolved() }" />
    @if (error(); as message) {
      <p
        role="alert"
        class="text-destructive mt-1 text-xs"
        [attr.data-cy]="'field-error-' + variableName()">
        {{ message }}
      </p>
    }
  `,
})
export class FieldPreview {
  private readonly _fieldTypesService = inject(FieldTypesService);
  private readonly _context = inject(PageContextService);
  private readonly _forms = inject(FormStateService);
  private readonly _variables = injectPageVariables();

  field = input.required<FormField>();
  /** Set when the field is live: the page whose data its text can read. */
  pageId = input<string | null | undefined>(undefined);

  protected readonly previewComponent = computed(
    () =>
      this._fieldTypesService.getFieldType(this.field().type)?.component ??
      null,
  );

  protected readonly variableName = computed(() =>
    fieldVariableName(this.field()),
  );

  protected readonly resolved = computed<FormField>(() => {
    const field = this.field();
    const pageId = this.pageId();
    if (pageId === undefined) return field;

    const lookup = this._context.lookup(pageId, this._variables?.());
    const fill = (text: string | undefined) =>
      text?.includes('${') ? interpolateWith(text, lookup) : text;
    return {
      ...field,
      // the variable name comes from the written label, not the filled one
      fieldName: this.variableName() || undefined,
      label: fill(field.label) ?? field.label,
      content: fill(field.content),
      hint: fill(field.hint),
      placeholder: fill(field.placeholder),
      actionLabel: fill(field.actionLabel),
      // description-list pairs: names and values can use ${...} too
      options:
        field.type === 'description-list'
          ? field.options?.map(o => ({
              ...o,
              label: fill(o.label ?? ''),
              value: fill(String(o.value)) ?? '',
            }))
          : field.options,
    };
  });

  protected readonly error = computed(() => {
    const name = this.variableName();
    return this.pageId() === undefined || !name
      ? null
      : (this._forms.errors()[name] ?? null);
  });
}
