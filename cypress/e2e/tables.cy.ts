function seedApp() {
  cy.fixture('dev-app.json').then(apps => {
    cy.visit('/tables', {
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

describe('Tables', () => {
  beforeEach(() => seedApp());

  it('shows an empty list and no settings panel when the app has no tables', () => {
    cy.get('[data-cy^=table-item-]').should('not.exist');
    cy.contains('Tables').should('be.visible');
    cy.contains('Table Settings').should('not.exist');
  });

  it('creates a table, adds columns, and renames it', () => {
    cy.get('[data-cy=add-table]').click();
    selectByContent('New Table');

    cy.get('#table-name').clear().type('Users');
    cy.contains('button', 'Save').click();

    cy.get('[data-cy=add-column]').click();
    cy.get('input[placeholder=Key]').type('name');
    cy.get('input[placeholder=Header]').type('Name');

    cy.contains('[data-cy^=table-item-]', 'Users').should('exist');
    cy.contains('[data-cy^=table-item-]', '1 column').should('exist');
    cy.get('app-table-preview th').should('contain.text', 'Name');
  });

  it('reorders and removes columns', () => {
    cy.get('[data-cy=add-table]').click();
    selectByContent('New Table');

    cy.get('[data-cy=add-column]').click();
    cy.get('[data-cy=add-column]').click();
    cy.get('input[placeholder=Key]').should('have.length', 2);

    cy.get('[data-cy^=move-column-up-]').first().should('be.disabled');
    cy.get('[data-cy^=move-column-down-]').last().should('be.disabled');

    cy.get('[data-cy=remove-column]').first().click();
    cy.get('input[placeholder=Key]').should('have.length', 1);
  });

  it('switches to the fake data source and shows generated rows in the preview', () => {
    cy.get('[data-cy=add-table]').click();
    selectByContent('New Table');
    cy.get('[data-cy=add-column]').click();
    cy.get('input[placeholder=Key]').type('name');

    cy.get('#table-data-source').click();
    cy.contains('hlm-select-item', 'Fake').click();

    cy.get('app-table-preview tbody tr').should('have.length', 5);
  });

  it('adds a row action linked to a workflow, which fires on click', () => {
    cy.visit('/notifications');
    cy.get('[data-cy=add-notification]').click();
    selectByContent('New Notification');
    cy.get('#notification-title').clear().type('Row action fired this');
    cy.contains('button', 'Save').click();

    cy.visit('/workflows');
    cy.get('[data-cy=add-workflow]').click();
    selectByContent('New Workflow');
    cy.get('[data-cy=add-step]').click();
    cy.get('[data-cy=add-step-show-toast]').click();
    cy.get('[id^=step-select-]').click();
    cy.contains('hlm-select-item', 'New Notification').click();

    cy.visit('/tables');
    cy.get('[data-cy=add-table]').click();
    selectByContent('New Table');
    cy.get('[data-cy=add-column]').click();
    cy.get('input[placeholder=Key]').type('name');
    cy.get('#table-data-source').click();
    cy.contains('hlm-select-item', 'Fake').click();

    cy.get('[data-cy=add-row-action]').click();
    cy.get('input[placeholder=Label]').type('Greet');
    cy.get('[id^=row-action-workflow-]').click();
    cy.contains('hlm-select-item', 'New Workflow').click();

    cy.get('app-table-preview [data-cy^=row-action-]').first().click();

    cy.contains('Row action fired this').should('be.visible');
  });

  it('renders a table-type page via the linked table in the page builder', () => {
    cy.visit('/tables');
    cy.get('[data-cy=add-table]').click();
    selectByContent('New Table');
    cy.get('#table-name').clear().type('Users');
    cy.contains('button', 'Save').click();
    cy.get('[data-cy=add-column]').click();
    cy.get('input[placeholder=Key]').type('name');
    cy.get('input[placeholder=Header]').type('Name');

    cy.visit('/pages');
    selectByContent('Home');
    cy.get('#page-type').click();
    cy.contains('hlm-select-item', 'Table').click();
    cy.contains('button', 'Save').click();

    cy.get('#page-table').click();
    cy.contains('hlm-select-item', 'Users').click();

    cy.visit('/builder');
    cy.get('app-table-preview').should('exist');
    cy.get('app-table-preview th').should('contain.text', 'Name');
  });
});
