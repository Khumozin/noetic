function seed() {
  cy.fixture('dev-app.json').then(apps => {
    cy.visit('/notifications', {
      onBeforeLoad(win) {
        win.localStorage.setItem('noetic-apps', JSON.stringify(apps));
        win.localStorage.setItem('noetic-app-active-id', apps[0].id);
      },
    });
  });
}

const undoButton = () => cy.get('[data-cy=undo-app]');
const redoButton = () => cy.get('[data-cy=redo-app]');

function storedApp(): Cypress.Chainable<Record<string, unknown[]>> {
  return cy
    .window()
    .then(win => JSON.parse(win.localStorage.getItem('noetic-apps')!)[0]);
}

describe('Undo / redo', () => {
  beforeEach(() => seed());

  describe('buttons', () => {
    it('are labelled icon buttons that start disabled', () => {
      undoButton()
        .should('have.attr', 'aria-label', 'Undo')
        .and('be.disabled')
        .and('be.visible');
      redoButton().should('have.attr', 'aria-label', 'Redo').and('be.disabled');
    });

    it('enable Undo after a change and Redo after an undo', () => {
      cy.get('[data-cy=add-notification]').click();
      undoButton().should('be.enabled');
      redoButton().should('be.disabled');

      undoButton().click();

      undoButton().should('be.disabled');
      redoButton().should('be.enabled');
    });

    it('undo and redo a created notification', () => {
      cy.get('[data-cy=add-notification]').click();
      cy.contains('[hlmItemContent]', 'New Notification').should('exist');

      undoButton().click();
      cy.contains('[hlmItemContent]', 'New Notification').should('not.exist');

      redoButton().click();
      cy.contains('[hlmItemContent]', 'New Notification').should('exist');
    });
  });

  describe('every kind of resource', () => {
    const resources = [
      {
        path: '/workflows',
        add: '[data-cy=add-workflow]',
        name: 'New Workflow',
      },
      { path: '/tables', add: '[data-cy=add-table]', name: 'New Table' },
      { path: '/dialogs', add: '[data-cy=add-dialog]', name: 'New Dialog' },
      { path: '/apis', add: '[data-cy=add-api]', name: 'New Endpoint' },
      {
        path: '/pages',
        add: 'button[aria-label="Create page"]',
        name: 'New Page',
      },
    ];

    for (const { path, add, name } of resources) {
      it(`undoes and redoes adding to ${path}`, () => {
        cy.visit(path);
        cy.get(add).click();
        cy.contains('[hlmItemContent]', name).should('exist');

        undoButton().click();
        cy.contains('[hlmItemContent]', name).should('not.exist');

        redoButton().click();
        cy.contains('[hlmItemContent]', name).should('exist');
      });
    }

    it('undoes and redoes adding a route', () => {
      cy.visit('/routes');
      cy.get('[data-cy=add-route]').click();
      storedApp().its('routes').should('have.length', 1);

      undoButton().click();
      storedApp().its('routes').should('have.length', 0);

      redoButton().click();
      storedApp().its('routes').should('have.length', 1);
    });
  });

  describe('keyboard', () => {
    it('Ctrl+Z undoes and Ctrl+Shift+Z redoes', () => {
      cy.get('[data-cy=add-notification]').click();
      cy.contains('[hlmItemContent]', 'New Notification').should('exist');

      cy.get('body').type('{ctrl}z');
      cy.contains('[hlmItemContent]', 'New Notification').should('not.exist');

      cy.get('body').type('{ctrl}{shift}z');
      cy.contains('[hlmItemContent]', 'New Notification').should('exist');
    });

    it('Ctrl+Y redoes', () => {
      cy.get('[data-cy=add-notification]').click();
      cy.get('body').type('{ctrl}z');
      cy.contains('[hlmItemContent]', 'New Notification').should('not.exist');

      cy.get('body').type('{ctrl}y');

      cy.contains('[hlmItemContent]', 'New Notification').should('exist');
    });

    it('Cmd+Z works too', () => {
      cy.get('[data-cy=add-notification]').click();

      cy.get('body').type('{meta}z');

      cy.contains('[hlmItemContent]', 'New Notification').should('not.exist');
    });

    it('leaves Ctrl+Z to the browser while typing in a field', () => {
      cy.visit('/workflows');
      cy.get('[data-cy=add-workflow]').click();
      cy.contains('[hlmItemContent]', 'New Workflow').click();

      cy.get('#workflow-name').focus().type('{ctrl}z');

      // the field handled it, so the workflow was not undone
      cy.contains('[hlmItemContent]', 'New Workflow').should('exist');
      undoButton().should('be.enabled');
    });
  });

  describe('typing', () => {
    it('merges fast typing into one step, so one Undo clears the whole field', () => {
      cy.visit('/workflows');
      cy.get('[data-cy=add-workflow]').click();
      cy.contains('[hlmItemContent]', 'New Workflow').click();
      cy.get('[data-cy=add-step]').click();
      cy.get('[data-cy=add-step-set-variable]').click();

      cy.get('[data-cy^=step-variable-name-]').type('administrator');
      cy.get('[data-cy^=step-summary-]').should('contain', 'administrator');

      undoButton().click();

      // one undo removed all 13 keystrokes, but not the step itself
      cy.get('[data-cy^=step-card-]').should('have.length', 1);
      cy.get('[data-cy^=step-summary-]').should('contain', 'No variable set');
    });
  });

  describe('deleting', () => {
    it('undoes a delete, bringing the item back', () => {
      cy.visit('/workflows');
      cy.get('[data-cy=add-workflow]').click();
      cy.contains('[hlmItemContent]', 'New Workflow').should('exist');
      // let the creation and the delete be separate steps
      cy.wait(1700);

      cy.get('[data-cy=delete-workflow]').click({ force: true });
      cy.contains('[hlmItemContent]', 'New Workflow').should('not.exist');

      undoButton().click();

      cy.contains('[hlmItemContent]', 'New Workflow').should('exist');
    });

    it('restores a deleted notification that a workflow step still points to', () => {
      // navigate with the sidebar, not cy.visit: a page load starts a fresh
      // history, and this test needs the earlier steps to survive
      const goTo = (label: string) =>
        cy
          .get('[data-sidebar="menu"], app-sidebar')
          .contains('a', label)
          .click();

      cy.get('[data-cy=add-notification]').click();
      cy.contains('[hlmItemContent]', 'New Notification').should('exist');

      goTo('Workflows');
      cy.get('[data-cy=add-workflow]').click();
      cy.contains('[hlmItemContent]', 'New Workflow').click();
      cy.get('[data-cy=add-step]').click();
      cy.get('[data-cy=add-step-show-toast]').click();
      cy.get('[id^=step-select-]').click();
      cy.contains('hlm-select-item', 'New Notification').click();
      cy.get('[data-cy^=step-summary-]').should('contain', 'New Notification');
      // let the wiring and the delete be separate steps
      cy.wait(1700);

      goTo('Notifications');
      cy.get('[data-cy=delete-notification]').click({ force: true });
      cy.contains('[hlmItemContent]', 'New Notification').should('not.exist');

      goTo('Workflows');
      cy.contains('[hlmItemContent]', 'New Workflow').click();
      cy.get('[data-cy^=step-summary-]').should(
        'contain',
        'No notification selected',
      );

      undoButton().click();

      // the notification is back, and the step resolves to it again
      cy.get('[data-cy^=step-summary-]').should('contain', 'New Notification');
      goTo('Notifications');
      cy.contains('[hlmItemContent]', 'New Notification').should('exist');
    });
  });

  describe('session only', () => {
    it('starts empty after a reload while keeping the data', () => {
      cy.get('[data-cy=add-notification]').click();
      undoButton().should('be.enabled');

      cy.reload();

      undoButton().should('be.disabled');
      cy.contains('[hlmItemContent]', 'New Notification').should('exist');
    });
  });

  describe('import', () => {
    it('makes replacing the active app undoable', () => {
      // export the app as it is now
      cy.get('[data-cy=export-app]').click();
      cy.readFile('cypress/downloads/new-app.noetic.json').then(file => {
        // then change it
        cy.visit('/workflows');
        cy.get('[data-cy=add-workflow]').click();
        cy.contains('[hlmItemContent]', 'New Workflow').should('exist');

        // and replace it with the earlier export
        cy.get('[data-cy=import-app]').click();
        cy.get('[data-cy=import-json]')
          .invoke('val', JSON.stringify(file))
          .trigger('input');
        cy.get('[data-cy=import-replace]').click();
        cy.contains('[hlmItemContent]', 'New Workflow').should('not.exist');

        // the replace can be undone, bringing the workflow back
        undoButton().click();
        cy.contains('[hlmItemContent]', 'New Workflow').should('exist');
      });
    });
  });
});
