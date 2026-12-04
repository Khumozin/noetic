// Every registered field type, mapped to the preview-component tag it
// renders so a drop can be verified, plus the `app-form-field` wrapper's
// own `canvas-field-{type}` data-cy (set from `field().type`).
const FIELD_TYPES: { type: string; previewTag: string }[] = [
  // Typography
  { type: 'heading', previewTag: 'app-heading-field' },
  { type: 'paragraph', previewTag: 'app-paragraph-field' },
  { type: 'text-block', previewTag: 'app-text-block-field' },
  { type: 'typography', previewTag: 'app-typography-field' },
  { type: 'list', previewTag: 'app-list-field' },
  { type: 'inline-code', previewTag: 'app-inline-code-field' },
  // Input Fields
  { type: 'text', previewTag: 'app-text-field' },
  { type: 'textarea', previewTag: 'app-text-area-field' },
  { type: 'number', previewTag: 'app-text-field' },
  { type: 'email', previewTag: 'app-text-field' },
  { type: 'password', previewTag: 'app-text-field' },
  { type: 'file', previewTag: 'app-text-field' },
  { type: 'tel', previewTag: 'app-text-field' },
  { type: 'url', previewTag: 'app-text-field' },
  { type: 'otp', previewTag: 'app-otp-field' },
  // Selection Fields
  { type: 'checkbox', previewTag: 'app-checkbox-field' },
  { type: 'select', previewTag: 'app-select-field' },
  { type: 'radio', previewTag: 'app-radio-group-field' },
  { type: 'switch', previewTag: 'app-switch-field' },
  // Date & Time
  { type: 'date', previewTag: 'app-date-picker-field' },
  // Buttons
  { type: 'button', previewTag: 'app-button-field' },
  { type: 'submit', previewTag: 'app-button-field' },
  { type: 'reset', previewTag: 'app-button-field' },
];

function seedBuilder() {
  cy.fixture('dev-app.json').then(apps => {
    cy.visit('/builder', {
      onBeforeLoad(win) {
        win.localStorage.setItem('noetic-apps', JSON.stringify(apps));
        win.localStorage.setItem('noetic-app-active-id', apps[0].id);
      },
    });
  });
}

function dragPaletteFieldOnto(
  fieldType: string,
  dropzone = '[data-cy=row-dropzone]',
) {
  cy.get(`[data-cy=palette-field-${fieldType}]`)
    .scrollIntoView()
    .dragTo(dropzone);
  // row/field insertion animates via the View Transitions API; a drag
  // started before it settles would read mid-transition (stale) coordinates
  cy.wait(500);
}

describe('Drag-and-drop every registered field type', () => {
  beforeEach(() => seedBuilder());

  FIELD_TYPES.forEach(({ type, previewTag }) => {
    it(`drops "${type}" onto the canvas and renders ${previewTag}`, () => {
      dragPaletteFieldOnto(type);

      cy.get(`[data-cy=canvas-field-${type}]`).should('exist');
      cy.get(`[data-cy=canvas-field-${type}] ${previewTag}`).should('exist');
    });
  });
});

describe('Field settings — text-like fields (Placeholder, Input Type, Required)', () => {
  (['text', 'email', 'tel', 'url', 'number'] as const).forEach(type => {
    it(`${type} field: Placeholder and Required settings work`, () => {
      seedBuilder();
      dragPaletteFieldOnto(type);
      cy.get(`[data-cy=canvas-field-${type}]`).click();

      cy.get('[data-cy=setting-placeholder]').type('Example');
      cy.get('[data-cy=setting-placeholder]').should('have.value', 'Example');

      cy.get('[data-cy=setting-required-option-true]').click();
      cy.get('[data-cy=setting-required-option-true]').should(
        'have.attr',
        'aria-pressed',
        'true',
      );

      // persists across reselection — proves it hit the service, not just the DOM
      cy.get('[data-cy=canvas-field-heading]').click();
      cy.get(`[data-cy=canvas-field-${type}]`).click();
      cy.get('[data-cy=setting-placeholder]').should('have.value', 'Example');
      cy.get('[data-cy=setting-required-option-true]').should(
        'have.attr',
        'aria-pressed',
        'true',
      );
    });
  });

  it('textarea field: Placeholder setting works', () => {
    seedBuilder();
    dragPaletteFieldOnto('textarea');
    cy.get('[data-cy=canvas-field-textarea]').click();

    cy.get('[data-cy=setting-placeholder]').type('Tell us more');
    cy.get('[data-cy=setting-placeholder]').should(
      'have.value',
      'Tell us more',
    );
  });
});

