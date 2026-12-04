import { computed, inject, Signal } from '@angular/core';
import { FormField } from '../models/field';
import { FormStateService } from '../services/form-state-service';
import { fieldVariableName } from './field-variable';

/**
 * Ties a field component to the app's form state: the value it shows and a
 * way to store what the user enters, under the field's variable name. Call
 * it where a field is created (it injects).
 */
export function fieldValue(field: Signal<FormField>) {
  const forms = inject(FormStateService);
  const name = computed(() => fieldVariableName(field()));

  return {
    name,
    value: computed(() => forms.values()[name()] ?? ''),
    set: (value: string) => forms.set(name(), value),
  };
}
