import { FormField } from '../models/field';

/**
 * The workflow variable a field's value is stored under: its Field Name if it
 * has one, else its label in camelCase ("Owner name" → `ownerName`). Empty
 * when neither gives a usable name, and the field then has no variable.
 */
export function fieldVariableName(
  field: Pick<FormField, 'fieldName' | 'label'>,
): string {
  const explicit = field.fieldName?.trim();
  if (explicit) return explicit;

  const words = (field.label ?? '')
    .split(/[^A-Za-z0-9]+/)
    .filter(word => word !== '');
  if (words.length === 0) return '';
  const name = words
    .map((word, i) =>
      i === 0
        ? word.charAt(0).toLowerCase() + word.slice(1)
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join('');
  // a variable name can't start with a digit
  return /^[0-9]/.test(name) ? `_${name}` : name;
}

/** Field types that hold a value the user can enter or choose. */
export const VALUE_FIELD_TYPES = [
  'text',
  'textarea',
  'number',
  'email',
  'password',
  'tel',
  'url',
  'checkbox',
  'radio',
  'select',
  'switch',
  'toggle',
  'date',
  'otp',
] as const;
