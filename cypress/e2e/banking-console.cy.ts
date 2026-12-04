// The acceptance test for "noetic can build complex apps": the sample Banking
// console (docs/examples/banking-console.noetic.json) running against stubs of
// the banking-services routes. No backend is needed.

const SAMPLE = 'docs/examples/banking-console.noetic.json';

interface Account {
  accountId: string;
  ownerName: string;
  initialBalance: number;
  balance: number;
  createdAt: string;
}
interface Transaction {
  transactionId: string;
  transactionType: string;
  sourceAccountId?: string;
  destinationAccountId?: string;
  amount: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
}

interface SampleApp {
  id: string;
  environments: { variables: { key: string; value: string }[] }[];
  workflows: { id: string; steps: { id: string; delayMs: number | null }[] }[];
}

/** A tiny in-memory version of the two services. */
function stubServices(
  initial: { accounts?: Account[]; transactions?: Transaction[] } = {},
) {
  const state = {
    accounts: initial.accounts ?? [],
    transactions: initial.transactions ?? [],
    polls: 0,
    settle: true,
    requests: [] as { method: string; url: string; body: unknown }[],
  };
  const log = (req: { method: string; url: string; body: unknown }) =>
    state.requests.push({ method: req.method, url: req.url, body: req.body });

  cy.intercept({ method: 'GET', url: /\/bank-acc\/api\/accounts$/ }, req => {
    log(req);
    req.reply(state.accounts);
  });
  cy.intercept({ method: 'POST', url: /\/bank-acc\/api\/accounts$/ }, req => {
    log(req);
    const account: Account = {
      accountId: `acc-${state.accounts.length + 1}`,
      ownerName: req.body.ownerName,
      initialBalance: req.body.initialBalance,
      balance: req.body.initialBalance,
      createdAt: '2026-01-01T00:00:00Z',
    };
    state.accounts.push(account);
    req.reply(account);
  });
  cy.intercept(
    { method: 'GET', url: /\/bank-acc\/api\/accounts\/[^/]+\/balance$/ },
    req => {
      log(req);
      const id = req.url.split('/').at(-2);
      const account = state.accounts.find(a => a.accountId === id);
      req.reply({ accountId: id, balance: account?.balance ?? 0 });
    },
  );
  cy.intercept(
    { method: 'GET', url: /\/bank-tx\/api\/transactions(\?.*)?$/ },
    req => {
      log(req);
      req.reply(state.transactions);
    },
  );
  cy.intercept(
    { method: 'GET', url: /\/bank-tx\/api\/transactions\/[^/?]+$/ },
    req => {
      log(req);
      const id = req.url.split('/').at(-1);
      const tx = state.transactions.find(t => t.transactionId === id)!;
      state.polls++;
      // the Kafka consumer settles it a couple of polls after the request
      if (state.settle && state.polls >= 3 && tx.status === 'PENDING') {
        const source = state.accounts.find(
          a => a.accountId === tx.sourceAccountId,
        );
        tx.status =
          source && source.balance < tx.amount ? 'FAILED' : 'COMPLETED';
      }
      req.reply(tx);
    },
  );
  const create = (type: 'deposit' | 'transfer') =>
    cy.intercept(
      { method: 'POST', url: new RegExp(`/bank-tx/api/transactions/${type}$`) },
      req => {
        log(req);
        const tx: Transaction = {
          transactionId: `tx-${state.transactions.length + 1}`,
          transactionType: type.toUpperCase(),
          ...req.body,
          status: 'PENDING',
        };
        state.transactions.push(tx);
        state.polls = 0;
        req.reply(tx);
      },
    );
  create('deposit');
  create('transfer');
  for (const action of ['complete', 'fail'] as const) {
    cy.intercept(
      {
        method: 'PATCH',
        url: new RegExp(`/bank-tx/api/transactions/[^/]+/${action}$`),
      },
      req => {
        log(req);
        const id = req.url.split('/').at(-2);
        const tx = state.transactions.find(t => t.transactionId === id)!;
        tx.status = action === 'complete' ? 'COMPLETED' : 'FAILED';
        req.reply(tx);
      },
    );
  }
  return state;
}

