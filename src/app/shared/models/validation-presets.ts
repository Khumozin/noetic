import { ValidationPreset, ValidationPresetType } from './field';

/**
 * Built-in validation presets with their regex patterns and default
 * messages. South African (ZA) presets are listed first.
 */
export const VALIDATION_PRESETS: ValidationPreset[] = [
  // South African (ZA) presets
  {
    type: 'saIdNumber',
    label: 'SA ID Number',
    description: '13-digit South African ID number',
    pattern:
      '^[0-9]{2}(0[1-9]|1[0-2])(0[1-9]|[12][0-9]|3[01])[0-9]{4}[01][0-9]{2}$',
    defaultMessage: 'Please enter a valid SA ID number',
  },
  {
    type: 'saPhone',
    label: 'SA Phone Number',
    description: 'South African phone number (+27 or 0 prefix)',
    pattern: '^(\\+27|0)[1-9][0-9]{8}$',
    defaultMessage: 'Please enter a valid SA phone number',
  },
  {
    type: 'saMobile',
    label: 'SA Mobile Number',
    description: 'South African mobile (06x, 07x, 08x)',
    pattern: '^(\\+27|0)[6-8][0-9]{8}$',
    defaultMessage: 'Please enter a valid SA mobile number',
  },
  {
    type: 'saPostalCode',
    label: 'SA Postal Code',
    description: '4-digit South African postal code',
    pattern: '^[0-9]{4}$',
    defaultMessage: 'Please enter a valid SA postal code',
  },
  {
    type: 'saCompanyReg',
    label: 'SA Company Registration',
    description: 'SA company registration (YYYY/NNNNNN/NN)',
    pattern: '^[0-9]{4}\\/[0-9]{6}\\/[0-9]{2}$',
    defaultMessage: 'Please enter a valid SA company registration number',
  },
  {
    type: 'saVatNumber',
    label: 'SA VAT Number',
    description: '10-digit SA VAT number starting with 4',
    pattern: '^4[0-9]{9}$',
    defaultMessage: 'Please enter a valid SA VAT number',
  },

  // International presets
  {
    type: 'email',
    label: 'Email',
    description: 'Valid email address format',
    pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$',
    defaultMessage: 'Please enter a valid email address',
  },
  {
    type: 'phone',
    label: 'Phone (International)',
    description: 'International phone format',
    pattern: '^[+]?[(]?[0-9]{1,4}[)]?[-\\s./0-9]*$',
    defaultMessage: 'Please enter a valid phone number',
  },
  {
    type: 'url',
    label: 'URL',
    description: 'Valid URL starting with http:// or https://',
    pattern:
      '^https?:\\/\\/(www\\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\\.[a-zA-Z0-9()]{1,6}\\b([-a-zA-Z0-9()@:%_+.~#?&/=]*)$',
    defaultMessage: 'Please enter a valid URL',
  },
  {
    type: 'creditCard',
    label: 'Credit Card',
    description: 'Major credit card formats (Visa, MC, Amex)',
    pattern:
      '^(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13}|6(?:011|5[0-9]{2})[0-9]{12})$',
    defaultMessage: 'Please enter a valid credit card number',
  },
  {
    type: 'alphanumeric',
    label: 'Alphanumeric',
    description: 'Only letters and numbers',
    pattern: '^[a-zA-Z0-9]+$',
    defaultMessage: 'Only letters and numbers are allowed',
  },
  {
    type: 'alphabetic',
    label: 'Letters Only',
    description: 'Only letters (a-z, A-Z)',
    pattern: '^[a-zA-Z]+$',
    defaultMessage: 'Only letters are allowed',
  },
  {
    type: 'numeric',
    label: 'Numbers Only',
    description: 'Only digits (0-9)',
    pattern: '^[0-9]+$',
    defaultMessage: 'Only numbers are allowed',
  },
  {
    type: 'noWhitespace',
    label: 'No Whitespace',
    description: 'No spaces or tabs allowed',
    pattern: '^\\S+$',
    defaultMessage: 'Whitespace is not allowed',
  },
  {
    type: 'strongPassword',
    label: 'Strong Password',
    description: 'Min 8 chars, uppercase, lowercase, number, special char',
    pattern:
      '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]{8,}$',
    defaultMessage:
      'Password must be at least 8 characters with uppercase, lowercase, number, and special character',
  },
  {
    type: 'hexColor',
    label: 'Hex Color',
    description: '3 or 6 digit hex color code',
    pattern: '^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$',
    defaultMessage: 'Please enter a valid hex color (e.g., #FF0000)',
  },
  {
    type: 'slug',
    label: 'URL Slug',
    description: 'Lowercase letters, numbers, and hyphens',
    pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
    defaultMessage:
      'Please enter a valid slug (lowercase letters, numbers, and hyphens)',
  },
];

export function getValidationPreset(
  type: ValidationPresetType,
): ValidationPreset | undefined {
  return VALIDATION_PRESETS.find(preset => preset.type === type);
}
