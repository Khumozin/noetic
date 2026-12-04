import { FieldTypeDefinition } from '../models/field';
import { BadgeField } from '../ui/badge-field/badge-field';
import { ButtonField } from '../ui/button-field/button-field';
import { CardField } from '../ui/card-field/card-field';
import { CheckboxField } from '../ui/checkbox-field/checkbox-field';
import { DatePickerField } from '../ui/date-picker-field/date-picker-field';
import { DescriptionListField } from '../ui/description-list-field/description-list-field';
import { EmptyStateField } from '../ui/empty-state-field/empty-state-field';
import { HeadingField } from '../ui/heading-field/heading-field';
import { IconField } from '../ui/icon-field/icon-field';
import { InlineCodeField } from '../ui/inline-code-field/inline-code-field';
import { ListField } from '../ui/list-field/list-field';
import { OtpField } from '../ui/otp-field/otp-field';
import { ParagraphField } from '../ui/paragraph-field/paragraph-field';
import { RadioGroupField } from '../ui/radio-group-field/radio-group-field';
import { SelectField } from '../ui/select-field/select-field';
import { SeparatorField } from '../ui/separator-field/separator-field';
import { StatField } from '../ui/stat-field/stat-field';
import { SwitchField } from '../ui/switch-field/switch-field';
import { TableField } from '../ui/table-field/table-field';
import { TextAreaField } from '../ui/text-area-field/text-area-field';
import { TextBlockField } from '../ui/text-block-field/text-block-field';
import { TextField } from '../ui/text-field/text-field';
import { TypographyField } from '../ui/typography-field/typography-field';
import {
  API_OPTIONS_SETTINGS,
  APPEARANCE_SETTINGS,
  BADGE_SETTINGS,
  BUTTON_SETTINGS,
  CARD_SETTINGS,
  DATA_OPTIONS_SETTINGS,
  DESCRIPTION_LIST_SETTINGS,
  EMPTY_STATE_SETTINGS,
  FORM_CONTROL_NAME_SETTINGS,
  HTML_ATTRIBUTES_SETTINGS,
  ICON_FIELD_SETTINGS,
  INPUT_SETTINGS,
  LABEL_SETTINGS,
  LABEL_SETTINGS_FOR_COMPACT_CONTROL,
  OTP_SETTINGS,
  STAT_SETTINGS,
  TABLE_BLOCK_SETTINGS,
  TEXTAREA_SETTINGS,
  VALIDATION_SETTINGS,
} from './settings';

export const TEXT_BLOCK_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'text-block',
  label: 'Text block',
  description: 'Text with typography styles',
  icon: 'lucideTextAlignJustify',
  defaultConfig: {
    label: 'Text Block',
    content: 'Your text here',
    typographyVariant: 'p',
    required: false,
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [
    {
      label: 'Content',
      key: 'input',
      settings: [
        {
          type: 'select',
          key: 'typographyVariant',
          label: 'Variant',
          options: [
            { value: 'h1', label: 'h1' },
            { value: 'h2', label: 'h2' },
            { value: 'h3', label: 'h3' },
            { value: 'h4', label: 'h4' },
            { value: 'p', label: 'Paragraph' },
            { value: 'lead', label: 'Lead' },
            { value: 'large', label: 'Large' },
            { value: 'small', label: 'Small' },
            { value: 'muted', label: 'Muted' },
            { value: 'blockquote', label: 'Blockquote' },
            { value: 'code', label: 'Code' },
          ],
        },
        {
          type: 'textarea',
          key: 'content',
          label: 'Text Content',
        },
      ],
    },
    ...APPEARANCE_SETTINGS,
  ],
  component: TextBlockField,
};

export const HEADING_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'heading',
  label: 'Heading',
  description: 'A section heading (h1-h4)',
  icon: 'lucideHeading',
  defaultConfig: {
    label: 'Heading',
    content: 'Section title',
    typographyVariant: 'h2',
    required: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [
    {
      label: 'Content',
      key: 'input',
      settings: [
        {
          type: 'select',
          key: 'typographyVariant',
          label: 'Level',
          options: [
            { value: 'h1', label: 'h1' },
            { value: 'h2', label: 'h2' },
            { value: 'h3', label: 'h3' },
            { value: 'h4', label: 'h4' },
          ],
        },
        { type: 'text', key: 'content', label: 'Text' },
      ],
    },
    ...APPEARANCE_SETTINGS,
  ],
  component: HeadingField,
};