/** Seeds the sample app, with the two service addresses pointed at same-origin stubs. */
function openSample(path = '/builder') {
  cy.readFile(SAMPLE).then((file: { app: SampleApp }) => {
    const app = file.app;
    app.environments[0].variables = [
      { key: 'account_service_url', value: 'http://localhost:4200/bank-acc' },
      {
        key: 'transaction_service_url',
        value: 'http://localhost:4200/bank-tx',
      },
    ].map((v, i) => ({ id: `v${i}`, ...v })) as never;
    // poll quickly so the test does not wait
    const poll = app.workflows
      .find(w => w.id === 'wf-transfer')!
      .steps.find(s => s.id === 's-poll')!;
    poll.delayMs = 150;

    cy.visit(path, {
      onBeforeLoad(win) {
        win.localStorage.setItem('noetic-apps', JSON.stringify([app]));
        win.localStorage.setItem('noetic-app-active-id', app.id);
      },
    });
  });
}

function openPage(name: string) {
  cy.contains('button', 'Pages').click();
  cy.contains('[hlmItemTitle]', name).click();
}

function preview() {
  cy.get('[aria-label=Preview]').click();
}

const row = (text: string) => cy.contains('app-table-preview tbody tr', text);

describe('Banking console (sample app)', () => {
  describe('importing the sample', () => {
    it('imports through the Import dialog without dangling references', () => {
      cy.visit('/pages');
      cy.readFile(SAMPLE).then(file => {
        cy.get('[data-cy=import-app]').click();
        cy.get('[data-cy=import-json]')
          .invoke('val', JSON.stringify(file))
          .trigger('input');
      });

      cy.get('[data-cy=import-preview]').should('contain', 'Banking console');
      cy.get('[data-cy=import-issues]').should('not.exist');
      cy.get('[data-cy=import-confirm]').click();

      cy.contains('Imported "Banking console"').should('be.visible');
    });

    it('brings its endpoints, workflows and environment along', () => {
      stubServices();
      openSample('/apis');

      cy.get('[data-cy^=api-item-]').should('have.length', 9);
      cy.contains('[data-cy^=api-item-]', 'Create transfer').should(
        'contain',
        'POST',
      );
      cy.get('[data-cy=environment-select]').should('contain', 'Local');
    });
  });

  describe('accounts', () => {
    it('lists the accounts the service returns', () => {
      stubServices({
        accounts: [
          {
            accountId: 'acc-1',
            ownerName: 'Alice Johnson',
            initialBalance: 1000,
            balance: 1200,
            createdAt: '2026-01-01T00:00:00Z',
          },
          {
            accountId: 'acc-2',
            ownerName: 'Bob Smith',
            initialBalance: 500,
            balance: 500,
            createdAt: '2026-01-02T00:00:00Z',
          },
        ],
      });
      openSample();
      openPage('Accounts');

      row('Alice Johnson').should('contain', 'acc-1').and('contain', '1200');
      row('Bob Smith').should('contain', 'acc-2');
    });

    it('filters the list by owner', () => {
      stubServices({
        accounts: [
          {
            accountId: 'acc-1',
            ownerName: 'Alice Johnson',
            initialBalance: 1,
            balance: 1,
            createdAt: '',
          },
          {
            accountId: 'acc-2',
            ownerName: 'Bob Smith',
            initialBalance: 1,
            balance: 1,
            createdAt: '',
          },
        ],
      });
      openSample();
      openPage('Accounts');

      cy.get('[data-cy=table-search]').type('bob');

      cy.get('app-table-preview tbody tr').should('have.length', 1);
      row('Bob Smith').should('exist');
    });

    it('shows the balance of the clicked row', () => {
      stubServices({
        accounts: [
          {
            accountId: 'acc-1',
            ownerName: 'Alice',
            initialBalance: 1,
            balance: 1,
            createdAt: '',
          },
          {
            accountId: 'acc-2',
            ownerName: 'Bob',
            initialBalance: 5,
            balance: 77.5,
            createdAt: '',
          },
        ],
      });
      openSample();
      openPage('Accounts');

      row('Bob').find('[data-cy^=row-action-]').click();

      cy.contains('Account acc-2: 77.5').should('be.visible');
    });

    it('shows a retryable error when the account service is down, then recovers', () => {
      cy.intercept(
        { method: 'GET', url: /\/bank-acc\/api\/accounts$/ },
        { statusCode: 503, body: {} },
      ).as('down');
      openSample();
      openPage('Accounts');

      cy.get('[data-cy=table-error]')
        .should('contain', 'Could not load rows')
        .and('contain', '503');

      stubServices({
        accounts: [
          {
            accountId: 'acc-1',
            ownerName: 'Alice',
            initialBalance: 1,
            balance: 1,
            createdAt: '',
          },
        ],
      });
      cy.get('[data-cy=table-refresh]').click();

      cy.get('[data-cy=table-error]').should('not.exist');
      row('Alice').should('exist');
    });
  });

  describe('creating an account', () => {
    let services: ReturnType<typeof stubServices>;

    beforeEach(() => {
      services = stubServices();
      openSample();
      openPage('New account');
      preview();
    });

    it('refuses an empty form and says which fields need filling', () => {
      cy.get('app-form-preview').contains('button', 'Create account').click();

      cy.get('[data-cy=field-error-ownerName]').should(
        'contain',
        'Owner name is required.',
      );
      cy.get('[data-cy=field-error-initialBalance]').should(
        'contain',
        'Initial balance is required.',
      );
    });

    it('does not send a request while the form is invalid', () => {
      cy.intercept(
        { method: 'POST', url: /\/bank-acc\/api\/accounts$/ },
        () => undefined,
      ).as('created');
      cy.get('app-form-preview').contains('button', 'Create account').click();

      cy.get('[data-cy=field-error-ownerName]').should('be.visible');
      cy.get('@created.all').should('have.length', 0);
    });

    it('clears an error as soon as the field is filled', () => {
      cy.get('app-form-preview').contains('button', 'Create account').click();

      cy.get('#f-owner').type('Alice');

      cy.get('[data-cy=field-error-ownerName]').should('not.exist');
      cy.get('[data-cy=field-error-initialBalance]').should('exist');
    });

    it('sends the typed values, the balance as a number, then shows the new account', () => {
      cy.get('#f-owner').type('Alice Johnson');
      cy.get('#f-initial').type('1000');
      cy.get('app-form-preview').contains('button', 'Create account').click();

      cy.contains('Account created').should('be.visible');
      cy.contains('Owner Alice Johnson').should('be.visible');
      cy.then(() => {
        const post = services.requests.find(r => r.method === 'POST')!;
        expect(post.body).to.deep.equal({
          ownerName: 'Alice Johnson',
          initialBalance: 1000,
        });
      });
      // the workflow refreshed the list and moved to the Accounts page
      row('Alice Johnson').should('contain', '1000');
    });

    it('does not accept a balance that is not a number', () => {
      cy.get('#f-owner').type('Alice');
      cy.get('#f-initial').invoke('attr', 'type', 'text').type('lots');
      cy.get('app-form-preview').contains('button', 'Create account').click();

      cy.contains('Create account failed').should('be.visible');
      cy.contains('"initialBalance" is not a number').should('be.visible');
    });
  });

  describe('deposits', () => {
    it('sends a numeric amount to the transaction service and lists the transaction', () => {
      const services = stubServices();
      openSample();
      openPage('Deposit');
      preview();

      cy.get('#f-dep-acc').type('acc-1');
      cy.get('#f-dep-amount').type('200.5');
      cy.get('app-form-preview').contains('button', 'Deposit').click();

      cy.contains('Deposit sent').should('be.visible');
      cy.contains('is PENDING').should('be.visible');
      cy.then(() => {
        const deposit = services.requests.find(r =>
          r.url.endsWith('/deposit'),
        )!;
        expect(deposit.body).to.deep.equal({
          destinationAccountId: 'acc-1',
          amount: 200.5,
        });
      });
    });

    it('requires both fields', () => {
      stubServices();
      openSample();
      openPage('Deposit');
      preview();

      cy.get('app-form-preview').contains('button', 'Deposit').click();

      cy.get('[data-cy=field-error-accountId]').should('exist');
      cy.get('[data-cy=field-error-amount]').should('exist');
    });
  });

  describe('transfers and asynchronous processing', () => {
    const accounts: Account[] = [
      {
        accountId: 'acc-1',
        ownerName: 'Alice',
        initialBalance: 100,
        balance: 100,
        createdAt: '',
      },
      {
        accountId: 'acc-2',
        ownerName: 'Bob',
        initialBalance: 100,
        balance: 100,
        createdAt: '',
      },
    ];

    function transfer(amount: string) {
      openSample();
      openPage('Transfer');
      preview();
      cy.get('#f-from').type('acc-1');
      cy.get('#f-to').type('acc-2');
      cy.get('#f-tr-amount').type(amount);
      cy.get('app-form-preview').contains('button', 'Transfer').click();
    }

    it('polls until the transfer completes, then says so', () => {
      const services = stubServices({ accounts: structuredClone(accounts) });

      transfer('50');

      cy.contains('Transfer completed', { timeout: 15000 }).should(
        'be.visible',
      );
      cy.then(() => {
        const polls = services.requests.filter(
          r => r.method === 'GET' && /transactions\/tx-1$/.test(r.url),
        );
        expect(polls.length).to.be.gte(3); // it kept asking until the status changed
      });
    });

    it('reports a transfer the service later fails (insufficient funds)', () => {
      stubServices({ accounts: structuredClone(accounts) });

      transfer('500');

      cy.contains('Transfer failed', { timeout: 15000 }).should('be.visible');
      cy.contains('ended as FAILED').should('be.visible');
      cy.contains('Transfer completed').should('not.exist');
    });

    it('gives up waiting when the service never settles', () => {
      cy.intercept(
        { method: 'GET', url: /\/bank-tx\/api\/transactions\/[^/?]+$/ },
        {
          body: {
            transactionId: 'tx-1',
            status: 'PENDING',
            amount: 1,
            transactionType: 'TRANSFER',
          },
        },
      );
      stubServicesWithoutPolling();

      transfer('5');

      cy.contains('Gave up waiting', { timeout: 20000 }).should('be.visible');
      cy.contains('not met after 10 tries').should('be.visible');
      cy.contains('Transfer completed').should('not.exist');
    });

    it('stops waiting when the user leaves the page', () => {
      const services = stubServices({ accounts: structuredClone(accounts) });
      // never settles, so the poll would carry on until its cap without the cancel
      services.settle = false;

      transfer('50');
      cy.then(() => cy.wait(500));
      openPage('Accounts');
      cy.then(() => {
        const before = services.requests.length;
        cy.wait(1500).then(() => {
          expect(services.requests.length).to.eq(before);
        });
      });
    });
  });

  describe('transactions', () => {
    const transactions: Transaction[] = [
      {
        transactionId: 'tx-1',
        transactionType: 'DEPOSIT',
        destinationAccountId: 'acc-1',
        amount: 10,
        status: 'PENDING',
      },
      {
        transactionId: 'tx-2',
        transactionType: 'TRANSFER',
        sourceAccountId: 'acc-1',
        destinationAccountId: 'acc-2',
        amount: 5,
        status: 'PENDING',
      },
    ];

    let services: ReturnType<typeof stubServices>;

    beforeEach(() => {
      services = stubServices({ transactions: structuredClone(transactions) });
      openSample();
      openPage('Transactions');
    });

    it('lists the transactions', () => {
      row('tx-1').should('contain', 'DEPOSIT').and('contain', 'PENDING');
      row('tx-2').should('contain', 'TRANSFER');
    });

    it('completes the clicked transaction and refreshes the list', () => {
      row('tx-2').contains('button', 'Complete').click();

      cy.contains('tx-2 is now COMPLETED').should('be.visible');
      row('tx-2').should('contain', 'COMPLETED');
      row('tx-1').should('contain', 'PENDING');
    });

    it('fails the clicked transaction', () => {
      row('tx-1').contains('button', 'Fail').click();

      cy.contains('tx-1 is now FAILED').should('be.visible');
      row('tx-1').should('contain', 'FAILED');
    });

    it('sends no status filter by default (the empty ${statusFilter} is left out)', () => {
      cy.get('[data-cy=table-refresh]').click();

      cy.then(() => {
        const lists = services.requests.filter(
          r =>
            r.method === 'GET' && r.url.includes('/bank-tx/api/transactions'),
        );
        expect(lists.length).to.be.gte(1);
        lists.forEach(r => expect(r.url).not.to.contain('status='));
      });
    });
  });
});

/** The create routes only, for tests that supply their own polling response. */
function stubServicesWithoutPolling() {
  cy.intercept(
    { method: 'POST', url: /\/bank-tx\/api\/transactions\/transfer$/ },
    {
      body: {
        transactionId: 'tx-1',
        status: 'PENDING',
        amount: 5,
        transactionType: 'TRANSFER',
      },
    },
  );
  cy.intercept(
    { method: 'GET', url: /\/bank-acc\/api\/accounts$/ },
    { body: [] },
  );
  cy.intercept(
    { method: 'GET', url: /\/bank-tx\/api\/transactions(\?.*)?$/ },
    { body: [] },
  );
}
