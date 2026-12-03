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

function selectByContent(name: string) {
  cy.contains('[hlmItemContent]', name).click();
}

const VIEW_TRANSITION_SETTLE_MS = 500;

// the "Add step" control is a menu: open it, then pick a step type
function addStep(type: string) {
  cy.get('[data-cy=add-step]').click();
  cy.get(`[data-cy=add-step-${type}]`).click();
}

function newWorkflow() {
  cy.get('[data-cy=add-workflow]').click();
  selectByContent('New Workflow');
}

describe('Workflows', () => {
  beforeEach(() => seedNotifications());

  it('shows an empty list and empty canvas when the app has no workflows', () => {
    cy.visit('/workflows');

    cy.get('[data-cy^=workflow-item-]').should('not.exist');
    cy.contains('Workflows').should('be.visible');
    cy.get('[data-cy=workflow-canvas-empty]').should(
      'contain',
      'No workflows yet',
    );
    cy.get('[data-cy=step-settings-empty]').should('be.visible');
  });

  it('lays out the list, the canvas with a trigger card, and Step Settings', () => {
    cy.visit('/workflows');
    newWorkflow();

    cy.contains('h3', 'Trigger').should('be.visible');
    cy.get('#workflow-name').should('have.value', 'New Workflow');
    cy.contains('h2', 'Step Settings').should('be.visible');
    cy.get('[data-cy=step-settings-empty]').should('be.visible');
    cy.get('[data-cy^=workflow-trigger-]').should('contain', 'Manual');
  });

  it('creates a workflow, adds a step, picks a notification, and renames it', () => {
    cy.get('[data-cy=add-notification]').click();
    selectByContent('New Notification');
    cy.get('#notification-name').clear().type('Welcome');
    cy.contains('button', 'Save').click();

    cy.visit('/workflows');
    cy.get('[data-cy=add-workflow]').click();
    selectByContent('New Workflow');

    cy.get('#workflow-name').clear().type('On Signup{enter}');

    addStep('show-toast');
    cy.get('[id^=step-select-]').click();
    cy.contains('hlm-select-item', 'Welcome').click();

    cy.contains('[data-cy^=workflow-item-]', 'On Signup').should('exist');
    cy.get('[data-cy^=step-summary-]').should('contain', 'Welcome');
  });

  it('shows the picked step in Step Settings and switches when another card is clicked', () => {
    cy.visit('/workflows');
    newWorkflow();

    addStep('set-variable');
    addStep('navigate');

    // the newest step is selected after adding
    cy.get('[id^=step-page-select-]').should('exist');
    cy.get('[data-cy^=step-variable-name-]').should('not.exist');

    cy.get('[data-cy^=step-card-]').first().click();
    cy.get('[data-cy^=step-variable-name-]').should('exist');
    cy.get('[id^=step-page-select-]').should('not.exist');
    cy.get('[data-cy^=step-card-]')
      .first()
      .should('have.attr', 'aria-pressed', 'true');
  });

  it('clears the step selection when switching workflows', () => {
    cy.visit('/workflows');
    newWorkflow();
    addStep('show-toast');
    cy.get('[id^=step-select-]').should('exist');

    cy.get('[data-cy=add-workflow]').click();
    cy.get('[data-cy^=workflow-item-]').last().find('[hlmItemContent]').click();

    cy.get('[data-cy=step-settings-empty]').should('be.visible');
  });

  it('reorders and removes steps', () => {
    cy.visit('/workflows');
    cy.get('[data-cy=add-workflow]').click();
    selectByContent('New Workflow');

    addStep('show-toast');
    addStep('navigate');
    cy.get('[data-cy^=step-card-]').should('have.length', 2);

    // the last-added (second) step is selected
    cy.get('[data-cy^=move-step-down-]').should('be.disabled');
    cy.get('[data-cy^=move-step-up-]').should('not.be.disabled').click();
    cy.get('[data-cy^=step-card-]').first().should('contain', 'Navigate');
    cy.get('[data-cy^=move-step-up-]').should('be.disabled');

    cy.get('[data-cy=remove-step]').first().click({ force: true });
    cy.get('[data-cy^=step-card-]').should('have.length', 1);
  });

  it('runs a workflow manually and fires the configured toast', () => {
    cy.get('[data-cy=add-notification]').click();
    selectByContent('New Notification');
    cy.get('#notification-title').clear().type('Run button fired this');
    cy.contains('button', 'Save').click();

    cy.visit('/workflows');
    newWorkflow();
    addStep('show-toast');
    cy.get('[id^=step-select-]').click();
    cy.contains('hlm-select-item', 'New Notification').click();

    cy.get('[data-cy=run-workflow]').click();

    cy.contains('Run button fired this').should('be.visible');
  });

  it('runs a workflow from a Button field, only in Preview mode', () => {
    cy.get('[data-cy=add-notification]').click();
    selectByContent('New Notification');
    cy.get('#notification-title').clear().type('Button triggered this');
    cy.contains('button', 'Save').click();

    cy.visit('/workflows');
    newWorkflow();
    addStep('show-toast');
    cy.get('[id^=step-select-]').click();
    cy.contains('hlm-select-item', 'New Notification').click();
    cy.contains('[data-cy^=workflow-item-]', 'New Workflow').should('exist');

    cy.visit('/builder');
    cy.get('[data-cy=palette-field-button]')
      .scrollIntoView()
      .dragTo('[data-cy=row-dropzone]');
    cy.wait(VIEW_TRANSITION_SETTLE_MS);
    cy.get('[data-cy=canvas-field-button]').click();

    cy.get('[data-cy=setting-onClickWorkflowId]').click();
    cy.contains('hlm-select-item', 'New Workflow').click();

    // clicking the button in editor mode must not fire anything
    cy.get(
      '[data-cy=canvas-field-button] button:not([data-cy=remove-field])',
    ).click();
    cy.contains('Button triggered this').should('not.exist');

    cy.get('[aria-label=Preview]').click();
    cy.get('app-form-preview').contains('button', 'Button').click();

    cy.contains('Button triggered this').should('be.visible');
  });

  it('runs a call-api step manually and toasts the endpoint name', () => {
    cy.visit('/apis');
    cy.get('[data-cy=add-api]').click();
    selectByContent('New Endpoint');
    cy.get('#api-name').clear().type('List users');
    cy.get('#api-method').click();
    cy.contains('hlm-select-item', 'POST').click();
    cy.get('#api-url').clear().type('/api/users');
    cy.contains('button', 'Save').click();

    cy.visit('/workflows');
    newWorkflow();
    addStep('call-api');
    cy.get('[id^=step-endpoint-select-]').click();
    cy.contains('hlm-select-item', 'List users').click();

    cy.get('[data-cy=run-workflow]').click();

    cy.contains('List users called').should('be.visible');
  });

  it('runs a navigate step from a Button field in Preview mode, switching the active page', () => {
    cy.visit('/pages');
    cy.get('button[aria-label="Create page"]').click();
    selectByContent('New Page');
    cy.get('#page-name').clear().type('Target');
    cy.contains('button', 'Save').click();

    cy.visit('/workflows');
    newWorkflow();
    addStep('navigate');
    cy.get('[id^=step-page-select-]').click();
    cy.contains('hlm-select-item', 'Target').click();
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
    cy.get('button[hlmTabsTrigger=pages]').click();
    cy.contains('li', 'Target')
      .find('button[aria-current]')
      .should('not.exist');

    cy.get('app-form-preview').contains('button', 'Button').click();

    cy.contains('li', 'Target').find('button[aria-current]').should('exist');
  });

  it('sets a variable, branches on it with a conditional step, and runs the matching branch', () => {
    cy.get('[data-cy=add-notification]').click();
    selectByContent('New Notification');
    cy.get('#notification-name').clear().type('Then');
    cy.get('#notification-title').clear().type('Then fired');
    cy.contains('button', 'Save').click();

    cy.visit('/notifications');
    cy.get('[data-cy=add-notification]').click();
    selectByContent('New Notification');
    cy.get('#notification-name').clear().type('Else');
    cy.get('#notification-title').clear().type('Else fired');
    cy.contains('button', 'Save').click();

    cy.visit('/workflows');
    newWorkflow();

    addStep('set-variable');
    cy.get('[data-cy^=step-variable-name-]').type('role');
    cy.get('[data-cy^=step-variable-value-]').type('admin');

    addStep('conditional');
    cy.get('[data-cy^=condition-variable-]').type('role');
    cy.get('[data-cy^=condition-value-]').type('admin');
    cy.get('[data-cy^=step-summary-]')
      .last()
      .should('contain', 'role == admin');

    cy.get('[data-cy^=add-then-step-]').click();
    cy.get('[data-cy$=-show-toast]').click();
    cy.get('[id^=step-select-]').click();
    cy.contains('hlm-select-item', 'Then').click();

    cy.get('[data-cy^=add-else-step-]').click();
    cy.get('[data-cy$=-show-toast]').click();
    cy.get('[id^=step-select-]').click();
    cy.contains('hlm-select-item', 'Else').click();

    cy.contains('h4', 'Then').should('be.visible');
    cy.contains('h4', 'Else').should('be.visible');

    cy.get('[data-cy=run-workflow]').click();

    cy.contains('Then fired').should('be.visible');
    cy.contains('Else fired').should('not.exist');
  });

  it('fires a page-enter workflow when its target page is selected in Preview, not in Editor', () => {
    cy.get('[data-cy=add-notification]').click();
    selectByContent('New Notification');
    cy.get('#notification-title').clear().type('Entered Home');
    cy.contains('button', 'Save').click();

    cy.visit('/workflows');
    newWorkflow();
    addStep('show-toast');
    cy.get('[id^=step-select-]').click();
    cy.contains('hlm-select-item', 'New Notification').click();

    cy.get('#workflow-trigger').click();
    cy.contains('hlm-select-item', 'Page enter').click();
    cy.get('#workflow-trigger-page').click();
    cy.contains('hlm-select-item', 'Home').click();
    cy.get('[data-cy^=workflow-trigger-]').should('contain', 'Page enter');
    // only manual workflows get a Run button
    cy.get('[data-cy=run-workflow]').should('not.exist');

    cy.visit('/builder');
    cy.get('button[hlmTabsTrigger=pages]').click();

    // selecting the page while still in Editor mode must not fire anything
    cy.get('[hlmTabsContent=pages]')
      .contains('li', 'Home')
      .find('button')
      .click();
    cy.contains('Entered Home').should('not.exist');

    cy.get('[aria-label=Preview]').click();
    cy.get('[hlmTabsContent=pages]')
      .contains('li', 'Home')
      .find('button')
      .click();

    cy.contains('Entered Home').should('be.visible');
  });
});