export const PARAGRAPH_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'paragraph',
  label: 'Paragraph',
  description: 'A block of body text',
  icon: 'lucidePilcrow',
  defaultConfig: {
    label: 'Paragraph',
    content: 'Your text here',
    required: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [
    {
      label: 'Content',
      key: 'input',
      settings: [
        {
          type: 'select',
          key: 'typographyVariant',
          label: 'Style',
          options: [
            { value: 'p', label: 'Paragraph' },
            { value: 'lead', label: 'Lead' },
            { value: 'muted', label: 'Muted' },
          ],
        },
        { type: 'textarea', key: 'content', label: 'Text' },
      ],
    },
    ...APPEARANCE_SETTINGS,
  ],
  component: ParagraphField,
};

export const LIST_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'list',
  label: 'List',
  description: 'A bullet or numbered list',
  icon: 'lucideList',
  defaultConfig: {
    label: 'List',
    required: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    options: [
      { value: 'item1', label: 'First item' },
      { value: 'item2', label: 'Second item' },
    ],
  },
  settingsConfig: [
    ...DATA_OPTIONS_SETTINGS,
    {
      label: 'Content',
      key: 'input',
      settings: [
        {
          type: 'select',
          key: 'inputType',
          label: 'Style',
          options: [
            { value: 'bullet', label: 'Bullet' },
            { value: 'ordered', label: 'Numbered' },
          ],
        },
      ],
    },
    ...APPEARANCE_SETTINGS,
  ],
  component: ListField,
};

export const INLINE_CODE_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'inline-code',
  label: 'Inline Code',
  description: 'A single inline code snippet',
  icon: 'lucideCode',
  defaultConfig: {
    label: 'Inline Code',
    content: 'npm install',
    required: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [
    {
      label: 'Content',
      key: 'input',
      settings: [{ type: 'text', key: 'content', label: 'Code' }],
    },
    ...APPEARANCE_SETTINGS,
  ],
  component: InlineCodeField,
};

export const TYPOGRAPHY_FIELD_DEFINITION: FieldTypeDefinition = {
  ...TEXT_BLOCK_FIELD_DEFINITION,
  type: 'typography',
  component: TypographyField,
};

export const TEXT_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'text',
  label: 'Text Field',
  description: 'Single line text input',
  icon: 'lucideTextCursorInput',
  defaultConfig: {
    label: 'Text Field',
    required: false,
    requiredMessage: '',
    validations: [],
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    inputType: 'text',
  },
  settingsConfig: [
    ...INPUT_SETTINGS,
    ...LABEL_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: TextField,
};

