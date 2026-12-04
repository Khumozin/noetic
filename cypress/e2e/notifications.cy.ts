function seedNotifications() {
  cy.fixture('dev-app.json').then(apps => {
    cy.visit('/notifications', {
      onBeforeLoad(win) {
        win.localStorage.setItem('noetic-apps', JSON.stringify(apps));
        win.localStorage.setItem('noetic-app-active-id', apps[0].id);
      },
    });
  });
}

function selectNotification(name: string) {
  cy.contains('[hlmItemContent]', name).click();
}

describe('Notifications', () => {
  beforeEach(() => seedNotifications());

  it('shows an empty list and no settings panel when the app has no notifications', () => {
    cy.get('[data-cy^=notification-item-]').should('not.exist');
    cy.contains('Notifications').should('be.visible');
    cy.contains('Notification Settings').should('not.exist');
  });

  it('adds a notification from the header button, without opening its settings', () => {
    cy.get('[data-cy=add-notification]').click();

    cy.get('[data-cy^=notification-item-]').should('have.length', 1);
    cy.contains('[data-cy^=notification-item-]', 'New Notification').should(
      'exist',
    );
    cy.contains('Notification Settings').should('not.exist');
  });

  it('opens and edits a notification on click', () => {
    cy.get('[data-cy=add-notification]').click();
    selectNotification('New Notification');

    cy.get('#notification-name').clear().type('Order Placed');
    cy.get('#notification-title').clear().type('Your order was placed');
    cy.get('#notification-description')
      .clear()
      .type("We'll email you once it ships.");
    cy.get('#notification-variant').click();
    cy.get('[data-cy=setting-variant-option-success]').click();
    cy.get('#notification-duration').clear().type('5000');

    cy.contains('button', 'Save').click();

    cy.contains('[data-cy^=notification-item-]', 'Order Placed').should(
      'exist',
    );
    cy.contains('[data-cy^=notification-item-]', 'success').should('exist');
  });

  it('rejects an empty name on save', () => {
    cy.get('[data-cy=add-notification]').click();
    selectNotification('New Notification');

    cy.get('#notification-name').clear();
    cy.contains('button', 'Save').click();

    cy.contains('Enter a notification name.').should('be.visible');
  });

  it('marks the active notification with aria-current', () => {
    cy.get('[data-cy=add-notification]').click();
    cy.get('[data-cy=add-notification]').click();
    cy.contains('[data-cy^=notification-item-]', 'New Notification')
      .first()
      .as('first');

    cy.get('@first').find('button[aria-current]').should('not.exist');
    cy.get('@first').find('[hlmItemContent]').click();
    cy.get('@first').find('button[aria-current]').should('exist');
  });

  it('deletes a notification from the list, down to zero', () => {
    cy.get('[data-cy=add-notification]').click();
    cy.get('[data-cy^=notification-item-]').should('have.length', 1);

    cy.get('[data-cy=delete-notification]').click();

    cy.get('[data-cy^=notification-item-]').should('not.exist');
  });

  it('previews unsaved edits as a real toast, without saving them', () => {
    cy.get('[data-cy=add-notification]').click();
    selectNotification('New Notification');
    cy.get('#notification-title').clear().type('Unsaved preview title');

    cy.get('[data-cy=fire-notification]').click();

    cy.contains('Unsaved preview title').should('be.visible');
    cy.get('#notification-title').should('have.value', 'Unsaved preview title');
    cy.contains('button', 'Save').should('not.be.disabled');
  });

  it('saves the close button and dismissible settings', () => {
    cy.get('[data-cy=add-notification]').click();
    selectNotification('New Notification');

    cy.get('#notification-close-button').should(
      'have.attr',
      'aria-checked',
      'false',
    );
    cy.get('#notification-dismissible').should(
      'have.attr',
      'aria-checked',
      'true',
    );

    cy.get('#notification-close-button').click();
    cy.get('#notification-dismissible').click();
    cy.contains('button', 'Save').click();

    cy.get('#notification-close-button').should(
      'have.attr',
      'aria-checked',
      'true',
    );
    cy.get('#notification-dismissible').should(
      'have.attr',
      'aria-checked',
      'false',
    );
  });

  it('saves position, invert and important', () => {
    cy.get('[data-cy=add-notification]').click();
    selectNotification('New Notification');

    cy.get('#notification-position').should(
      'contain.text',
      "Toaster's default",
    );

    cy.get('#notification-position').click();
    cy.get('[data-cy=setting-position-option-top-center]').click();
    cy.get('#notification-invert').click();
    cy.get('#notification-important').click();
    cy.contains('button', 'Save').click();

    cy.get('#notification-position').should('contain.text', 'Top Center');
    cy.get('#notification-invert').should('have.attr', 'aria-checked', 'true');
    cy.get('#notification-important').should(
      'have.attr',
      'aria-checked',
      'true',
    );
  });
});
