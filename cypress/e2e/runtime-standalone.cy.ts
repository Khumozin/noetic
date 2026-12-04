// The standalone runtime (`ng build runtime`): boots from app.noetic.json and
// config.json beside the page, with no builder and no browser storage.
//
// Needs the runtime served separately, so it only runs when told where it is:
//   npx ng serve runtime --port 4300
//   npx cypress run --expose RUNTIME_URL=http://localhost:4300 --spec cypress/e2e/runtime-standalone.cy.ts

const runtimeUrl: string | undefined = Cypress.expose('RUNTIME_URL');
const SAMPLE = 'docs/examples/banking-console.noetic.json';

interface SampleApp {
  environments: { variables: { id: string; key: string; value: string }[] }[];
}

const accounts = [
  {
    accountId: 'acc-1',
    ownerName: 'Alice Johnson',
    balance: 120,
    createdAt: '2026-01-01T00:00:00Z',
  },
];

(runtimeUrl ? describe : describe.skip)('Standalone runtime', () => {
  const origin = runtimeUrl ?? '';

  function serve(
    options: {
      app?: unknown;
      config?: unknown;
      appStatus?: number;
      configStatus?: number;
    } = {},
  ) {
    cy.readFile(SAMPLE).then((file: { app: SampleApp }) => {
      cy.intercept(`${origin}/app.noetic.json`, {
        statusCode: options.appStatus ?? 200,
        body: options.app ?? file,
      });
      cy.intercept(`${origin}/config.json`, {
        statusCode: options.configStatus ?? 200,
        body: options.config ?? {
          environment: {
            account_service_url: `${origin}/svc-acc`,
            transaction_service_url: `${origin}/svc-tx`,
          },
        },
      });
    });
    cy.intercept(
      { method: 'GET', url: /\/svc-acc\/api\/accounts$/ },
      { body: accounts },
    ).as('accounts');
    cy.intercept(
      { method: 'GET', url: /\/svc-tx\/api\/transactions/ },
      { body: [] },
    );
  }

  it('boots from the two files and shows the app at the root', () => {
    serve();
    cy.visit(origin);

    cy.get('[data-cy=run-shell]').should('be.visible');
    cy.get('[data-cy=run-app-name]').should('contain', 'Banking console');
    cy.wait('@accounts');
    cy.get('app-table-preview tbody tr').should('have.length', 1);
  });

  it('uses the config’s service addresses', () => {
    serve();
    cy.visit(origin);

    cy.wait('@accounts')
      .its('request.url')
      .should('contain', '/svc-acc/api/accounts');
  });

  it('opens a deep link and survives a reload', () => {
    serve();
    cy.visit(`${origin}/transfer`);

    cy.get('[data-cy=run-page]').should('contain', 'From account ID');
    cy.reload();
    cy.get('[data-cy=run-page]').should('contain', 'From account ID');
  });

  it('navigates from the sidebar, by address', () => {
    serve();
    cy.visit(origin);

    cy.get('[data-cy=run-sidebar]').contains('a', 'Deposit').click();

    cy.location('pathname').should('eq', '/deposit');
  });

  it('has no builder in it', () => {
    serve();
    cy.visit(origin);

    cy.get('[data-cy=run-shell]').should('exist');
    cy.get('[data-cy=add-row]').should('not.exist');
    cy.get('[data-cy=undo-app]').should('not.exist');
    cy.get('[data-cy=sidebar]').should('not.exist');
  });

  it('writes no app to the browser’s storage', () => {
    serve();
    cy.visit(origin);
    cy.get('[data-cy=run-shell]').should('exist');

    cy.window().then(win => {
      expect(win.localStorage.getItem('noetic-apps')).to.eq(null);
      expect(win.localStorage.getItem('noetic-app-active-id')).to.eq(null);
    });
  });

  it('runs without a config.json', () => {
    serve({ configStatus: 404, config: '' });
    cy.visit(origin);

    cy.get('[data-cy=run-shell]').should('exist');
  });

  it('says the app file is missing', () => {
    serve({ appStatus: 404, app: '' });
    cy.visit(origin);

    cy.get('[data-cy=run-error-message]').should(
      'contain',
      'Could not load app.noetic.json (404)',
    );
  });

  it('says the app file is not an app', () => {
    serve({ app: { hello: 'world' } });
    cy.visit(origin);

    cy.get('[data-cy=run-error-message]').should('contain', 'not a Noetic app');
  });

  it('says the config is wrong instead of ignoring it', () => {
    serve({ config: { environment: { a: 5 } } });
    cy.visit(origin);

    cy.get('[data-cy=run-error-message]').should(
      'contain',
      'config.json is not valid',
    );
  });

  it('says not found for an unknown address', () => {
    serve();
    cy.visit(`${origin}/nowhere`);

    cy.get('[data-cy=run-not-found]').should('exist');
  });
});