export const TEXTAREA_FIELD_DEFINITION = {
  type: 'textarea',
  label: 'Text Area Field',
  description: 'Multi-line text input',
  icon: 'lucideText',
  defaultConfig: {
    label: 'Text Area Field',
    required: false,
    requiredMessage: '',
    validations: [],
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [
    ...TEXTAREA_SETTINGS,
    ...LABEL_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: TextAreaField,
};

export const NUMBER_FIELD_DEFINITION = {
  type: 'number',
  label: 'Number Field',
  description: 'Input field for numerics',
  icon: 'lucideHash',
  defaultConfig: {
    label: 'Number Field',
    required: false,
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    inputType: 'number',
  },
  settingsConfig: [
    ...INPUT_SETTINGS,
    ...LABEL_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: TextField,
};

export const EMAIL_FIELD_DEFINITION = {
  type: 'email',
  label: 'Email Field',
  description: 'Input field for email address',
  icon: 'lucideMail',
  defaultConfig: {
    label: 'Email Field',
    required: false,
    requiredMessage: '',
    validations: [],
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    inputType: 'email',
  },
  settingsConfig: [
    ...INPUT_SETTINGS,
    ...LABEL_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: TextField,
};

export const PASSWORD_FIELD_DEFINITION = {
  type: 'password',
  label: 'Password Field',
  description: 'Input field for passwords',
  icon: 'lucideLock',
  defaultConfig: {
    label: 'Password Field',
    required: false,
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    inputType: 'password',
  },
  settingsConfig: [
    ...INPUT_SETTINGS,
    ...LABEL_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: TextField,
};

export const FILEUPLOAD_FIELD_DEFINITION = {
  type: 'file',
  label: 'File Upload',
  description: 'Input field for file uploads',
  icon: 'lucideUpload',
  defaultConfig: {
    label: 'File Upload',
    required: false,
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    inputType: 'file',
  },
  settingsConfig: [
    ...INPUT_SETTINGS,
    ...LABEL_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: TextField,
};

export const TELEPHONE_FIELD_DEFINITION = {
  type: 'tel',
  label: 'Telephone',
  description: 'Input field for telephone numbers',
  icon: 'lucidePhone',
  defaultConfig: {
    label: 'Telephone',
    required: false,
    requiredMessage: '',
    validations: [],
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    inputType: 'tel',
  },
  settingsConfig: [
    ...INPUT_SETTINGS,
    ...LABEL_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: TextField,
};

export const URL_FIELD_DEFINITION = {
  type: 'url',
  label: 'URL',
  description: 'Input field for URLs',
  icon: 'lucideLink',
  defaultConfig: {
    label: 'URL',
    required: false,
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    inputType: 'url',
  },
  settingsConfig: [
    ...INPUT_SETTINGS,
    ...LABEL_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: TextField,
};

export const CHECKBOX_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'checkbox',
  label: 'Checkbox',
  description: 'Checkbox input',
  icon: 'lucideSquareCheck',
  defaultConfig: {
    label: 'Checkbox Field',
    required: false,
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [
    {
      label: 'Input',
      key: 'input',
      settings: [
        { type: 'text', key: 'label', label: 'Label' },
        FORM_CONTROL_NAME_SETTINGS,
      ],
    },
    ...VALIDATION_SETTINGS,
  ],
  component: CheckboxField,
};

export const SELECT_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'select',
  label: 'Select',
  description: 'Dropdown select',
  icon: 'lucideList',
  defaultConfig: {
    label: 'Select Field',
    required: false,
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    options: [
      { value: 'option1', label: 'Option 1' },
      { value: 'option2', label: 'Option 2' },
      { value: 'option3', label: 'Option 3' },
    ],
  },
  settingsConfig: [
    ...DATA_OPTIONS_SETTINGS,
    ...API_OPTIONS_SETTINGS,
    ...INPUT_SETTINGS,
    ...LABEL_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: SelectField,
};

export const RADIO_GROUP_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'radio',
  label: 'Radio Group',
  description: 'Radio Group',
  icon: 'lucideCircleDot',
  defaultConfig: {
    label: 'Group of radio buttons',
    required: false,
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    options: [
      { value: 'option1', label: 'Option 1' },
      { value: 'option2', label: 'Option 2' },
      { value: 'option3', label: 'Option 3' },
    ],
  },
  settingsConfig: [
    ...DATA_OPTIONS_SETTINGS,
    ...API_OPTIONS_SETTINGS,
    ...INPUT_SETTINGS,
    ...LABEL_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: RadioGroupField,
};

export const SWITCH_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'switch',
  label: 'Switch',
  description: 'Toggle switch',
  icon: 'lucideToggleLeft',
  defaultConfig: {
    label: 'Switch',
    required: false,
    showLabel: true,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [
    {
      label: 'Input',
      key: 'input',
      settings: [FORM_CONTROL_NAME_SETTINGS],
    },
    ...LABEL_SETTINGS_FOR_COMPACT_CONTROL,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: SwitchField,
};

export const DATE_PICKER_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'date',
  label: 'Date Picker',
  description: 'Date picker input',
  icon: 'lucideCalendar',
  defaultConfig: {
    label: 'Date Picker',
    placeholder: 'Select date',
    required: false,
    showLabel: true,
    labelPosition: 'top',
    labelAlignment: 'alignLeft',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [
    ...INPUT_SETTINGS,
    ...LABEL_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: DatePickerField,
};

export const BUTTON_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'button',
  label: 'Button',
  description: 'Button',
  icon: 'lucideSquareMousePointer',
  defaultConfig: {
    label: 'Button',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    content: 'Button',
    variant: 'outline',
    type: 'button',
  },
  settingsConfig: [
    ...BUTTON_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...HTML_ATTRIBUTES_SETTINGS,
  ],
  component: ButtonField,
};

export const SUBMIT_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'submit',
  label: 'Submit',
  description: 'Submit',
  icon: 'lucideSquareMousePointer',
  defaultConfig: {
    label: 'Submit',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    content: 'Submit',
    variant: 'default',
    type: 'submit',
  },
  settingsConfig: [
    ...BUTTON_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...HTML_ATTRIBUTES_SETTINGS,
  ],
  component: ButtonField,
};

export const RESET_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'reset',
  label: 'Reset',
  description: 'Reset',
  icon: 'lucideSquareMousePointer',
  defaultConfig: {
    label: 'Reset',
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    content: 'Reset',
    variant: 'outline',
    type: 'reset',
  },
  settingsConfig: [
    ...BUTTON_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...HTML_ATTRIBUTES_SETTINGS,
  ],
  component: ButtonField,
};

export const OTP_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'otp',
  label: 'OTP Input',
  description: 'One-time password',
  icon: 'lucideKeySquare',
  defaultConfig: {
    required: false,
    showLabel: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    otpLength: 6,
    otpInputMode: 'numeric',
    otpSeparator: 'middle',
    hint: '',
  },
  settingsConfig: [
    {
      label: 'Input',
      key: 'input',
      settings: [FORM_CONTROL_NAME_SETTINGS],
    },
    ...OTP_SETTINGS,
    ...APPEARANCE_SETTINGS,
    ...VALIDATION_SETTINGS,
  ],
  component: OtpField,
};

export const TABLE_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'table',
  label: 'Table',
  description: 'A table among the other blocks',
  icon: 'lucideTable2',
  defaultConfig: {
    label: 'Table',
    required: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [...TABLE_BLOCK_SETTINGS, ...APPEARANCE_SETTINGS],
  component: TableField,
};

export const BADGE_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'badge',
  label: 'Badge',
  description: 'A small coloured label',
  icon: 'lucideTag',
  defaultConfig: {
    label: 'Badge',
    content: 'Badge',
    badgeVariant: 'default',
    required: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [...BADGE_SETTINGS, ...APPEARANCE_SETTINGS],
  component: BadgeField,
};

export const SEPARATOR_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'separator',
  label: 'Separator',
  description: 'A thin line between blocks',
  icon: 'lucideMinus',
  defaultConfig: {
    label: 'Separator',
    required: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [...APPEARANCE_SETTINGS],
  component: SeparatorField,
};

export const CARD_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'card',
  label: 'Card',
  description: 'A box with a title and text',
  icon: 'lucideSquare',
  defaultConfig: {
    label: 'Card title',
    hint: '',
    content: 'Some text',
    required: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [...CARD_SETTINGS, ...APPEARANCE_SETTINGS],
  component: CardField,
};

export const DESCRIPTION_LIST_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'description-list',
  label: 'Details',
  description: 'Names and values, like the details of a record',
  icon: 'lucideListTree',
  defaultConfig: {
    label: 'Details',
    required: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
    options: [
      { label: 'Name', value: 'Value' },
      { label: 'Created', value: '2026-01-01' },
    ],
  },
  settingsConfig: [...DESCRIPTION_LIST_SETTINGS, ...APPEARANCE_SETTINGS],
  component: DescriptionListField,
};

export const EMPTY_STATE_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'empty-state',
  label: 'Empty state',
  description: 'An icon, a title, some text and a button',
  icon: 'lucideInbox',
  defaultConfig: {
    label: 'Nothing here yet',
    content: 'New items will appear here.',
    icon: 'lucideInbox',
    actionLabel: '',
    required: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [...EMPTY_STATE_SETTINGS, ...APPEARANCE_SETTINGS],
  component: EmptyStateField,
};

export const ICON_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'icon',
  label: 'Icon',
  description: 'A single icon',
  icon: 'lucideStar',
  defaultConfig: {
    label: 'Icon',
    icon: 'lucideStar',
    required: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [...ICON_FIELD_SETTINGS, ...APPEARANCE_SETTINGS],
  component: IconField,
};

export const STAT_FIELD_DEFINITION: FieldTypeDefinition = {
  type: 'stat',
  label: 'Figure',
  description: 'A labelled number that counts up',
  icon: 'lucideHash',
  defaultConfig: {
    label: 'Balance',
    content: '1250.5',
    numberFormat: 'currency',
    currency: 'USD',
    animate: true,
    required: false,
    columnSpan: 'col-span-12',
    columnStart: 'col-start-auto',
    visible: true,
  },
  settingsConfig: [...STAT_SETTINGS, ...APPEARANCE_SETTINGS],
  component: StatField,
};
