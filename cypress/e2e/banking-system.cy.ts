// The Banking System sample (docs/examples/banking-system.noetic.json) rebuilt
// from Khumozin/banking-system-ui, running in the run route against stubs of
// the banking-services routes. This is the parity check for the data-driven
// features: toolbar, formats, badges, filters, dialogs with context, options
// from an API, copy, auto refresh, empty state.

const SAMPLE = 'docs/examples/banking-system.noetic.json';
const ACC = 'http://localhost:4200/bank-acc';
const TX = 'http://localhost:4200/bank-tx';

interface Account {
  accountId: string;
  ownerName: string;
  initialBalance: number;
  balance: number;
  createdAt: string;
}
interface Tx {
  transactionId: string;
  transactionType: 'DEPOSIT' | 'TRANSFER';
  sourceAccountId?: string;
  destinationAccountId?: string;
  amount: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  createdAt: string;
}
interface SampleApp {
  id: string;
  environments: { variables: { id: string; key: string; value: string }[] }[];
}

const accounts = (): Account[] => [
  {
    accountId: 'acc-1',
    ownerName: 'Alice Johnson',
    initialBalance: 1000,
    balance: 1250.5,
    createdAt: '2026-01-05T10:00:00Z',
  },
  {
    accountId: 'acc-2',
    ownerName: 'Bob Smith',
    initialBalance: 500,
    balance: 500,
    createdAt: '2026-01-06T10:00:00Z',
  },
];
const txs = (): Tx[] => [
  {
    transactionId: 'tx-1',
    transactionType: 'DEPOSIT',
    destinationAccountId: 'acc-1',
    amount: 250.5,
    status: 'COMPLETED',
    createdAt: '2026-01-07T10:00:00Z',
  },
  {
    transactionId: 'tx-2',
    transactionType: 'TRANSFER',
    sourceAccountId: 'acc-1',
    destinationAccountId: 'acc-2',
    amount: 100,
    status: 'PENDING',
    createdAt: '2026-01-08T10:00:00Z',
  },
  {
    transactionId: 'tx-3',
    transactionType: 'TRANSFER',
    sourceAccountId: 'acc-2',
    destinationAccountId: 'acc-1',
    amount: 900,
    status: 'FAILED',
    createdAt: '2026-01-09T10:00:00Z',
  },
];

interface Services {
  accounts: Account[];
  txs: Tx[];
  requests: { method: string; url: string; body: unknown }[];
  /** When set, the next create/deposit/transfer is refused with this message. */
  refuse: string | null;
  listCalls: number;
}

function stubServices(): Services {
  const state: Services = {
    accounts: accounts(),
    txs: txs(),
    requests: [],
    refuse: null,
    listCalls: 0,
  };
  const log = (req: { method: string; url: string; body: unknown }) =>
    state.requests.push({ method: req.method, url: req.url, body: req.body });

  cy.intercept({ method: 'GET', url: /\/bank-acc\/api\/accounts$/ }, req => {
    log(req);
    req.reply(state.accounts);
  });
  cy.intercept(
    { method: 'GET', url: /\/bank-acc\/api\/accounts\/[^/]+$/ },
    req => {
      log(req);
      req.reply(
        state.accounts.find(a => a.accountId === req.url.split('/').at(-1)),
      );
    },
  );
  cy.intercept({ method: 'POST', url: /\/bank-acc\/api\/accounts$/ }, req => {
    log(req);
    if (state.refuse)
      return req.reply({ statusCode: 400, body: { message: state.refuse } });
    const account: Account = {
      accountId: `acc-${state.accounts.length + 1}`,
      ownerName: req.body.ownerName,
      initialBalance: req.body.initialBalance,
      balance: req.body.initialBalance,
      createdAt: '2026-02-01T10:00:00Z',
    };
    state.accounts.push(account);
    req.reply(account);
  });
  cy.intercept(
    { method: 'GET', url: /\/bank-tx\/api\/transactions(\?.*)?$/ },
    req => {
      log(req);
      state.listCalls++;
      req.reply(state.txs);
    },
  );
  cy.intercept(
    { method: 'GET', url: /\/bank-tx\/api\/transactions\/account\/[^/]+$/ },
    req => {
      log(req);
      const id = req.url.split('/').at(-1);
      req.reply(
        state.txs.filter(
          t => t.sourceAccountId === id || t.destinationAccountId === id,
        ),
      );
    },
  );
  for (const type of ['deposit', 'transfer'] as const) {
    cy.intercept(
      { method: 'POST', url: new RegExp(`/bank-tx/api/transactions/${type}$`) },
      req => {
        log(req);
        if (state.refuse)
          return req.reply({
            statusCode: 400,
            body: { message: state.refuse },
          });
        const tx: Tx = {
          transactionId: `tx-${state.txs.length + 1}`,
          transactionType: type.toUpperCase() as Tx['transactionType'],
          ...req.body,
          status: 'PENDING',
          createdAt: '2026-02-02T10:00:00Z',
        };
        state.txs.push(tx);
        req.reply(tx);
      },
    );
  }
  for (const action of ['complete', 'fail'] as const) {
    cy.intercept(
      {
        method: 'PATCH',
        url: new RegExp(`/bank-tx/api/transactions/[^/]+/${action}$`),
      },
      req => {
        log(req);
        const tx = state.txs.find(
          t => t.transactionId === req.url.split('/').at(-2),
        )!;
        tx.status = action === 'complete' ? 'COMPLETED' : 'FAILED';
        req.reply(tx);
      },
    );
  }
  return state;
}

