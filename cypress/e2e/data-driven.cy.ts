const BASE = 'http://localhost:4200';

interface Seed {
  apis?: Record<string, unknown>[];
  workflows?: Record<string, unknown>[];
  tables?: Record<string, unknown>[];
  pages?: Record<string, unknown>[];
  notifications?: Record<string, unknown>[];
  environments?: Record<string, unknown>[];
  activeEnvironmentId?: string | null;
}

const api = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  name: 'Items',
  method: 'GET',
  url: `${BASE}/svc/items`,
  description: '',
  headers: [],
  mockResponseJson: '',
  useMock: false,
  authScheme: 'none',
  authValue: '',
  apiKeyHeader: 'X-API-Key',
  requestBodyTemplate: '',
  queryParams: [],
  ...over,
});

function seed(data: Seed, path: string) {
  cy.fixture('dev-app.json').then(apps => {
    Object.assign(apps[0], {
      apis: [],
      workflows: [],
      tables: [],
      notifications: [],
      environments: [],
      activeEnvironmentId: null,
      ...data,
    });
    if (data.pages) apps[0].pages = [...apps[0].pages, ...data.pages];
    cy.visit(path, {
      onBeforeLoad(win) {
        win.localStorage.setItem('noetic-apps', JSON.stringify(apps));
        win.localStorage.setItem('noetic-app-active-id', apps[0].id);
      },
    });
  });
}

const stored = () =>
  cy
    .window()
    .then(win => JSON.parse(win.localStorage.getItem('noetic-apps')!)[0]);

const POSTMAN = JSON.stringify({
  info: { name: 'Bank' },
  variable: [{ key: 'base_url', value: 'http://localhost:5001' }],
  item: [
    {
      name: 'List',
      request: { method: 'GET', url: '{{base_url}}/api/accounts' },
    },
    {
      name: 'Create',
      request: {
        method: 'POST',
        url: '{{base_url}}/api/accounts',
        header: [{ key: 'Authorization', value: 'Bearer s3cret' }],
        body: { mode: 'raw', raw: '{"ownerName":"{{ownerName}}"}' },
      },
    },
  ],
});

