const API_URL = 'http://localhost:4200/api/users';

interface Seed {
  apis?: Record<string, unknown>[];
  workflows?: Record<string, unknown>[];
}

const api = (overrides: Record<string, unknown> = {}) => ({
  id: 'e1',
  name: 'Users',
  method: 'GET',
  url: API_URL,
  description: '',
  headers: [],
  mockResponseJson: '{"user":{"name":"Mocked"}}',
  useMock: false,
  authScheme: 'none',
  authValue: '',
  apiKeyHeader: 'X-API-Key',
  requestBodyTemplate: '',
  ...overrides,
});

const step = (id: string, type: string, overrides = {}) => ({
  id,
  type,
  responseMapping: [],
  thenSteps: [],
  elseSteps: [],
  ...overrides,
});

const callStep = (overrides = {}) =>
  step('call', 'call-api', { endpointId: 'e1', ...overrides });

const toastStep = (toastId: string, id = `show-${toastId}`) =>
  step(id, 'show-toast', { toastId });

const setVariable = (name: string, value: string) =>
  step(`set-${name}`, 'set-variable', {
    variableName: name,
    variableValue: value,
  });

const workflow = (
  id: string,
  steps: unknown[],
  trigger: Record<string, unknown> = {},
) => ({
  id,
  name: id,
  description: '',
  variables: {},
  trigger: { type: 'manual', pageId: null, endpointId: null, ...trigger },
  steps,
});

const notification = (id: string, title: string, description = '') => ({
  id,
  name: id,
  title,
  description,
  variant: 'info',
  duration: 600000,
  closeButton: true,
});

function seed(
  { apis = [api()], workflows = [] }: Seed = {},
  path = '/workflows',
) {
  cy.fixture('dev-app.json').then(apps => {
    apps[0].apis = apis;
    apps[0].workflows = workflows;
    apps[0].notifications = [
      notification('ok', 'It worked', 'status ${apiStatus}'),
      notification('bad', 'It failed', '${apiStatus}: ${apiError}'),
      notification('who', 'Hi ${who}'),
      notification('done', 'Done'),
    ];
    cy.visit(path, {
      onBeforeLoad(win) {
        win.localStorage.setItem('noetic-apps', JSON.stringify(apps));
        win.localStorage.setItem('noetic-app-active-id', apps[0].id);
      },
    });
  });
}

function run(workflowId: string) {
  cy.get(
    `[data-cy=workflow-item-${workflowId}] button[hlmItemContent]`,
  ).click();
  cy.get('[data-cy=run-workflow]').click();
}

/** Stubs the endpoint and exposes what the app actually sent as @users. */
function stubUsers(response: Record<string, unknown> = {}) {
  cy.intercept(/\/api\/users/, {
    statusCode: 200,
    body: { user: { name: 'Ada' } },
    ...response,
  }).as('users');
}

const requestOf = () => cy.wait('@users').its('request');

