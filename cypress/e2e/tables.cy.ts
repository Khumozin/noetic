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

  describe('column settings', () => {
    function fakeTable(
      ...columns: { key: string; header?: string; type?: string }[]
    ) {
      cy.get('[data-cy=add-table]').click();
      selectByContent('New Table');
      columns.forEach(({ key, header, type }, i) => {
        cy.get('[data-cy=add-column]').click();
        cy.get('input[placeholder=Key]').eq(i).type(key);
        if (header) {
          cy.get('input[placeholder=Header]').eq(i).clear().type(header);
        }
        if (type) {
          cy.get('[id^=column-type-]').eq(i).click();
          cy.contains('hlm-select-item', type).click();
        }
      });
      cy.get('#table-data-source').click();
      cy.contains('hlm-select-item', 'Fake').click();
    }

    it('shows a link column as clickable links that open in a new tab', () => {
      fakeTable({ key: 'website', header: 'Website', type: 'Link' });

      cy.get('app-table-preview [data-cy=table-link]')
        .should('have.length', 5)
        .first()
        .should('have.attr', 'href', 'https://example.com/website/1')
        .and('have.attr', 'target', '_blank')
        .and('have.attr', 'rel', 'noopener noreferrer');
    });

    it('builds each link from a template using values from the row', () => {
      fakeTable(
        { key: 'amount', header: 'Amount', type: 'Number' },
        { key: 'name', header: 'Name', type: 'Link' },
      );

      // {{ }} would be read as key syntax by cy.type, so set the value directly
      cy.get('[data-cy^=column-link-template-]')
        .invoke('val', 'https://app.example/items/{{amount}}')
        .trigger('input');

      cy.get('app-table-preview [data-cy=table-link]')
        .first()
        .should('have.attr', 'href', 'https://app.example/items/10');
      cy.get('app-table-preview [data-cy=table-link]')
        .eq(1)
        .should('have.attr', 'href', 'https://app.example/items/20');
    });

    it('only offers a link template for link columns', () => {
      fakeTable({ key: 'name', header: 'Name' });

      cy.get('[data-cy^=column-link-template-]').should('not.exist');

      cy.get('[id^=column-type-]').click();
      cy.contains('hlm-select-item', 'Link').click();
      cy.get('[data-cy^=column-link-template-]').should('be.visible');

      cy.get('[id^=column-type-]').click();
      cy.contains('hlm-select-item', 'Text').click();
      cy.get('[data-cy^=column-link-template-]').should('not.exist');
    });

    it('hides a column from the table without losing it', () => {
      fakeTable(
        { key: 'name', header: 'Name' },
        { key: 'email', header: 'Email' },
      );
      cy.get('app-table-preview th').should('have.length', 2);

      cy.get('[id^=column-hidden-]').last().click();

      cy.get('app-table-preview th')
        .should('have.length', 1)
        .and('contain.text', 'Name');
      // still configured: the column row is still in the settings
      cy.get('input[placeholder=Key]').should('have.length', 2);

      cy.get('[id^=column-hidden-]').last().click();
      cy.get('app-table-preview th').should('have.length', 2);
    });

    it('filters the rows of a filterable column', () => {
      fakeTable({ key: 'name', header: 'Name' });
      cy.get('[data-cy^=table-filter-]').should('not.exist');

      cy.get('[id^=column-filterable-]').last().click();
      cy.get('app-table-preview tbody tr').should('have.length', 5);

      cy.get('[data-cy^=table-filter-]').type('alex');
      cy.get('app-table-preview tbody tr')
        .should('have.length', 1)
        .and('contain.text', 'Alex Smith');

      cy.get('[data-cy^=table-filter-]').clear().type('zzz');
      cy.get('app-table-preview tbody').should('contain.text', 'No rows.');

      cy.get('[data-cy^=table-filter-]').clear();
      cy.get('app-table-preview tbody tr').should('have.length', 5);
    });

    it('labels the filter box for assistive tech', () => {
      fakeTable({ key: 'name', header: 'Name' });

      cy.get('[id^=column-filterable-]').last().click();

      cy.get('[data-cy^=table-filter-]').should(
        'have.attr',
        'aria-label',
        'Filter Name',
      );
    });

    it('stops filtering when the column is no longer filterable', () => {
      fakeTable({ key: 'name', header: 'Name' });
      cy.get('[id^=column-filterable-]').last().click();
      cy.get('[data-cy^=table-filter-]').should('be.visible').type('alex');
      cy.get('app-table-preview tbody tr').should('have.length', 1);

      cy.get('[id^=column-filterable-]').last().click();

      cy.get('[data-cy^=table-filter-]').should('not.exist');
      cy.get('app-table-preview tbody tr').should('have.length', 5);
    });

    it('applies a column width', () => {
      fakeTable({ key: 'name', header: 'Name' });

      cy.get('[data-cy^=column-width-]').type('200');

      cy.get('app-table-preview th')
        .first()
        .should('have.attr', 'style')
        .and('contain', 'width: 200px');

      cy.get('[data-cy^=column-width-]').clear().type('25%');
      cy.get('app-table-preview th')
        .first()
        .should('have.attr', 'style')
        .and('contain', 'width: 25%');
    });

    it('ignores a width that is not a plain length', () => {
      fakeTable({ key: 'name', header: 'Name' });

      cy.get('[data-cy^=column-width-]').type('huge');

      cy.get('app-table-preview th')
        .first()
        .should('not.have.attr', 'style', 'width: huge');
    });
  });
});
