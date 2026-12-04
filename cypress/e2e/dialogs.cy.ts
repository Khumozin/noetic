function seedApp() {
  cy.fixture('dev-app.json').then(apps => {
    cy.visit('/dialogs', {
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

const VIEW_TRANSITION_SETTLE_MS = 500;

describe('Dialogs', () => {
  beforeEach(() => seedApp());

  it('shows an empty list and no settings panel when the app has no dialogs', () => {
    cy.get('[data-cy^=dialog-item-]').should('not.exist');
    cy.contains('Dialogs').should('be.visible');
    cy.contains('Dialog Settings').should('not.exist');
  });

  it('creates a dialog, picks a page as content, and previews it', () => {
    cy.get('[data-cy=add-dialog]').click();
    selectByContent('New Dialog');

    cy.get('#dialog-name').clear().type('Confirm');
    cy.get('#dialog-title').clear().type('Are you sure?');
    cy.contains('button', 'Save').click();

    cy.get('[data-cy=setting-contentPageId]').click();
    cy.contains('hlm-select-item', 'Home').click();
    cy.get('[data-cy=add-action]').click();

    cy.contains('[data-cy^=dialog-item-]', 'Confirm').should('exist');

    cy.get('[data-cy=preview-dialog]').click();
    cy.contains('Are you sure?').should('be.visible');
    cy.contains('Section title').should('be.visible');

    cy.get('[data-cy^=dialog-action-]').contains('Action').click();
    cy.contains('Are you sure?').should('not.exist');
  });

  it('adds an action linked to a workflow', () => {
    cy.visit('/workflows');
    cy.get('[data-cy=add-workflow]').click();
    selectByContent('New Workflow');
    cy.get('#workflow-name').clear().type('On Confirm{enter}');

    cy.visit('/dialogs');
    cy.get('[data-cy=add-dialog]').click();
    selectByContent('New Dialog');

    cy.get('[data-cy=add-action]').click();
    cy.get('[id^=dialog-action-type-]').click();
    cy.contains('hlm-select-item', 'On Confirm').click();

    cy.contains('[data-cy^=dialog-item-]', '1 action').should('exist');
  });

  it('removes an action and reorders actions', () => {
    cy.get('[data-cy=add-dialog]').click();
    selectByContent('New Dialog');

    cy.get('[data-cy=add-action]').click();
    cy.get('[data-cy=add-action]').click();
    cy.get('[id^=dialog-action-type-]').should('have.length', 2);

    cy.get('[data-cy^=move-action-up-]').first().should('be.disabled');
    cy.get('[data-cy^=move-action-down-]').last().should('be.disabled');

    cy.get('[data-cy=remove-action]').first().click();
    cy.get('[id^=dialog-action-type-]').should('have.length', 1);
  });

  it('opens a dialog from a Button field in Preview mode via a show-dialog workflow step', () => {
    cy.get('[data-cy=add-dialog]').click();
    selectByContent('New Dialog');
    cy.get('#dialog-title').clear().type('From workflow');
    cy.contains('button', 'Save').click();
    cy.get('[data-cy=setting-contentPageId]').click();
    cy.contains('hlm-select-item', 'Home').click();
    cy.contains('[data-cy^=dialog-item-]', 'New Dialog').should('exist');

    cy.visit('/workflows');
    cy.get('[data-cy=add-workflow]').click();
    selectByContent('New Workflow');
    // the Add step control is a menu of step types
    cy.get('[data-cy=add-step]').click();
    cy.get('[data-cy=add-step-show-dialog]').click();
    cy.get('[id^=step-dialog-select-]').click();
    cy.contains('hlm-select-item', 'New Dialog').click();
    cy.contains('[data-cy^=workflow-item-]', 'New Workflow').should('exist');

    cy.visit('/builder');
    cy.get('[data-cy=palette-field-button]')
      .scrollIntoView()
      .dragTo('[data-cy=row-dropzone]');
    cy.wait(VIEW_TRANSITION_SETTLE_MS);
    cy.get('[data-cy=canvas-field-button]').click();

    cy.get('[data-cy=setting-onClickWorkflowId]').click();
    cy.contains('hlm-select-item', 'New Workflow').click();

    cy.get('[aria-label=Preview]').click();
    cy.get('app-form-preview').contains('button', 'Button').click();

    cy.contains('From workflow').should('be.visible');
    cy.contains('Section title').should('be.visible');
  });

  describe('action semantics', () => {
    function createDialogWithContent(title: string) {
      cy.visit('/dialogs');
      cy.get('[data-cy=add-dialog]').click();
      selectByContent('New Dialog');
      cy.get('#dialog-title').clear().type(title);
      cy.contains('button', 'Save').click();
      cy.get('[data-cy=setting-contentPageId]').click();
      cy.contains('hlm-select-item', 'Home').click();
    }

    function createWorkflowThatToasts(toastTitle: string) {
      cy.visit('/notifications');
      cy.get('[data-cy=add-notification]').click();
      selectByContent('New Notification');
      cy.get('#notification-title').clear().type(toastTitle);
      cy.contains('button', 'Save').click();

      cy.visit('/workflows');
      cy.get('[data-cy=add-workflow]').click();
      selectByContent('New Workflow');
      cy.get('[data-cy=add-step]').click();
      cy.get('[data-cy=add-step-show-toast]').click();
      cy.get('[id^=step-select-]').click();
      cy.contains('hlm-select-item', 'New Notification').click();
    }

    it('a Close action closes the dialog', () => {
      createDialogWithContent('Closable');
      cy.get('[data-cy=add-action]').click();
      cy.get('[data-cy^=dialog-action-]').should('not.exist'); // not in the preview yet

      cy.get('[data-cy=preview-dialog]').click();
      cy.contains('Closable').should('be.visible');
      cy.get('[data-cy^=dialog-action-]').click();

      cy.contains('Closable').should('not.exist');
    });

    it('a workflow action runs the workflow and leaves the dialog open', () => {
      createWorkflowThatToasts('Workflow ran from the dialog');
      createDialogWithContent('Still here');
      cy.get('[data-cy=add-action]').click();
      cy.get('[id^=dialog-action-type-]').click();
      cy.contains('hlm-select-item', 'New Workflow').click();

      cy.get('[data-cy=preview-dialog]').click();
      cy.get('[data-cy^=dialog-action-]').click();

      cy.contains('Workflow ran from the dialog').should('be.visible');
      cy.contains('Still here').should('be.visible');
    });

    it('a workflow action runs again each time it is clicked', () => {
      createWorkflowThatToasts('Ran again');
      createDialogWithContent('Repeatable');
      cy.get('[data-cy=add-action]').click();
      cy.get('[id^=dialog-action-type-]').click();
      cy.contains('hlm-select-item', 'New Workflow').click();

      cy.get('[data-cy=preview-dialog]').click();
      cy.get('[data-cy^=dialog-action-]').click();
      cy.get('[data-cy^=dialog-action-]').click();

      cy.get('[data-sonner-toast]').should('have.length.at.least', 2);
    });

    it('renders each action with its chosen style', () => {
      createDialogWithContent('Styled');
      cy.get('[data-cy=add-action]').click();
      cy.get('[data-cy=add-action]').click();
      cy.get('[id^=dialog-action-variant-]').last().click();
      cy.contains('hlm-select-item', 'Destructive').click();

      cy.get('[data-cy=preview-dialog]').click();

      cy.get('[data-cy^=dialog-action-]')
        .first()
        .should('have.class', 'bg-primary');
      cy.get('[data-cy^=dialog-action-]')
        .last()
        .should('have.class', 'text-destructive')
        .and('not.have.class', 'bg-primary');
    });

    it('names the style select for assistive tech', () => {
      createDialogWithContent('Labelled');
      cy.get('[data-cy=add-action]').click();

      cy.contains('label', 'Style of action 1').should('exist');
      cy.contains('label', 'What action 1 does').should('exist');
      cy.get('label[for^=dialog-action-variant-]').then($label => {
        // the label points at the real select button
        cy.get(`#${$label.attr('for')}`).should(
          'have.prop',
          'tagName',
          'BUTTON',
        );
      });
    });

    it('disables an action whose workflow was deleted, and says so in the settings', () => {
      createWorkflowThatToasts('Never fires');
      createDialogWithContent('Broken link');
      cy.get('[data-cy=add-action]').click();
      cy.get('[id^=dialog-action-type-]').click();
      cy.contains('hlm-select-item', 'New Workflow').click();
      cy.get('[id^=dialog-action-type-]').should(
        'contain.text',
        'New Workflow',
      );

      cy.visit('/workflows');
      cy.get('[data-cy=delete-workflow]').click({ force: true });
      cy.visit('/dialogs');
      selectByContent('New Dialog');

      cy.get('[id^=dialog-action-type-]').should(
        'contain.text',
        'Missing workflow',
      );

      cy.get('[data-cy=preview-dialog]').click();
      cy.get('[data-cy^=dialog-action-]')
        .should('be.disabled')
        .and('have.attr', 'title', 'The workflow for this action was deleted');
    });
  });
});
