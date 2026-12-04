import { FormField } from '../models/field';
import { fieldVariableName, VALUE_FIELD_TYPES } from './field-variable';

const VALUE_TYPES: readonly string[] = VALUE_FIELD_TYPES;

/** A field that holds something the user enters, and has a name to hold it under. */
export function isValueField(field: FormField): boolean {
  return VALUE_TYPES.includes(field.type) && fieldVariableName(field) !== '';
}

/**
 * Checks entered values against each field's rules (required, min/max
 * length, enabled pattern rules). Returns the first problem per field, by
 * variable name; an empty object means the form is valid. Pure.
 */
export function validateFields(
  fields: FormField[],
  values: Record<string, string>,
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const field of fields) {
    if (!isValueField(field)) continue;
    const name = fieldVariableName(field);
    const value = values[name] ?? '';
    const isToggle = field.type === 'checkbox' || field.type === 'switch';
    const empty = isToggle ? value !== 'true' : value.trim() === '';

    if (empty) {
      if (field.required) {
        errors[name] =
          field.requiredMessage?.trim() ||
          (isToggle
            ? `${field.label || name} must be checked.`
            : `${field.label || name} is required.`);
      }
      continue; // other rules only judge what was entered
    }

    if (field.minLength && value.length < field.minLength) {
      errors[name] =
        field.minLengthMessage?.trim() ||
        `Use at least ${field.minLength} characters.`;
      continue;
    }
    if (field.maxLength && value.length > field.maxLength) {
      errors[name] =
        field.maxLengthMessage?.trim() ||
        `Use at most ${field.maxLength} characters.`;
      continue;
    }

    for (const rule of field.validations ?? []) {
      if (!rule.enabled || !rule.pattern) continue;
      if (!matches(rule.pattern, value)) {
        errors[name] = rule.message || 'This value is not valid.';
        break;
      }
    }
  }
  return errors;
}

/** A broken pattern counts as a match: that is the builder's problem, not the user's. */
function matches(pattern: string, value: string): boolean {
  try {
    return new RegExp(pattern).test(value);
  } catch {
    return true;
  }
}