describe('Data-driven apps', () => {
  describe('importing endpoints', () => {
    beforeEach(() => seed({}, '/apis'));

    it('previews a Postman collection, then adds mocked endpoints and an environment', () => {
      cy.get('[data-cy=import-apis]').click();
      cy.get('[data-cy=api-import-confirm]').should('be.disabled');

      cy.get('[data-cy=api-import-json]')
        .invoke('val', POSTMAN)
        .trigger('input');

      cy.get('[data-cy=api-import-preview]')
        .should('contain', '2 endpoints')
        .and('contain', '1 variable');
      cy.get('[data-cy=api-import-skipped]').should(
        'contain',
        '"Authorization" header',
      );
      cy.get('[data-cy=api-import-confirm]').click();

      cy.contains('Imported 2 endpoints').should('be.visible');
      cy.get('[data-cy^=api-item-]').should('have.length', 2);
      cy.get('[data-cy=environment-select]').should('contain', 'Bank');
      stored().then(app => {
        expect(app.apis.every((a: { useMock: boolean }) => a.useMock)).to.eq(
          true,
        );
        expect(app.apis[1].url).to.eq('${base_url}/api/accounts');
        expect(JSON.stringify(app)).not.to.contain('s3cret');
        expect(app.environments[0].variables[0].value).to.eq(
          'http://localhost:5001',
        );
      });
    });

    it('turns mocking off when asked', () => {
      cy.get('[data-cy=import-apis]').click();
      cy.get('[data-cy=api-import-json]')
        .invoke('val', POSTMAN)
        .trigger('input');
      cy.get('#api-import-real').click();
      cy.get('[data-cy=api-import-confirm]').click();

      stored().then(app => {
        expect(app.apis.every((a: { useMock: boolean }) => !a.useMock)).to.eq(
          true,
        );
      });
    });

    it('explains a file it cannot read', () => {
      cy.get('[data-cy=import-apis]').click();
      cy.get('[data-cy=api-import-json]')
        .invoke('val', '{"a":1}')
        .trigger('input');

      cy.get('[data-cy=api-import-error]').should(
        'contain',
        'does not look like',
      );
      cy.get('[data-cy=api-import-confirm]').should('be.disabled');
    });

    it('undoes the whole import in one step', () => {
      cy.get('[data-cy=import-apis]').click();
      cy.get('[data-cy=api-import-json]')
        .invoke('val', POSTMAN)
        .trigger('input');
      cy.get('[data-cy=api-import-confirm]').click();

      cy.get('[data-cy=undo-app]').click();

      cy.get('[data-cy^=api-item-]').should('not.exist');
      cy.get('[data-cy=environment-select]').should('not.exist');
    });
  });

  describe('environments', () => {
    const wf = {
      id: 'w',
      name: 'Call',
      description: '',
      variables: {},
      trigger: { type: 'manual', pageId: null, endpointId: null },
      steps: [
        {
          id: 's',
          type: 'call-api',
          endpointId: 'e1',
          toastId: null,
          dialogId: null,
          pageId: null,
          condition: null,
          thenSteps: [],
          elseSteps: [],
          variableName: null,
          variableValue: null,
          responseMapping: [],
          delayMs: null,
          maxAttempts: null,
        },
      ],
    };

    it('points the same endpoint at another environment', () => {
      cy.intercept(/\/svc-(dev|stage)\/items/, { body: {} }).as('call');
      seed(
        {
          apis: [api({ url: '${base}/items' })],
          workflows: [wf],
          environments: [
            {
              id: 'dev',
              name: 'Dev',
              variables: [{ id: 'v1', key: 'base', value: `${BASE}/svc-dev` }],
            },
            {
              id: 'stage',
              name: 'Staging',
              variables: [
                { id: 'v2', key: 'base', value: `${BASE}/svc-stage` },
              ],
            },
          ],
          activeEnvironmentId: 'dev',
        },
        '/workflows',
      );

      cy.get('[data-cy=workflow-item-w] button[hlmItemContent]').click();
      cy.get('[data-cy=run-workflow]').click();
      cy.wait('@call').its('request.url').should('contain', '/svc-dev/items');

      cy.visit('/apis');
      cy.get('#environment-select').click();
      cy.contains('hlm-select-item', 'Staging').click();
      cy.visit('/workflows');
      cy.get('[data-cy=workflow-item-w] button[hlmItemContent]').click();
      cy.get('[data-cy=run-workflow]').click();
      cy.wait('@call').its('request.url').should('contain', '/svc-stage/items');
    });

    it('adds an environment and its variables in the editor', () => {
      seed({}, '/apis');

      cy.get('[data-cy=add-environment]').click();
      cy.get('[data-cy=environment-name]').clear().type('Dev');
      cy.get('[data-cy=add-environment-variable]').click();
      cy.get('[data-cy^=environment-key-]').type('base');
      cy.get('[data-cy^=environment-value-]').type('http://x');

      stored().then(app => {
        expect(app.environments[0].name).to.eq('Dev');
        expect(app.environments[0].variables[0]).to.deep.include({
          key: 'base',
          value: 'http://x',
        });
        expect(app.activeEnvironmentId).to.eq(app.environments[0].id);
      });
    });

    it('blanks credential-like values on export and says so', () => {
      seed(
        {
          environments: [
            {
              id: 'dev',
              name: 'Dev',
              variables: [{ id: 'v', key: 'api_token', value: 'top-secret-7' }],
            },
          ],
          activeEnvironmentId: 'dev',
        },
        '/pages',
      );

      cy.get('[data-cy=export-app]').click();

      cy.contains('1 credential left blank.').should('be.visible');
      cy.readFile('cypress/downloads/new-app.noetic.json').then(file => {
        expect(JSON.stringify(file)).not.to.contain('top-secret-7');
      });
    });
  });

  describe('query parameters', () => {
    it('sends parameters and leaves out empty ones', () => {
      cy.intercept(/\/svc\/items/, { body: [] }).as('call');
      seed(
        {
          apis: [
            api({
              queryParams: [
                { id: 'q1', key: 'limit', value: '5' },
                { id: 'q2', key: 'status', value: '${status}' },
              ],
            }),
          ],
          workflows: [
            {
              id: 'w',
              name: 'Call',
              description: '',
              variables: {},
              trigger: { type: 'manual', pageId: null, endpointId: null },
              steps: [
                {
                  id: 's',
                  type: 'call-api',
                  endpointId: 'e1',
                  toastId: null,
                  dialogId: null,
                  pageId: null,
                  condition: null,
                  thenSteps: [],
                  elseSteps: [],
                  variableName: null,
                  variableValue: null,
                  responseMapping: [],
                  delayMs: null,
                  maxAttempts: null,
                },
              ],
            },
          ],
        },
        '/workflows',
      );

      cy.get('[data-cy=workflow-item-w] button[hlmItemContent]').click();
      cy.get('[data-cy=run-workflow]').click();

      cy.wait('@call')
        .its('request.url')
        .should('match', /\/svc\/items\?limit=5$/);
    });

    it('edits parameters in the endpoint settings', () => {
      seed({ apis: [api()] }, '/apis');
      cy.get('[data-cy=api-item-e1] button[hlmItemContent]').click();

      cy.get('[data-cy=add-query-param]').click();
      cy.get('[data-cy^=query-param-key-]').type('status');
      cy.get('[data-cy^=query-param-value-]').type('DONE');

      stored().then(app => {
        expect(app.apis[0].queryParams[0]).to.deep.include({
          key: 'status',
          value: 'DONE',
        });
      });
      cy.get('[data-cy^=remove-query-param-]').click();
      stored().then(app => expect(app.apis[0].queryParams).to.have.length(0));
    });
  });

  describe('tables and pages fed by an API', () => {
    const mock = JSON.stringify({
      items: [
        { id: 1, name: 'Ada', score: 9.5 },
        { id: 2, name: 'Bob', score: 7 },
      ],
    });

    it('sets up an API-backed table in the editor and generates its columns', () => {
      seed(
        {
          apis: [api({ useMock: true, mockResponseJson: mock })],
          tables: [
            {
              id: 't1',
              name: 'People',
              dataSourceType: 'static',
              staticData: [],
              endpointId: null,
              rowsPath: '',
              columns: [],
              rowActions: [],
              paginated: false,
              pageSize: 10,
              searchable: false,
            },
          ],
        },
        '/tables',
      );
      cy.get('[data-cy^=table-item-] button[hlmItemContent], [hlmItemContent]')
        .first()
        .click();

      cy.get('#table-data-source').click();
      cy.contains('hlm-select-item', 'API').click();
      cy.get('#table-endpoint').click();
      cy.contains('hlm-select-item', 'Items').click();
      cy.get('#table-rows-path').type('items');
      cy.get('[data-cy=generate-columns]').click();

      cy.contains('Added 3 columns').should('be.visible');
      cy.get('app-table-preview tbody tr').should('have.length', 2);
      cy.get('app-table-preview')
        .should('contain', 'Ada')
        .and('contain', '9.5');
    });

    it('shows API data in a page’s text in Preview', () => {
      seed(
        {
          apis: [
            api({
              useMock: true,
              mockResponseJson: '{"owner":{"name":"Ada"},"balance":12.5}',
            }),
          ],
          pages: [
            {
              id: 'p2',
              name: 'Account',
              slug: 'account',
              type: 'form',
              title: 'Account',
              rows: [
                {
                  id: 'r',
                  fields: [
                    {
                      id: 'h',
                      type: 'heading',
                      label: 'H',
                      content: '${acct.owner.name} has ${acct.balance}',
                      required: false,
                      typographyVariant: 'h3',
                    },
                  ],
                },
              ],
              tableConfigId: null,
              dataSources: [{ id: 'd', name: 'acct', endpointId: 'e1' }],
            },
          ],
        },
        '/builder',
      );
      cy.contains('button', 'Pages').click();
      cy.contains('[hlmItemTitle]', 'Account').click();

      cy.get('app-form-editor').should('contain', '${acct.owner.name}');
      cy.get('[aria-label=Preview]').click();

      cy.get('app-form-preview').should('contain', 'Ada has 12.5');
    });

    it('configures a page’s data in Page Settings', () => {
      seed(
        {
          apis: [api()],
          pages: [
            {
              id: 'p2',
              name: 'Account',
              slug: 'account',
              type: 'form',
              title: 'Account',
              rows: [],
              tableConfigId: null,
              dataSources: [],
            },
          ],
        },
        '/pages',
      );
      cy.contains('[hlmItemTitle]', 'Account').click();

      cy.get('[data-cy=add-data-source]').click();
      cy.get('[data-cy^=data-source-name-]').type('acct');
      cy.get('[data-cy^=data-source-endpoint-] button').click();
      cy.contains('hlm-select-item', 'Items').click();

      stored().then(app => {
        const page = app.pages.find((p: { id: string }) => p.id === 'p2');
        expect(page.dataSources[0]).to.deep.include({
          name: 'acct',
          endpointId: 'e1',
        });
      });
    });

    it('shows an error with Try again when the data cannot be loaded', () => {
      cy.intercept(/\/svc\/items/, { statusCode: 500, body: {} });
      seed(
        {
          apis: [api()],
          pages: [
            {
              id: 'p2',
              name: 'Account',
              slug: 'account',
              type: 'form',
              title: 'Account',
              rows: [{ id: 'r', fields: [] }],
              tableConfigId: null,
              dataSources: [{ id: 'd', name: 'acct', endpointId: 'e1' }],
            },
          ],
        },
        '/builder',
      );
      cy.contains('button', 'Pages').click();
      cy.contains('[hlmItemTitle]', 'Account').click();
      cy.get('[aria-label=Preview]').click();

      cy.get('[data-cy=page-data-error]').should(
        'contain',
        'Could not load data',
      );
      cy.intercept(/\/svc\/items/, { body: {} });
      cy.get('[data-cy=page-data-retry]').click();
      cy.get('[data-cy=page-data-error]').should('not.exist');
    });
  });

  describe('forms and triggers in the editors', () => {
    it('lets a button submit the form and a workflow listen for it', () => {
      seed(
        {
          pages: [
            {
              id: 'p2',
              name: 'Signup',
              slug: 'signup',
              type: 'form',
              title: 'Signup',
              rows: [
                {
                  id: 'r',
                  fields: [
                    {
                      id: 'f1',
                      type: 'text',
                      label: 'Email',
                      required: true,
                      fieldName: 'email',
                    },
                    {
                      id: 'b1',
                      type: 'button',
                      label: 'Go',
                      content: 'Go',
                      variant: 'default',
                      submitsForm: true,
                    },
                  ],
                },
              ],
              tableConfigId: null,
              dataSources: [],
            },
          ],
          notifications: [
            {
              id: 'n',
              name: 'Hi',
              title: 'Welcome ${email}',
              description: '',
              variant: 'info',
              duration: 600000,
              closeButton: true,
            },
          ],
          workflows: [
            {
              id: 'w',
              name: 'On submit',
              description: '',
              variables: {},
              trigger: { type: 'form-submit', pageId: 'p2', endpointId: null },
              steps: [
                {
                  id: 's',
                  type: 'show-toast',
                  toastId: 'n',
                  endpointId: null,
                  dialogId: null,
                  pageId: null,
                  condition: null,
                  thenSteps: [],
                  elseSteps: [],
                  variableName: null,
                  variableValue: null,
                  responseMapping: [],
                  delayMs: null,
                  maxAttempts: null,
                },
              ],
            },
          ],
        },
        '/builder',
      );
      cy.contains('button', 'Pages').click();
      cy.contains('[hlmItemTitle]', 'Signup').click();
      cy.get('[aria-label=Preview]').click();

      cy.get('app-form-preview').contains('button', 'Go').click();
      cy.get('[data-cy=field-error-email]').should(
        'contain',
        'Email is required.',
      );
      cy.contains('Welcome').should('not.exist');

      cy.get('#f1').type('ada@example.com');
      cy.get('app-form-preview').contains('button', 'Go').click();

      cy.contains('Welcome ada@example.com').should('be.visible');
    });

    it('offers Form submit with a page picker in the trigger card', () => {
      seed(
        {
          workflows: [
            {
              id: 'w',
              name: 'W',
              description: '',
              variables: {},
              trigger: { type: 'manual', pageId: null, endpointId: null },
              steps: [],
            },
          ],
        },
        '/workflows',
      );
      cy.get('[data-cy=workflow-item-w] button[hlmItemContent]').click();

      cy.get('#workflow-trigger').click();
      cy.contains('hlm-select-item', 'Form submit').click();

      cy.get('#workflow-trigger-page').should('exist');
      cy.get('[data-cy=workflow-trigger-w]').should('contain', 'Form submit');
    });
  });

  describe('workflow steps for asynchronous backends', () => {
    const blank = {
      toastId: null,
      dialogId: null,
      endpointId: null,
      pageId: null,
      condition: null,
      thenSteps: [],
      elseSteps: [],
      variableName: null,
      variableValue: null,
      responseMapping: [],
      delayMs: null,
      maxAttempts: null,
    };
    const oneWorkflow = {
      id: 'w',
      name: 'W',
      description: '',
      variables: {},
      trigger: { type: 'manual', pageId: null, endpointId: null },
      steps: [],
    };

    it('adds and configures a delay, a refresh and a repeat with a step inside', () => {
      seed({ apis: [api()], workflows: [oneWorkflow] }, '/workflows');
      cy.get('[data-cy=workflow-item-w] button[hlmItemContent]').click();

      cy.get('[data-cy=add-step]').click();
      cy.get('[data-cy=add-step-delay]').click();
      cy.get('[data-cy^=step-delay-]').clear().type('2500');
      cy.get('[data-cy^=step-card-]').first().should('contain', 'Wait 2.5 s');

      cy.get('[data-cy=add-step]').click();
      cy.get('[data-cy=add-step-repeat-until]').click();
      cy.get('[data-cy^=condition-variable-]').type('status');
      cy.get('[data-cy^=step-attempts-]').clear().type('4');
      cy.get('[data-cy^=add-repeat-step-]').click();
      cy.get('[data-cy^=add-repeat-step-][data-cy$=-call-api]').click();

      cy.get('[data-cy=add-step]').click();
      cy.get('[data-cy=add-step-refresh-data]').click();

      stored().then(app => {
        const steps = app.workflows[0].steps;
        expect(steps.map((s: { type: string }) => s.type)).to.deep.eq([
          'delay',
          'repeat-until',
          'refresh-data',
        ]);
        expect(steps[0].delayMs).to.eq(2500);
        expect(steps[1].maxAttempts).to.eq(4);
        expect(
          steps[1].thenSteps.map((s: { type: string }) => s.type),
        ).to.deep.eq(['call-api']);
      });
      cy.get('h4').contains('Repeat').should('be.visible');
    });

    it('polls until a condition holds, then carries on', () => {
      let calls = 0;
      cy.intercept(/\/svc\/items/, req => {
        calls++;
        req.reply({ status: calls >= 3 ? 'DONE' : 'PENDING' });
      });
      seed(
        {
          apis: [api()],
          notifications: [
            {
              id: 'n',
              name: 'Done',
              title: 'All done',
              description: '',
              variant: 'info',
              duration: 600000,
              closeButton: true,
            },
          ],
          workflows: [
            {
              ...oneWorkflow,
              steps: [
                {
                  ...blank,
                  id: 'r',
                  type: 'repeat-until',
                  delayMs: 100,
                  maxAttempts: 6,
                  condition: {
                    variable: 'status',
                    operator: 'eq',
                    value: 'DONE',
                  },
                  thenSteps: [
                    {
                      ...blank,
                      id: 'c',
                      type: 'call-api',
                      endpointId: 'e1',
                      responseMapping: [
                        { id: 'm', variable: 'status', path: 'status' },
                      ],
                    },
                  ],
                },
                { ...blank, id: 't', type: 'show-toast', toastId: 'n' },
              ],
            },
          ],
        },
        '/workflows',
      );

      cy.get('[data-cy=workflow-item-w] button[hlmItemContent]').click();
      cy.get('[data-cy=run-workflow]').click();

      cy.contains('All done').should('be.visible');
      cy.then(() => expect(calls).to.eq(3));
    });

    it('gives up after its most tries and does not carry on', () => {
      let calls = 0;
      cy.intercept(/\/svc\/items/, req => {
        calls++;
        req.reply({ status: 'PENDING' });
      });
      seed(
        {
          apis: [api()],
          notifications: [
            {
              id: 'n',
              name: 'Done',
              title: 'All done',
              description: '',
              variant: 'info',
              duration: 600000,
              closeButton: true,
            },
          ],
          workflows: [
            {
              ...oneWorkflow,
              steps: [
                {
                  ...blank,
                  id: 'r',
                  type: 'repeat-until',
                  delayMs: 50,
                  maxAttempts: 3,
                  condition: {
                    variable: 'status',
                    operator: 'eq',
                    value: 'DONE',
                  },
                  thenSteps: [
                    {
                      ...blank,
                      id: 'c',
                      type: 'call-api',
                      endpointId: 'e1',
                      responseMapping: [
                        { id: 'm', variable: 'status', path: 'status' },
                      ],
                    },
                  ],
                },
                { ...blank, id: 't', type: 'show-toast', toastId: 'n' },
              ],
            },
          ],
        },
        '/workflows',
      );

      cy.get('[data-cy=workflow-item-w] button[hlmItemContent]').click();
      cy.get('[data-cy=run-workflow]').click();

      cy.contains('Gave up waiting').should('be.visible');
      cy.contains('not met after 3 tries').should('be.visible');
      cy.contains('All done').should('not.exist');
      cy.then(() => expect(calls).to.eq(3));
    });

    it('waits for a delay before the next step', () => {
      seed(
        {
          notifications: [
            {
              id: 'n',
              name: 'Done',
              title: 'After the wait',
              description: '',
              variant: 'info',
              duration: 600000,
              closeButton: true,
            },
          ],
          workflows: [
            {
              ...oneWorkflow,
              steps: [
                { ...blank, id: 'd', type: 'delay', delayMs: 800 },
                { ...blank, id: 't', type: 'show-toast', toastId: 'n' },
              ],
            },
          ],
        },
        '/workflows',
      );
      cy.get('[data-cy=workflow-item-w] button[hlmItemContent]').click();

      cy.get('[data-cy=run-workflow]').click();

      cy.contains('After the wait').should('not.exist');
      cy.contains('After the wait', { timeout: 5000 }).should('be.visible');
    });
  });
});
