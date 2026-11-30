function seedApp() {
  cy.fixture('dev-app.json').then(apps => {
    cy.visit('/routes', {
      onBeforeLoad(win) {
        win.localStorage.setItem('noetic-apps', JSON.stringify(apps));
        win.localStorage.setItem('noetic-app-active-id', apps[0].id);
      },
    });
  });
}

describe('Routes', () => {
  beforeEach(() => seedApp());

  it('shows an empty tree and no settings panel when the app has no routes', () => {
    cy.get('[data-cy^=route-item-]').should('not.exist');
    cy.contains('No routes yet.').should('be.visible');
    cy.contains('Route Settings').should('not.exist');
  });

  it('creates a root route and renames it', () => {
    cy.get('[data-cy=add-route]').click();
    cy.get('[data-cy^=route-item-]').click();

    cy.get('#route-name').clear().type('Home');
    cy.contains('button', 'Save').click();

    cy.contains('[data-cy^=route-item-]', 'Home').should('exist');
  });

  it('nests a child route under a parent', () => {
    cy.get('[data-cy=add-route]').click();
    cy.get('[data-cy^=route-item-]')
      .invoke('attr', 'data-cy')
      .then(dataCy => {
        const parentId = (dataCy as string).replace('route-item-', '');
        cy.get(`[data-cy=add-child-route-${parentId}]`).click();
      });

    cy.get('[data-cy^=route-item-]').should('have.length', 2);
    cy.get('ul ul [data-cy^=route-item-]').should('have.length', 1);
  });

  it('adds a guard and sets its type and redirect', () => {
    cy.get('[data-cy=add-route]').click();
    cy.get('[data-cy^=route-item-]').click();

    cy.get('[data-cy=add-guard]').click();
    cy.get('[id^=guard-type-]').click();
    cy.contains('hlm-select-item', 'Can deactivate').click();
    cy.get('input[placeholder="Redirect to"]').type('/login');

    cy.get('[data-cy=remove-guard]').should('exist');
  });

  it('reorders child routes up and down', () => {
    cy.get('[data-cy=add-route]').click();
    cy.get('[data-cy^=route-item-]')
      .invoke('attr', 'data-cy')
      .then(dataCy => {
        const parentId = (dataCy as string).replace('route-item-', '');
        cy.get(`[data-cy=add-child-route-${parentId}]`).click();
        cy.get(`[data-cy=add-child-route-${parentId}]`).click();

        cy.get('ul ul [data-cy^=route-item-]').should('have.length', 2);

        cy.get('ul ul [data-cy^=route-item-]')
          .first()
          .invoke('attr', 'data-cy')
          .then(childDataCy => {
            const firstChildId = (childDataCy as string).replace(
              'route-item-',
              '',
            );

            cy.get(`[data-cy=move-route-down-${firstChildId}]`).click();
            cy.get('ul ul [data-cy^=route-item-]')
              .last()
              .should('have.attr', 'data-cy', `route-item-${firstChildId}`);

            cy.get(`[data-cy=move-route-up-${firstChildId}]`).click();
            cy.get('ul ul [data-cy^=route-item-]')
              .first()
              .should('have.attr', 'data-cy', `route-item-${firstChildId}`);
          });
      });
  });

  it('deletes a route', () => {
    cy.get('[data-cy=add-route]').click();
    cy.get('[data-cy^=route-item-]').click();

    cy.get('[data-cy=delete-route]').click();

    cy.get('[data-cy^=route-item-]').should('not.exist');
  });
});
