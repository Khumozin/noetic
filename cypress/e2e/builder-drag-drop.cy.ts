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

// Row/field insertion animates via the View Transitions API; starting a new
// drag before it settles reads mid-transition (stale) coordinates.
const VIEW_TRANSITION_SETTLE_MS = 500;

function dragPaletteFieldOnto(
  fieldType: string,
  dropzone = 'app-builder-canvas [data-cy=row-dropzone]',
) {
  cy.get(`[data-cy=palette-field-${fieldType}]`)
    .scrollIntoView()
    .dragTo(dropzone);
  cy.wait(VIEW_TRANSITION_SETTLE_MS);
}

describe('Builder drag-and-drop', () => {
  beforeEach(() => seedBuilder());

  it('drops a palette field onto an existing row', () => {
    cy.get('[data-cy^=canvas-field-]').should('have.length', 1); // only the seeded heading

    dragPaletteFieldOnto('text');

    cy.get('[data-cy=canvas-field-text]').should('exist');
    cy.get('[data-cy^=canvas-field-]').should('have.length', 2);
  });

  it('drops a field directly into a newly added row', () => {
    cy.get('[data-cy=add-row]').click();
    cy.get('[data-cy=row-dropzone]').should('have.length', 2);
    cy.wait(VIEW_TRANSITION_SETTLE_MS);

    cy.get('[data-cy=palette-field-select]')
      .scrollIntoView()
      .dragTo('[data-cy=row-dropzone]:eq(1)');

    cy.get('[data-cy=canvas-field-select]').should('exist');
  });

  it('drops multiple fields into the same row', () => {
    dragPaletteFieldOnto('text');
    cy.get('[data-cy=canvas-field-text]').should('exist');

    dragPaletteFieldOnto('checkbox');
    cy.get('[data-cy=canvas-field-checkbox]').should('exist');

    cy.get('[data-cy=row-dropzone]')
      .first()
      .children()
      .should('have.length.at.least', 3);
  });

  it('deletes a field from the canvas', () => {
    dragPaletteFieldOnto('text');
    cy.get('[data-cy=canvas-field-text]').should('exist');

    cy.get('[data-cy=canvas-field-text] [data-cy=remove-field]').click();

    cy.get('[data-cy=canvas-field-text]').should('not.exist');
  });

  it('collapses and expands a row', () => {
    cy.get('[data-cy=canvas-field-heading]').should('be.visible');

    cy.get('[data-cy=toggle-row-collapse]').first().click();
    cy.get('[data-cy=canvas-field-heading]').should('not.exist');

    cy.get('[data-cy=toggle-row-collapse]').first().click();
    cy.get('[data-cy=canvas-field-heading]').should('exist');
  });

  it('shows an empty state in the right panel before any field is selected', () => {
    cy.contains('Select a field on the canvas to edit its settings.').should(
      'exist',
    );
  });
});

describe('Field settings panel', () => {
  beforeEach(() => {
    seedBuilder();
    dragPaletteFieldOnto('text');
    cy.get('[data-cy=canvas-field-text]').click();
  });

  it('updates a text setting (Placeholder)', () => {
    cy.get('[data-cy=setting-placeholder]').type('Jane Doe');
    cy.get('[data-cy=setting-placeholder]').should('have.value', 'Jane Doe');

    // persisted across reselection, proving it hit the service not just the DOM
    cy.get('[data-cy=canvas-field-heading]').click();
    cy.get('[data-cy=canvas-field-text]').click();
    cy.get('[data-cy=setting-placeholder]').should('have.value', 'Jane Doe');
  });

  it('updates a select setting (Input Type)', () => {
    cy.get('[data-cy=setting-inputType]').click();
    cy.get('[data-cy=setting-inputType-option-email]').click();
    cy.get('[data-cy=setting-inputType]').should('contain.text', 'Email');
  });

  it('updates a toggle setting (Required)', () => {
    cy.get('[data-cy=setting-required-option-true]').click();
    cy.get('[data-cy=setting-required-option-true]').should(
      'have.attr',
      'aria-pressed',
      'true',
    );
  });

  it('adds a validation rule', () => {
    cy.get('[data-cy=toggle-add-validation]').click();
    cy.get('[data-cy=confirm-add-validation]').click();
    cy.contains('No validation rules added.').should('not.exist');
  });
});

describe('Dynamic options settings', () => {
  beforeEach(() => {
    seedBuilder();
    dragPaletteFieldOnto('select');
    cy.get('[data-cy=canvas-field-select]').click();
  });

  it('lists the default options', () => {
    cy.get('[data-cy=option-label]').should('have.length', 3);
    cy.get('[data-cy=option-label]').first().should('have.value', 'Option 1');
    cy.get('[data-cy=option-value]').first().should('have.value', 'option1');
  });

  it('edits an option label and value', () => {
    cy.get('[data-cy=option-label]').first().clear().type('Red');
    cy.get('[data-cy=option-value]').first().clear().type('red');

    cy.get('[data-cy=option-label]').first().should('have.value', 'Red');
    cy.get('[data-cy=option-value]').first().should('have.value', 'red');
  });

  it('adds and removes an option', () => {
    cy.get('[data-cy=add-option]').click();
    cy.get('[data-cy=option-label]').should('have.length', 4);

    cy.get('[data-cy=remove-option]').first().click();
    cy.get('[data-cy=option-label]').should('have.length', 3);
  });
});