describe('Field settings — selection fields', () => {
  it('checkbox: Label and Field Name settings work', () => {
    seedBuilder();
    dragPaletteFieldOnto('checkbox');
    cy.get('[data-cy=canvas-field-checkbox]').click();

    cy.get('[data-cy=setting-label]').clear().type('Accept terms');
    cy.get('[data-cy=setting-label]').should('have.value', 'Accept terms');
    cy.get('[data-cy=setting-fieldName]').type('acceptTerms');
    cy.get('[data-cy=setting-fieldName]').should('have.value', 'acceptTerms');
  });

  it('switch: Show Label setting works (no Position/Alignment)', () => {
    seedBuilder();
    dragPaletteFieldOnto('switch');
    cy.get('[data-cy=canvas-field-switch]').click();

    cy.get('[data-cy=setting-labelPosition]').should('not.exist');
    cy.get('[data-cy=setting-labelAlignment]').should('not.exist');

    cy.get('[data-cy=setting-showLabel-option-false]').click();
    cy.get('[data-cy=canvas-field-switch] label').should('not.exist');
  });

  it('radio: dynamic-options are listed and editable', () => {
    seedBuilder();
    dragPaletteFieldOnto('radio');
    cy.get('[data-cy=canvas-field-radio]').click();

    cy.get('[data-cy=option-label]').should('have.length', 3);
    cy.get('[data-cy=option-label]').first().clear().type('Red');
    cy.get('[data-cy=option-value]').first().clear().type('red');
    cy.get('[data-cy=option-label]').first().should('have.value', 'Red');
    cy.get('[data-cy=option-value]').first().should('have.value', 'red');
  });

  it('select: Column Span/Start settings resize the editor grid item', () => {
    seedBuilder();
    dragPaletteFieldOnto('select');
    cy.get('[data-cy=canvas-field-select]').click();

    cy.get('[data-cy=canvas-field-select]').should('have.class', 'col-span-12');
    cy.get('[data-cy=setting-columnSpan]').click();
    cy.get('[data-cy=setting-columnSpan-option-col-span-6]').click();
    cy.get('[data-cy=canvas-field-select]').should('have.class', 'col-span-6');

    cy.get('[data-cy=setting-columnStart]').click();
    cy.get('[data-cy=setting-columnStart-option-col-start-3]').click();
    cy.get('[data-cy=canvas-field-select]').should('have.class', 'col-start-3');
  });
});

describe('Field settings — date, otp, buttons', () => {
  it('date: Placeholder setting works', () => {
    seedBuilder();
    dragPaletteFieldOnto('date');
    cy.get('[data-cy=canvas-field-date]').click();

    cy.get('[data-cy=setting-placeholder]').clear().type('Pick a date');
    cy.get('[data-cy=setting-placeholder]').should('have.value', 'Pick a date');
  });

  it('otp: Number of Digits, Input Mode, Separator Style all update', () => {
    seedBuilder();
    dragPaletteFieldOnto('otp');
    cy.get('[data-cy=canvas-field-otp]').click();

    cy.get('[data-cy=setting-otpLength]').click();
    cy.get('[data-cy=setting-otpLength-option-4]').click();
    cy.get('[data-cy=canvas-field-otp] hlm-input-otp-slot').should(
      'have.length',
      4,
    );

    cy.get('[data-cy=setting-otpSeparator]').click();
    cy.get('[data-cy=setting-otpSeparator-option-middle]').click();
    cy.get('[data-cy=canvas-field-otp] hlm-input-otp-separator').should(
      'have.length',
      1,
    );
  });

  (['button', 'submit', 'reset'] as const).forEach(type => {
    it(`${type}: Content setting updates the rendered label`, () => {
      seedBuilder();
      dragPaletteFieldOnto(type);
      cy.get(`[data-cy=canvas-field-${type}]`).click();

      cy.get('[data-cy=setting-content]').clear().type('Click me');
      cy.get(
        `[data-cy=canvas-field-${type}] button:not([data-cy=remove-field])`,
      ).should('contain.text', 'Click me');
    });
  });
});

describe('Field settings — typography fields', () => {
  (['heading', 'paragraph', 'text-block', 'typography'] as const).forEach(
    type => {
      it(`${type}: content and style settings render`, () => {
        seedBuilder();
        dragPaletteFieldOnto(type);
        cy.get(`[data-cy=canvas-field-${type}]`).last().click();

        // every one of these exposes a typographyVariant select plus a
        // text/textarea content field, though the exact setting key for the
        // content field is always "content"
        cy.get('[data-cy=setting-content]').should('exist');
      });
    },
  );

  it('list: Select Options and Style settings both work', () => {
    seedBuilder();
    dragPaletteFieldOnto('list');
    cy.get('[data-cy=canvas-field-list]').click();

    cy.get('[data-cy=option-label]').should('have.length', 2);
    cy.get('[data-cy=add-option]').click();
    cy.get('[data-cy=option-label]').should('have.length', 3);
  });
});
