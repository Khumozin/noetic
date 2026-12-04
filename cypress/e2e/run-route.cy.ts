// The run route: /run/:slug runs a saved app full screen and read-only, like
// the sibling app-builder's /run, but with real URLs, config and no builder UI.
// Uses the sample Banking console against same-origin stubs.

const SAMPLE = 'docs/examples/banking-console.noetic.json';
const ACC = 'http://localhost:4200/bank-acc';
const TX = 'http://localhost:4200/bank-tx';

interface SampleApp {
  id: string;
  metadata: { slug: string };
  environments: { variables: { id: string; key: string; value: string }[] }[];
  routes: unknown[];
  apis: { id: string; authScheme: string; authValue: string }[];
}

const accounts = [
  {
    accountId: 'acc-1',
    ownerName: 'Alice Johnson',
    initialBalance: 100,
    balance: 120,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    accountId: 'acc-2',
    ownerName: 'Bob Smith',
    initialBalance: 50,
    balance: 50,
    createdAt: '2026-01-02T00:00:00Z',
  },
];

function stub() {
  cy.intercept(
    { method: 'GET', url: /\/bank-acc\/api\/accounts$/ },
    { body: accounts },
  ).as('accounts');
  cy.intercept(
    { method: 'GET', url: /\/bank-tx\/api\/transactions(\?.*)?$/ },
    { body: [] },
  );
}

const route = (
  id: string,
  name: string,
  path: string,
  pageId: string | null,
  extra: Record<string, unknown> = {},
) => ({
  id,
  name,
  path,
  pageId,
  children: [],
  lazyLoad: false,
  guards: [],
  redirectTo: null,
  icon: '',
  ...extra,
});

/** Saves the sample (with the service addresses pointed at the stubs) and visits `path`. */
function open(path: string, edit: (app: SampleApp) => void = () => undefined) {
  cy.readFile(SAMPLE).then((file: { app: SampleApp }) => {
    const app = file.app;
    app.environments[0].variables = [
      { id: 'v1', key: 'account_service_url', value: ACC },
      { id: 'v2', key: 'transaction_service_url', value: TX },
    ];
    edit(app);
    cy.visit(path, {
      onBeforeLoad(win) {
        win.localStorage.setItem('noetic-apps', JSON.stringify([app]));
        win.localStorage.setItem('noetic-app-active-id', app.id);
      },
    });
  });
}

const withRoutes = (app: SampleApp) => {
  app.routes = [
    route('r-acc', 'Accounts', 'accounts', 'p-accounts', {
      icon: 'lucideUsersRound',
    }),
    route('r-money', 'Money', 'money', null, {
      icon: 'lucideArrowLeftRight',
      children: [
        route('r-dep', 'Deposit', 'deposit', 'p-deposit'),
        route('r-tr', 'Transfer', 'transfer', 'p-transfer'),
      ],
    }),
    route('r-tx', 'Transactions', 'transactions', 'p-transactions', {
      icon: 'lucideWallet',
    }),
    route('r-old', 'Old', 'old-accounts', null, { redirectTo: 'accounts' }),
    route('r-vip', 'VIP', 'vip', 'p-accounts', {
      guards: [{ id: 'g', type: 'auth', redirectTo: 'transactions' }],
    }),
  ];
};

