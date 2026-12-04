function seedApp() {
  cy.fixture('dev-app.json').then(apps => {
    cy.visit('/apis', {
      onBeforeLoad(win) {
        win.localStorage.setItem('noetic-apps', JSON.stringify(apps));
        win.localStorage.setItem('noetic-app-active-id', apps[0].id);
      },
    });
  });
}

function selectByContent(name: string) {
  cy.contains('[hlmItemContent]', name).click();
}

describe('APIs', () => {
  beforeEach(() => seedApp());

  it('shows an empty list and no settings panel when the app has no endpoints', () => {
    cy.get('[data-cy^=api-item-]').should('not.exist');
    cy.contains('APIs').should('be.visible');
    cy.contains('Endpoint Settings').should('not.exist');
  });

  it('creates an endpoint, sets method/url, renames it, and adds headers', () => {
    cy.get('[data-cy=add-api]').click();
    selectByContent('New Endpoint');

    cy.get('#api-name').clear().type('List users');
    cy.get('#api-method').click();
    cy.contains('hlm-select-item', 'POST').click();
    cy.get('#api-url').clear().type('/api/users');
    cy.contains('button', 'Save').click();

    cy.contains('[data-cy^=api-item-]', 'List users').should('exist');
    cy.contains('[data-cy^=api-item-]', 'POST /api/users').should('exist');

    cy.get('[data-cy=add-header]').click();
    cy.get('input[placeholder=Key]').type('Authorization');
    cy.get('input[placeholder=Value]').type('Bearer x');
  });

  it('removes a header', () => {
    cy.get('[data-cy=add-api]').click();
    selectByContent('New Endpoint');

    cy.get('[data-cy=add-header]').click();
    cy.get('[data-cy=add-header]').click();
    cy.get('input[placeholder=Key]').should('have.length', 2);

    cy.get('[data-cy=remove-header]').first().click();
    cy.get('input[placeholder=Key]').should('have.length', 1);
  });

  it('edits the mock response and flags invalid JSON', () => {
    cy.get('[data-cy=add-api]').click();
    selectByContent('New Endpoint');

    cy.get('#api-mock-response')
      .clear()
      .type('{"ok":true}', { parseSpecialCharSequences: false });
    cy.get('[data-cy=mock-response-error]').should('not.exist');

    cy.get('#api-mock-response')
      .clear()
      .type('{not json', { parseSpecialCharSequences: false });
    cy.contains('Not valid JSON.').should('be.visible');
  });
});