describe('Real API calls', () => {
  describe('mock or real', () => {
    it('sends nothing while the endpoint is mocked', () => {
      stubUsers();
      seed({
        apis: [api({ useMock: true })],
        workflows: [workflow('w', [callStep()])],
      });

      run('w');

      cy.contains('Users called').should('be.visible');
      cy.get('@users.all').should('have.length', 0);
    });

    it('sends a real request and reports its status', () => {
      stubUsers();
      seed({ workflows: [workflow('w', [callStep()])] });

      run('w');

      requestOf().its('method').should('eq', 'GET');
      cy.contains('Users called').should('be.visible');
      cy.contains('→ 200').should('be.visible');
    });

    it('sends no cookies and no referrer', () => {
      stubUsers();
      cy.setCookie('session', 'secret');
      seed({ workflows: [workflow('w', [callStep()])] });

      run('w');

      requestOf().then(req => {
        expect(req.headers).not.to.have.property('cookie');
        expect(req.headers).not.to.have.property('referer');
      });
    });

    it('sends the custom headers of the endpoint', () => {
      stubUsers();
      seed({
        apis: [
          api({
            headers: [{ id: 'h1', key: 'X-Trace', value: 'abc' }],
          }),
        ],
        workflows: [workflow('w', [callStep()])],
      });

      run('w');

      requestOf().its('headers.x-trace').should('eq', 'abc');
    });
  });

  describe('authentication', () => {
    it('sends a bearer token', () => {
      stubUsers();
      seed({
        apis: [api({ authScheme: 'bearer', authValue: 'tok-1' })],
        workflows: [workflow('w', [callStep()])],
      });

      run('w');

      requestOf().its('headers.authorization').should('eq', 'Bearer tok-1');
    });

    it('sends basic auth, base64 encoded', () => {
      stubUsers();
      seed({
        apis: [api({ authScheme: 'basic', authValue: 'ada:pw' })],
        workflows: [workflow('w', [callStep()])],
      });

      run('w');

      requestOf()
        .its('headers.authorization')
        .should('eq', `Basic ${btoa('ada:pw')}`);
    });

    it('sends an API key in the default header', () => {
      stubUsers();
      seed({
        apis: [api({ authScheme: 'api-key', authValue: 'k-1' })],
        workflows: [workflow('w', [callStep()])],
      });

      run('w');

      requestOf().its('headers.x-api-key').should('eq', 'k-1');
    });

    it('sends an API key in a custom header', () => {
      stubUsers();
      seed({
        apis: [
          api({
            authScheme: 'api-key',
            authValue: 'k-2',
            apiKeyHeader: 'X-Token',
          }),
        ],
        workflows: [workflow('w', [callStep()])],
      });

      run('w');

      requestOf().then(req => {
        expect(req.headers['x-token']).to.eq('k-2');
        expect(req.headers).not.to.have.property('x-api-key');
      });
    });

    it('sends no credentials when auth is none, even with a stored secret', () => {
      stubUsers();
      seed({
        apis: [api({ authScheme: 'none', authValue: 'left-over' })],
        workflows: [workflow('w', [callStep()])],
      });

      run('w');

      requestOf().its('headers').should('not.have.property', 'authorization');
    });

    it('does not send the request when the secret is missing', () => {
      stubUsers();
      seed({
        apis: [api({ authScheme: 'bearer', authValue: '' })],
        workflows: [workflow('w', [callStep()])],
      });

      run('w');

      cy.contains('Users failed').should('be.visible');
      cy.contains('Bearer auth needs a token.').should('be.visible');
      cy.get('@users.all').should('have.length', 0);
    });
  });

  describe('variables and bodies', () => {
    it('URL-encodes a variable put in the path', () => {
      stubUsers();
      seed({
        apis: [api({ url: `${API_URL}/\${id}` })],
        workflows: [workflow('w', [setVariable('id', 'a b/c'), callStep()])],
      });

      run('w');

      requestOf().its('url').should('contain', '/api/users/a%20b%2Fc');
    });

    it('fills variables into a JSON body and sets the content type', () => {
      stubUsers();
      seed({
        apis: [
          api({
            method: 'POST',
            requestBodyTemplate: '{"name":"${name}","n":1}',
          }),
        ],
        workflows: [workflow('w', [setVariable('name', 'Ada'), callStep()])],
      });

      run('w');

      requestOf().then(req => {
        expect(req.method).to.eq('POST');
        expect(req.headers['content-type']).to.contain('application/json');
        expect(req.body).to.deep.eq({ name: 'Ada', n: 1 });
      });
    });

    it('keeps a variable from breaking out of the JSON body', () => {
      stubUsers();
      seed({
        apis: [
          api({ method: 'POST', requestBodyTemplate: '{"name":"${name}"}' }),
        ],
        workflows: [
          workflow('w', [
            setVariable('name', 'x","admin":true,"y":"'),
            callStep(),
          ]),
        ],
      });

      run('w');

      requestOf()
        .its('body')
        .should('deep.eq', { name: 'x","admin":true,"y":"' });
    });

    it('sends no body for a GET even when a template is stored', () => {
      stubUsers();
      seed({
        apis: [api({ requestBodyTemplate: '{"a":1}' })],
        workflows: [workflow('w', [callStep()])],
      });

      run('w');

      requestOf().its('body').should('eq', '');
    });

    it('does not send a body that is not valid JSON', () => {
      stubUsers();
      seed({
        apis: [api({ method: 'POST', requestBodyTemplate: '{nope' })],
        workflows: [workflow('w', [callStep()])],
      });

      run('w');

      cy.contains('The request body is not valid JSON.').should('be.visible');
      cy.get('@users.all').should('have.length', 0);
    });
  });

  describe('response mapping', () => {
    it('saves response values into variables for the next steps', () => {
      stubUsers();
      seed({
        workflows: [
          workflow('w', [
            callStep({
              responseMapping: [
                { id: 'm1', variable: 'who', path: 'user.name' },
              ],
            }),
            toastStep('who'),
          ]),
        ],
      });

      run('w');

      cy.contains('Hi Ada').should('be.visible');
    });

    it('can read the status of the call', () => {
      stubUsers({ statusCode: 201 });
      seed({
        workflows: [
          workflow('w', [
            callStep({
              responseMapping: [{ id: 'm1', variable: 'who', path: '$status' }],
            }),
            toastStep('who'),
          ]),
        ],
      });

      run('w');

      cy.contains('Hi 201').should('be.visible');
    });
  });

  describe('failures', () => {
    it('reports a server error and stops the workflow', () => {
      stubUsers({ statusCode: 500, body: {} });
      seed({ workflows: [workflow('w', [callStep(), toastStep('done')])] });

      run('w');

      cy.contains('Users failed').should('be.visible');
      cy.contains('500').should('be.visible');
      cy.contains('[data-sonner-toast]', 'Done').should('not.exist');
    });

    it('reports a network failure', () => {
      cy.intercept(/\/api\/users/, { forceNetworkError: true });
      seed({ workflows: [workflow('w', [callStep()])] });

      run('w');

      cy.contains('Users failed').should('be.visible');
      cy.contains('could not be completed').should('be.visible');
    });

    it('refuses a URL that is not http(s)', () => {
      seed({
        apis: [api({ url: 'file:///etc/passwd' })],
        workflows: [workflow('w', [callStep()])],
      });

      run('w');

      cy.contains('Only http:// and https:// URLs can be called.').should(
        'be.visible',
      );
    });
  });

  describe('api-success and api-error triggers', () => {
    const waiter = (
      id: string,
      type: string,
      toastId: string,
      endpointId: string | null = 'e1',
    ) => workflow(id, [toastStep(toastId)], { type, endpointId });

    it('starts an api-success workflow with the status', () => {
      stubUsers();
      seed({
        workflows: [
          workflow('caller', [callStep()]),
          waiter('on-ok', 'api-success', 'ok'),
        ],
      });

      run('caller');

      cy.contains('It worked').should('be.visible');
      cy.contains('status 200').should('be.visible');
    });

    it('starts an api-error workflow with the status and error', () => {
      stubUsers({ statusCode: 404, body: {} });
      seed({
        workflows: [
          workflow('caller', [callStep()]),
          waiter('on-bad', 'api-error', 'bad'),
        ],
      });

      run('caller');

      cy.contains('It failed').should('be.visible');
      cy.contains('404: 404').should('be.visible');
    });

    it('starts only the trigger that matches the outcome', () => {
      stubUsers();
      seed({
        workflows: [
          workflow('caller', [callStep()]),
          waiter('on-ok', 'api-success', 'ok'),
          waiter('on-bad', 'api-error', 'bad'),
        ],
      });

      run('caller');

      cy.contains('It worked').should('be.visible');
      cy.contains('[data-sonner-toast]', 'It failed').should('not.exist');
    });

    it('ignores a trigger waiting on another endpoint', () => {
      stubUsers();
      seed({
        apis: [api(), api({ id: 'e2', name: 'Other', url: `${API_URL}/2` })],
        workflows: [
          workflow('caller', [callStep()]),
          waiter('on-other', 'api-success', 'ok', 'e2'),
        ],
      });

      run('caller');

      cy.contains('Users called').should('be.visible');
      cy.contains('[data-sonner-toast]', 'It worked').should('not.exist');
    });

    it('does not loop when the triggered workflow calls the same endpoint', () => {
      stubUsers();
      seed({
        workflows: [
          workflow('caller', [callStep()]),
          workflow('again', [callStep({ id: 'again' })], {
            type: 'api-success',
            endpointId: 'e1',
          }),
        ],
      });

      run('caller');

      cy.wait('@users');
      cy.wait('@users');
      cy.contains('Users called').should('be.visible');
      cy.get('@users.all').should('have.length', 2);
    });

    it('also starts api-success workflows for a mocked call', () => {
      seed({
        apis: [api({ useMock: true })],
        workflows: [
          workflow('caller', [callStep()]),
          waiter('on-ok', 'api-success', 'ok'),
        ],
      });

      run('caller');

      cy.contains('It worked').should('be.visible');
    });
  });

  describe('setting it up in the editors', () => {
    it('configures auth, a body and real calls on an endpoint', () => {
      seed({ apis: [api({ useMock: true, method: 'POST' })] }, '/apis');
      cy.get('[data-cy=api-item-e1] button[hlmItemContent]').click();

      cy.get('#api-auth-scheme').click();
      cy.contains('hlm-select-item', 'Bearer token').click();
      cy.get('#api-auth-value').type('tok-9');
      cy.get('#api-request-body').type('{{}"a":1}');
      cy.get('#api-use-mock').click();

      cy.get('[data-cy=real-call-note]').should('be.visible');
      cy.get('#api-auth-value').should('have.attr', 'type', 'password');
      cy.window().then(win => {
        const [app] = JSON.parse(win.localStorage.getItem('noetic-apps')!);
        expect(app.apis[0]).to.include({
          authScheme: 'bearer',
          authValue: 'tok-9',
          useMock: false,
        });
        expect(app.apis[0].requestBodyTemplate).to.eq('{"a":1}');
      });
    });

    it('configures an api trigger and a response mapping on a workflow', () => {
      seed({
        workflows: [workflow('w', [callStep()])],
      });
      cy.get('[data-cy=workflow-item-w] button[hlmItemContent]').click();

      cy.get('#workflow-trigger').click();
      cy.contains('hlm-select-item', 'API error').click();
      cy.get('#workflow-trigger-endpoint').click();
      cy.contains('hlm-select-item', 'Users').click();

      cy.get('[data-cy=workflow-trigger-w]').should('contain', 'API error');

      cy.get('[data-cy=step-card-call]').click();
      cy.get('[data-cy=add-response-mapping]').click();
      cy.get('[data-cy^=mapping-variable-]').type('who');
      cy.get('[data-cy^=mapping-path-]').type('user.name');

      cy.window().then(win => {
        const [app] = JSON.parse(win.localStorage.getItem('noetic-apps')!);
        expect(app.workflows[0].trigger).to.deep.include({
          type: 'api-error',
          endpointId: 'e1',
        });
        expect(app.workflows[0].steps[0].responseMapping[0]).to.include({
          variable: 'who',
          path: 'user.name',
        });
      });
    });
  });

  describe('export', () => {
    it('leaves the auth secret out of the file and says so', () => {
      seed(
        { apis: [api({ authScheme: 'bearer', authValue: 'super-secret-1' })] },
        '/pages',
      );

      cy.get('[data-cy=export-app]').click();

      cy.contains('1 credential left blank.').should('be.visible');
      cy.readFile('cypress/downloads/new-app.noetic.json').then(text => {
        expect(JSON.stringify(text)).not.to.contain('super-secret-1');
      });
    });
  });
});