function open(path = '/run/banking-system') {
  cy.readFile(SAMPLE).then((file: { app: SampleApp }) => {
    const app = file.app;
    app.environments[0].variables = [
      { id: 'v1', key: 'account_service_url', value: ACC },
      { id: 'v2', key: 'transaction_service_url', value: TX },
    ];
    cy.visit(path, {
      onBeforeLoad(win) {
        win.localStorage.setItem('noetic-apps', JSON.stringify([app]));
        win.localStorage.setItem('noetic-app-active-id', app.id);
      },
    });
  });
}

const rows = () => cy.get('app-table-preview tbody tr');
const row = (text: string) => cy.contains('app-table-preview tbody tr', text);
const dialog = () => cy.get('[role=dialog]');
const menu = () => cy.get('[role=menu]');

describe('Banking System (parity with banking-system-ui)', () => {
  let services: Services;
  beforeEach(() => {
    services = stubServices();
  });

  describe('the sample file', () => {
    it('imports through the Import dialog without dangling references', () => {
      cy.visit('/pages');
      cy.readFile(SAMPLE).then(file => {
        cy.get('[data-cy=import-app]').click();
        cy.get('[data-cy=import-json]')
          .invoke('val', JSON.stringify(file))
          .trigger('input');
      });

      cy.get('[data-cy=import-preview]').should('contain', 'Banking System');
      cy.get('[data-cy=import-issues]').should('not.exist');
      cy.get('[data-cy=import-confirm]').click();

      cy.contains('Imported "Banking System"').should('be.visible');
    });
  });

  describe('the shell', () => {
    beforeEach(() => open());

    it('has a sidebar with the three sections and their icons', () => {
      cy.get('[data-cy=run-app-name]').should('contain', 'Banking System');
      for (const id of ['r-acc', 'r-tx', 'r-not']) {
        cy.get(`[data-cy=nav-${id}] ng-icon`).should('exist');
      }
      cy.get('[data-cy=nav-r-acc]').should('have.attr', 'aria-current', 'page');
    });

    it('opens Accounts first, with a breadcrumb', () => {
      cy.get('app-table-preview').should('exist');
      cy.get('[data-cy=run-breadcrumb]').should('contain', 'Banking System');
    });

    it('moves between sections by address', () => {
      cy.get('[data-cy=nav-r-tx]').click();

      cy.location('pathname').should('eq', '/run/banking-system/transactions');
      cy.title().should('eq', 'Transactions · Banking System');
    });

    it('switches theme', () => {
      cy.get('[data-cy=theme-toggle]').click();
      cy.get('[data-cy=theme-dark]').click();

      cy.get('html').should('have.class', 'dark');
    });
  });

  describe('accounts table', () => {
    beforeEach(() => open());

    it('lists accounts with money in rand and a readable date', () => {
      rows().should('have.length', 2);
      row('Alice Johnson').should('contain', 'acc-1');
      row('Alice Johnson')
        .invoke('text')
        .should('match', /R\s?1[\s ,]?250[,.]50/);
      row('Alice Johnson').should('contain', '2026');
    });

    it('filters by search', () => {
      cy.get('[data-cy=table-search]').type('bob');

      rows().should('have.length', 1);
      row('Bob Smith').should('exist');
    });

    it('says how many rows there are', () => {
      cy.get('[data-cy=table-row-count]').should('contain', '2 of 2 rows');
      cy.get('[data-cy=table-search]').type('alice');
      cy.get('[data-cy=table-row-count]').should('contain', '1 of 2 rows');
    });

    it('hides and shows columns from the Columns menu', () => {
      cy.get('[data-cy=table-columns]').click();
      cy.get('[data-cy=table-column-toggle-c-createdAt]').click();

      cy.get('app-table-preview thead').should('not.contain', 'Created At');
      cy.get('app-table-preview thead').should('contain', 'Owner Name');
    });

    it('selects rows and counts them', () => {
      cy.get('[data-cy=table-selected-count]').should(
        'contain',
        '0 of 2 rows selected',
      );

      cy.get('[data-cy=table-select-row]')
        .first()
        .find('[role=checkbox]')
        .click();
      cy.get('[data-cy=table-selected-count]').should(
        'contain',
        '1 of 2 rows selected',
      );

      cy.get('[data-cy=table-select-all]').find('[role=checkbox]').click();
      cy.get('[data-cy=table-selected-count]').should(
        'contain',
        '2 of 2 rows selected',
      );
    });

    it('has a rows-per-page choice and first/last page buttons', () => {
      cy.get('[data-cy=table-page-size]').should('exist');
      cy.get('[data-cy=table-first-page]').should('exist');
      cy.get('[data-cy=table-last-page]').should('exist');
    });

    it('copies an account id from the cell', () => {
      cy.window().then(win =>
        cy.stub(win.navigator.clipboard, 'writeText').resolves().as('copy'),
      );

      cy.get('[data-cy=table-copy]').first().click();

      cy.get('@copy').should('have.been.calledWith', 'acc-1');
      cy.contains('Copied to clipboard').should('be.visible');
    });

    it('loads again when the window is focused', () => {
      cy.get('app-table-preview tbody tr').should('have.length', 2);
      cy.then(() => {
        services.accounts.push({
          accountId: 'acc-9',
          ownerName: 'Cy New',
          initialBalance: 1,
          balance: 1,
          createdAt: '2026-02-03T10:00:00Z',
        });
      });

      cy.window().then(win => win.dispatchEvent(new Event('focus')));

      row('Cy New').should('exist');
    });
  });

  describe('Add New account', () => {
    beforeEach(() => {
      open();
      cy.get('[data-cy=toolbar-action-ta-add]').click();
    });

    it('opens a dialog with a title and description', () => {
      dialog()
        .should('contain', 'Add Account')
        .and('contain', 'Create a new bank account');
      dialog().find('#f-owner').should('exist');
    });

    it('stays open and says what is missing when the form is empty', () => {
      dialog().contains('button', 'Create').click();

      cy.get('[data-cy=field-error-ownerName]').should(
        'contain',
        'Owner Name is required.',
      );
      cy.get('[data-cy=field-error-initialBalance]').should('exist');
      dialog().should('exist');
      cy.then(() =>
        expect(services.requests.some(r => r.method === 'POST')).to.eq(false),
      );
    });

    it('creates the account, closes, refreshes the list and clears the form', () => {
      dialog().find('#f-owner').type('Cy Jones');
      dialog().find('#f-initial').type('750.25');
      dialog().contains('button', 'Create').click();

      cy.contains('Account created').should('be.visible');
      cy.get('[role=dialog]').should('not.exist');
      row('Cy Jones').should('exist');
      cy.then(() => {
        const post = services.requests.find(r => r.method === 'POST')!;
        expect(post.body).to.deep.eq({
          ownerName: 'Cy Jones',
          initialBalance: 750.25,
        });
      });

      cy.get('[data-cy=toolbar-action-ta-add]').click();
      dialog().find('#f-owner').should('have.value', '');
    });

    it('stays open and shows the server’s message when the account is refused', () => {
      services.refuse = 'Owner name already exists';
      dialog().find('#f-owner').type('Alice Johnson');
      dialog().find('#f-initial').type('10');
      dialog().contains('button', 'Create').click();

      cy.contains('Create account failed').should('be.visible');
      cy.contains('Owner name already exists').should('be.visible');
      dialog().should('exist');
    });

    it('can be cancelled', () => {
      dialog().contains('button', 'Cancel').click();

      cy.get('[role=dialog]').should('not.exist');
    });
  });

  describe('account details (a dialog opened for a row)', () => {
    beforeEach(() => {
      open();
      row('Alice Johnson').find('[data-cy=row-actions-menu]').click();
    });

    it('has View and Copy ID in a row menu, with icons', () => {
      menu().find('[data-cy=row-action-ra-view] ng-icon').should('exist');
      menu().should('contain', 'Copy ID');
    });

    it('shows this account’s details, with the balance loaded for it', () => {
      menu().find('[data-cy=row-action-ra-view]').click();

      dialog().should('contain', 'Account Details');
      dialog().find('dd').eq(0).should('contain', 'acc-1');
      dialog().find('dd').eq(1).should('contain', 'Alice Johnson');
      dialog()
        .find('dd')
        .eq(3)
        .invoke('text')
        .should('match', /R\s?1[\s\u00a0,]?250[,.]50/);
      dialog().find('dd').eq(2).should('contain', '2026');
      cy.then(() =>
        expect(
          services.requests.some(r => r.url.endsWith('/accounts/acc-1')),
        ).to.eq(true),
      );
    });

    it('lists only this account’s transactions, as badges', () => {
      menu().find('[data-cy=row-action-ra-view]').click();

      dialog().find('app-table-preview tbody tr').should('have.length', 3);
      dialog()
        .find('[data-cy=table-badge]')
        .should('contain', 'COMPLETED')
        .and('contain', 'PENDING');
      cy.then(() =>
        expect(
          services.requests.some(r =>
            r.url.endsWith('/transactions/account/acc-1'),
          ),
        ).to.eq(true),
      );
    });

    it('shows another row’s details when opened for that row', () => {
      cy.get('body').type('{esc}');
      cy.get('[role=menu]').should('not.exist');
      row('Bob Smith').find('[data-cy=row-actions-menu]').click();
      menu().find('[data-cy=row-action-ra-view]').click();

      dialog().find('dd').eq(1).should('contain', 'Bob Smith');
      dialog().find('app-table-preview tbody tr').should('have.length', 2);
      cy.then(() =>
        expect(
          services.requests.some(r =>
            r.url.endsWith('/transactions/account/acc-2'),
          ),
        ).to.eq(true),
      );
    });

    it('shows the balance as a figure, in rand, for screen readers too', () => {
      menu().find('[data-cy=row-action-ra-view]').click();

      dialog()
        .find('[data-cy=number-final]')
        .invoke('text')
        .should('match', /R\s?1[\s\u00a0,]?250[,.]50/);
      dialog()
        .find('[data-cy=number-shown]')
        .should('have.attr', 'aria-hidden', 'true');
    });

    it('closes from its Close action', () => {
      menu().find('[data-cy=row-action-ra-view]').click();
      dialog().contains('button', 'Close').click();

      cy.get('[role=dialog]').should('not.exist');
    });

    it('copies the account id from the row menu', () => {
      cy.window().then(win =>
        cy.stub(win.navigator.clipboard, 'writeText').resolves().as('copy'),
      );

      menu().find('[data-cy=row-action-ra-copy]').click();

      cy.get('@copy').should('have.been.calledWith', 'acc-1');
    });
  });

  describe('transactions', () => {
    beforeEach(() => open('/run/banking-system/transactions'));

    it('lists them with money in rand and status and type badges with icons', () => {
      rows().should('have.length', 3);
      row('tx-1')
        .find('[data-cy=table-badge]')
        .first()
        .should('contain', 'DEPOSIT')
        .find('ng-icon')
        .should('exist');
      row('tx-1')
        .find('[data-cy=table-badge]')
        .last()
        .should('contain', 'COMPLETED')
        .and('have.class', 'text-success');
      row('tx-3')
        .find('[data-cy=table-badge]')
        .last()
        .should('have.class', 'text-destructive');
      row('tx-2')
        .find('[data-cy=table-badge]')
        .last()
        .should('have.class', 'text-warning');
    });

    it('filters by status, with several values at once', () => {
      cy.get('[data-cy=table-facet-f-status]').click();
      cy.get('[data-cy=table-facet-option-COMPLETED]').click();
      rows().should('have.length', 1);

      cy.get('[data-cy=table-facet-option-FAILED]').click();
      rows().should('have.length', 2);
      cy.get('[data-cy=table-facet-count-f-status]').should('contain', '2');
    });

    it('shows how many rows each status has in the filter menu', () => {
      cy.get('[data-cy=table-facet-f-status]').click();

      for (const status of ['COMPLETED', 'PENDING', 'FAILED']) {
        cy.get(`[data-cy=table-facet-option-count-${status}]`)
          .invoke('text')
          .should('match', /^\s*1\s*$/);
      }
    });

    it('filters by type and resets everything', () => {
      cy.get('[data-cy=table-facet-f-type]').click();
      cy.get('[data-cy=table-facet-option-TRANSFER]').click();
      rows().should('have.length', 2);

      cy.get('[data-cy=table-reset-filters]').click();
      rows().should('have.length', 3);
    });

    it('completes a transaction from the row menu and shows the new status', () => {
      row('tx-2').find('[data-cy=row-actions-menu]').click();
      menu().find('[data-cy=row-action-ra-complete]').click();

      cy.contains('tx-2 is now COMPLETED').should('be.visible');
      row('tx-2')
        .find('[data-cy=table-badge]')
        .last()
        .should('contain', 'COMPLETED');
    });

    it('fails a transaction', () => {
      row('tx-2').find('[data-cy=row-actions-menu]').click();
      menu().find('[data-cy=row-action-ra-fail]').click();

      cy.contains('tx-2 is now FAILED').should('be.visible');
    });

    it('refreshes by itself so statuses update without a click', () => {
      cy.clock(undefined, ['setInterval', 'clearInterval']);
      open('/run/banking-system/transactions');
      cy.get('app-table-preview tbody tr').should('have.length', 3);
      cy.then(() => {
        services.txs[1].status = 'COMPLETED';
      });

      cy.tick(10_000);

      row('tx-2')
        .find('[data-cy=table-badge]')
        .last()
        .should('contain', 'COMPLETED');
    });
  });

  describe('New Deposit', () => {
    beforeEach(() => {
      open('/run/banking-system/transactions');
      cy.get('[data-cy=toolbar-action-ta-deposit]').click();
    });

    it('offers the accounts by owner name, loaded from the API', () => {
      dialog().find('#f-dep-acc').click();

      cy.get('hlm-select-item')
        .should('have.length', 2)
        .and('contain', 'Alice Johnson');
    });

    it('sends the chosen account id and a numeric amount', () => {
      dialog().find('#f-dep-acc').click();
      cy.contains('hlm-select-item', 'Bob Smith').click();
      dialog().find('#f-dep-amount').type('200.5');
      dialog().contains('button', 'Deposit').click();

      cy.contains('Deposit created').should('be.visible');
      cy.get('[role=dialog]').should('not.exist');
      cy.then(() => {
        const post = services.requests.find(r => r.url.endsWith('/deposit'))!;
        expect(post.body).to.deep.eq({
          destinationAccountId: 'acc-2',
          amount: 200.5,
        });
      });
      row('tx-4').should('exist');
    });

    it('wants an account and an amount', () => {
      dialog().contains('button', 'Deposit').click();

      cy.get('[data-cy=field-error-destinationAccountId]').should('exist');
      cy.get('[data-cy=field-error-amount]').should('exist');
    });
  });

  describe('New Transfer', () => {
    beforeEach(() => {
      open('/run/banking-system/transactions');
      cy.get('[data-cy=toolbar-action-ta-transfer]').click();
    });

    function fill(amount: string) {
      dialog().find('#f-src').click();
      cy.contains('hlm-select-item', 'Alice Johnson').click();
      dialog().find('#f-dst').click();
      cy.contains('hlm-select-item', 'Bob Smith').click();
      dialog().find('#f-tr-amount').type(amount);
    }

    it('sends both accounts and a numeric amount', () => {
      fill('50');
      dialog().contains('button', 'Transfer').click();

      cy.contains('Transfer created').should('be.visible');
      cy.then(() => {
        const post = services.requests.find(r => r.url.endsWith('/transfer'))!;
        expect(post.body).to.deep.eq({
          sourceAccountId: 'acc-1',
          destinationAccountId: 'acc-2',
          amount: 50,
        });
      });
    });

    it('stays open and shows why when the transfer is refused', () => {
      services.refuse = 'Insufficient funds';
      fill('5000');
      dialog().contains('button', 'Transfer').click();

      cy.contains('Create transfer failed').should('be.visible');
      cy.contains('Insufficient funds').should('be.visible');
      dialog().should('exist');
    });
  });

  describe('notifications', () => {
    beforeEach(() => open('/run/banking-system/notifications'));

    it('shows an empty state with an icon, text and a Refresh button', () => {
      cy.contains('h3', 'No notifications').should('be.visible');
      cy.contains("You're all caught up").should('be.visible');
      cy.get('[data-cy=empty-state-action]').should('contain', 'Refresh');
    });

    it('answers the Refresh button', () => {
      cy.get('[data-cy=empty-state-action]').click();

      cy.contains('No new notifications').should('be.visible');
    });
  });

  describe('when a service is down', () => {
    it('shows an error with Refresh, then recovers', () => {
      cy.intercept(
        { method: 'GET', url: /\/bank-acc\/api\/accounts$/ },
        { statusCode: 503, body: { message: 'Accounts service unavailable' } },
      );
      open();

      cy.get('[data-cy=table-error]').should(
        'contain',
        'Accounts service unavailable',
      );

      stubServices();
      cy.get('[data-cy=table-refresh]').click();
      rows().should('have.length', 2);
    });
  });
});