describe('Run route', () => {
  beforeEach(() => stub());

  describe('from the builder', () => {
    it('opens the running app in a new tab from the Run button', () => {
      open('/pages');
      cy.window().then(win => cy.stub(win, 'open').as('open'));

      cy.get('[data-cy=run-app]').click();

      cy.get('@open').should(
        'have.been.calledWith',
        '/run/banking-console',
        '_blank',
        'noopener',
      );
    });
  });

  describe('running an app', () => {
    it('shows the app full screen, with no builder around it', () => {
      open('/run/banking-console');

      cy.get('[data-cy=run-shell]').should('be.visible');
      cy.get('[data-cy=run-app-name]').should('contain', 'Banking console');
      cy.get('[data-cy=sidebar]').should('not.exist'); // the builder's own sidebar
      cy.get('[data-cy=add-row]').should('not.exist');
      cy.get('[data-cy=undo-app]').should('not.exist');
      cy.get('[data-cy=export-app]').should('not.exist');
    });

    it('shows the home page with its data, from the real endpoint stubs', () => {
      open('/run/banking-console');

      cy.get('app-table-preview tbody tr').should('have.length', 2);
      cy.contains('app-table-preview tr', 'Alice Johnson').should(
        'contain',
        'acc-1',
      );
      cy.wait('@accounts');
    });

    it('lists the app’s pages in the sidebar when it has no routes', () => {
      open('/run/banking-console');

      cy.get('[data-cy=run-sidebar]').within(() => {
        for (const name of [
          'Accounts',
          'New account',
          'Deposit',
          'Transfer',
          'Transactions',
        ]) {
          cy.contains('a', name).should('exist');
        }
      });
    });

    it('opens a page from the sidebar and changes the address', () => {
      open('/run/banking-console');

      cy.get('[data-cy=run-sidebar]').contains('a', 'Deposit').click();

      cy.location('pathname').should('eq', '/run/banking-console/deposit');
      cy.get('[data-cy=run-page]').should('contain', 'Deposit');
      cy.get('[data-cy=run-breadcrumb]').should('contain', 'Deposit');
    });

    it('opens a deep link directly, and survives a reload', () => {
      open('/run/banking-console/transfer');

      cy.get('[data-cy=run-page]').should('contain', 'From account ID');
      cy.reload();
      cy.get('[data-cy=run-page]').should('contain', 'From account ID');
    });

    it('works with the browser’s back button', () => {
      open('/run/banking-console');
      cy.get('[data-cy=run-sidebar]').contains('a', 'Deposit').click();
      cy.get('[data-cy=run-sidebar]').contains('a', 'Transfer').click();

      cy.go('back');

      cy.location('pathname').should('eq', '/run/banking-console/deposit');
      cy.get('[data-cy=run-page]').should('contain', 'Deposit');
    });

    it('titles the tab with the page and the app', () => {
      open('/run/banking-console/transactions');

      cy.title().should('eq', 'Transactions · Banking console');
    });

    it('says the page was not found, with a way home', () => {
      open('/run/banking-console/nowhere');

      cy.get('[data-cy=run-not-found]').should('contain', 'Page not found');
      cy.get('[data-cy=run-not-found] a').click();
      cy.get('app-table-preview').should('exist');
    });

    it('says when no saved app has that address', () => {
      open('/run/not-an-app');

      cy.get('[data-cy=run-error]').should('contain', 'not-an-app');
    });

    it('can be switched to the dark theme', () => {
      open('/run/banking-console');

      cy.get('[data-cy=theme-toggle]').click();
      cy.get('[data-cy=theme-dark]').click();

      cy.get('html').should('have.class', 'dark');
    });

    it('leaves the saved app exactly as it was', () => {
      open('/run/banking-console');
      // read once the app is on screen, after the builder has settled its storage
      cy.get('app-table-preview').should('exist');
      cy.window().then(win => {
        const before = win.localStorage.getItem('noetic-apps');
        cy.get('[data-cy=run-sidebar]').contains('a', 'Transfer').click();
        cy.get('#f-from').type('acc-1');
        cy.window().then(w =>
          expect(w.localStorage.getItem('noetic-apps')).to.eq(before),
        );
      });
    });
  });

  describe('running a form', () => {
    it('checks the required fields, sends the request and moves on by address', () => {
      let body: unknown;
      cy.intercept(
        { method: 'POST', url: /\/bank-acc\/api\/accounts$/ },
        req => {
          body = req.body;
          req.reply({ accountId: 'acc-3', ownerName: 'Cy', balance: 10 });
        },
      ).as('create');
      open('/run/banking-console/new-account');

      cy.get('app-form-preview').contains('button', 'Create account').click();
      cy.get('[data-cy=field-error-ownerName]').should(
        'contain',
        'Owner name is required.',
      );

      cy.get('#f-owner').type('Cy');
      cy.get('#f-initial').type('10');
      cy.get('app-form-preview').contains('button', 'Create account').click();

      cy.wait('@create');
      cy.contains('Account created').should('be.visible');
      // the workflow's navigate step went to the Accounts page, by URL
      cy.location('pathname').should('eq', '/run/banking-console/');
      cy.get('app-table-preview').should('exist');
      cy.then(() =>
        expect(body).to.deep.eq({ ownerName: 'Cy', initialBalance: 10 }),
      );
    });

    it('runs a row action with the clicked row', () => {
      cy.intercept(
        { method: 'GET', url: /\/bank-acc\/api\/accounts\/[^/]+\/balance$/ },
        req => {
          req.reply({ balance: 999 });
        },
      ).as('balance');
      open('/run/banking-console');

      cy.contains('app-table-preview tr', 'Bob Smith')
        .find('[data-cy^=row-action-]')
        .click();

      cy.wait('@balance')
        .its('request.url')
        .should('contain', '/accounts/acc-2/balance');
      cy.contains('Account acc-2: 999').should('be.visible');
    });
  });

  describe('with routes', () => {
    beforeEach(() => open('/run/banking-console', withRoutes));

    it('builds the sidebar from the route tree, with icons', () => {
      cy.get('[data-cy=nav-r-acc] ng-icon').should('exist');
      cy.get('[data-cy=nav-r-tx] ng-icon').should('exist');
      cy.get('[data-cy=nav-r-money]').should(
        'have.attr',
        'aria-expanded',
        'false',
      );
    });

    it('opens and closes a group', () => {
      cy.get('[data-cy=nav-r-dep]').should('not.exist');

      cy.get('[data-cy=nav-r-money]').click();
      cy.get('[data-cy=nav-r-dep]').should('be.visible');
      cy.get('[data-cy=nav-r-money]').click();

      cy.get('[data-cy=nav-r-dep]').should('not.exist');
    });

    it('uses the route’s path and shows its trail', () => {
      cy.get('[data-cy=nav-r-money]').click();
      cy.get('[data-cy=nav-r-tr]').click();

      cy.location('pathname').should(
        'eq',
        '/run/banking-console/money/transfer',
      );
      cy.get('[data-cy=run-breadcrumb]')
        .should('contain', 'Money')
        .and('contain', 'Transfer');
      cy.get('[data-cy=nav-r-tr]').should('have.attr', 'aria-current', 'page');
    });

    it('follows a route’s redirect', () => {
      cy.visit('/run/banking-console/old-accounts');

      cy.location('pathname').should('eq', '/run/banking-console/accounts');
      cy.get('app-table-preview').should('exist');
    });

    it('sends a signed-out visitor away from a guarded route', () => {
      cy.visit('/run/banking-console/vip');

      cy.location('pathname').should('eq', '/run/banking-console/transactions');
    });

    it('does not show a group on its own', () => {
      cy.visit('/run/banking-console/money');

      cy.get('[data-cy=run-not-found]').should('exist');
    });
  });

  describe('config.json', () => {
    it('points the app at other services without rebuilding', () => {
      cy.intercept('/config.json', {
        body: { environment: { account_service_url: `${ACC}-prod` } },
      });
      cy.intercept(
        { method: 'GET', url: /\/bank-acc-prod\/api\/accounts$/ },
        { body: [accounts[1]] },
      ).as('prod');
      open('/run/banking-console');

      cy.wait('@prod');
      cy.get('app-table-preview tbody tr').should('have.length', 1);
      cy.contains('Bob Smith').should('exist');
    });

    it('supplies a credential that is never in the app file', () => {
      cy.intercept('/config.json', {
        body: { credentials: { 'ep-accounts': 'tok-from-config' } },
      });
      cy.intercept(
        { method: 'GET', url: /\/bank-acc\/api\/accounts$/ },
        req => {
          expect(req.headers.authorization).to.eq('Bearer tok-from-config');
          req.reply({ body: accounts });
        },
      ).as('authed');
      open('/run/banking-console', app => {
        const endpoint = app.apis.find(a => a.id === 'ep-accounts')!;
        endpoint.authScheme = 'bearer';
        endpoint.authValue = 'tok-from-the-file';
      });

      cy.wait('@authed');
      cy.get('app-table-preview tbody tr').should('have.length', 2);
    });

    it('lets a signed-in config open guarded routes', () => {
      cy.intercept('/config.json', { body: { signedIn: true } });
      open('/run/banking-console/vip', withRoutes);

      cy.location('pathname').should('eq', '/run/banking-console/vip');
      cy.get('app-table-preview').should('exist');
    });

    it('stops with an explanation when the config is wrong', () => {
      cy.intercept('/config.json', { body: { environment: { a: 5 } } });
      open('/run/banking-console');

      cy.get('[data-cy=run-error-message]').should(
        'contain',
        'config.json is not valid',
      );
    });
  });
});
