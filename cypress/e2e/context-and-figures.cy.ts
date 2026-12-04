// Pages opened with the clicked row, steps that fill a form, formats inside
// text, and counted figures.

interface Seed {
  pages: Record<string, unknown>[];
  tables?: Record<string, unknown>[];
  workflows?: Record<string, unknown>[];
  notifications?: Record<string, unknown>[];
  routes?: Record<string, unknown>[];
}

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
  passContext: false,
};
const page = (
  id: string,
  name: string,
  slug: string,
  fields: Record<string, unknown>[],
  extra = {},
) => ({
  id,
  name,
  slug,
  type: 'form',
  title: name,
  tableConfigId: null,
  dataSources: [],
  rows: fields.map((f, i) => ({ id: `${id}-r${i}`, fields: [f] })),
  ...extra,
});
const field = (id: string, type: string, label: string, extra = {}) => ({
  id,
  type,
  label,
  required: false,
  ...extra,
});
const route = (id: string, name: string, path: string, pageId: string) => ({
  id,
  name,
  path,
  pageId,
  children: [],
  lazyLoad: false,
  guards: [],
  redirectTo: null,
  icon: '',
});
const note = (id: string, title: string) => ({
  id,
  name: id,
  title,
  description: '',
  variant: 'info',
  duration: 600000,
  closeButton: true,
});
const table = (extra: Record<string, unknown> = {}) => ({
  id: 't1',
  name: 'People',
  dataSourceType: 'static',
  endpointId: null,
  rowsPath: '',
  paginated: false,
  pageSize: 10,
  searchable: false,
  rowActions: [{ id: 'ra', label: 'Open', workflowId: 'open' }],
  staticData: [
    { id: 'p1', name: 'Ada', status: 'ACTIVE', balance: 1250.5 },
    { id: 'p2', name: 'Bob', status: 'ACTIVE', balance: 20 },
    { id: 'p3', name: 'Cy', status: 'CLOSED', balance: 0 },
  ],
  columns: ['id', 'name', 'status'].map(key => ({
    id: key,
    key,
    header: key,
    type: 'text',
    sortable: false,
    filterable: false,
    hidden: false,
    width: '',
    linkTemplate: '',
  })),
  ...extra,
});

function open(seed: Seed, path: string) {
  cy.fixture('dev-app.json').then(apps => {
    const app = apps[0];
    Object.assign(app, {
      apis: [],
      dialogs: [],
      environments: [],
      activeEnvironmentId: null,
      pages: seed.pages,
      tables: seed.tables ?? [],
      workflows: seed.workflows ?? [],
      notifications: seed.notifications ?? [],
      routes: seed.routes ?? [],
      homePageId: seed.pages[0]['id'],
    });
    cy.visit(path, {
      onBeforeLoad(win) {
        win.localStorage.setItem('noetic-apps', JSON.stringify([app]));
        win.localStorage.setItem('noetic-app-active-id', app.id);
      },
    });
  });
}

const tablePage = page('p-list', 'People', 'people', [
  field('f-table', 'table', 'People', { tableConfigId: 't1' }),
]);
const detail = (content: string) =>
  page('p-detail', 'Detail', 'detail', [
    field('f-h', 'heading', 'H', { content, typographyVariant: 'h2' }),
    field('f-btn', 'button', 'Show', {
      content: 'Show',
      variant: 'default',
      onClickWorkflowId: 'toast',
    }),
  ]);
const routes = [
  route('r-list', 'People', 'people', 'p-list'),
  route('r-detail', 'Detail', 'detail', 'p-detail'),
];

describe('A page opened with the clicked row', () => {
  const openWith = (
    passContext: boolean,
    content = 'Opened for ${row.name} (${row.id})',
  ) =>
    open(
      {
        pages: [tablePage, detail(content)],
        tables: [table()],
        routes,
        notifications: [note('n', 'Clicked for ${row.name}')],
        workflows: [
          {
            id: 'open',
            name: 'Open',
            variables: {},
            trigger: { type: 'manual', pageId: null, endpointId: null },
            steps: [
              {
                ...blank,
                id: 's',
                type: 'navigate',
                pageId: 'p-detail',
                passContext,
              },
            ],
          },
          {
            id: 'toast',
            name: 'Toast',
            variables: {},
            trigger: { type: 'manual', pageId: null, endpointId: null },
            steps: [{ ...blank, id: 't', type: 'show-toast', toastId: 'n' }],
          },
        ],
      },
      '/run/new-app/people',
    );

  it('shows the row in the page’s text', () => {
    openWith(true);

    cy.contains('tr', 'Bob').contains('button', 'Open').click();

    cy.location('pathname').should('eq', '/run/new-app/detail');
    cy.get('[data-cy=run-page]').should('contain', 'Opened for Bob (p2)');
  });

  it('hands the row to the page’s buttons too', () => {
    openWith(true);
    cy.contains('tr', 'Ada').contains('button', 'Open').click();

    cy.get('app-form-preview').contains('button', 'Show').click();

    cy.contains('Clicked for Ada').should('be.visible');
  });

  it('opens the page plainly when the step does not pass the row', () => {
    openWith(false);

    cy.contains('tr', 'Bob').contains('button', 'Open').click();

    cy.get('[data-cy=run-page]').should('contain', 'Opened for  ()');
  });

  it('shows another row when opened again from another row', () => {
    openWith(true);
    cy.contains('tr', 'Ada').contains('button', 'Open').click();
    cy.get('[data-cy=run-page]').should('contain', 'Ada');

    cy.go('back');
    cy.contains('tr', 'Cy').contains('button', 'Open').click();

    cy.get('[data-cy=run-page]').should('contain', 'Opened for Cy (p3)');
  });
});

describe('Filling a form from a workflow', () => {
  it('pre-fills the fields of the page it opens', () => {
    open(
      {
        pages: [
          tablePage,
          page('p-edit', 'Edit', 'edit', [
            field('f-name', 'text', 'Owner name', { fieldName: 'ownerName' }),
            field('f-status', 'text', 'Status', { fieldName: 'status' }),
          ]),
        ],
        tables: [table()],
        routes: [
          route('r-list', 'People', 'people', 'p-list'),
          route('r-edit', 'Edit', 'edit', 'p-edit'),
        ],
        workflows: [
          {
            id: 'open',
            name: 'Edit',
            variables: {},
            trigger: { type: 'manual', pageId: null, endpointId: null },
            steps: [
              {
                ...blank,
                id: 'a',
                type: 'set-field',
                variableName: 'ownerName',
                variableValue: '${row.name}',
              },
              {
                ...blank,
                id: 'b',
                type: 'set-field',
                variableName: 'status',
                variableValue: '${row.status}',
              },
              { ...blank, id: 'c', type: 'navigate', pageId: 'p-edit' },
            ],
          },
        ],
      },
      '/run/new-app/people',
    );

    cy.contains('tr', 'Ada').contains('button', 'Open').click();

    cy.get('#f-name').should('have.value', 'Ada');
    cy.get('#f-status').should('have.value', 'ACTIVE');
  });

  it('lets the user change what was filled in', () => {
    open(
      {
        pages: [
          tablePage,
          page('p-edit', 'Edit', 'edit', [
            field('f-name', 'text', 'Owner name', { fieldName: 'ownerName' }),
          ]),
        ],
        tables: [table()],
        routes: [
          route('r-list', 'People', 'people', 'p-list'),
          route('r-edit', 'Edit', 'edit', 'p-edit'),
        ],
        workflows: [
          {
            id: 'open',
            name: 'Edit',
            variables: {},
            trigger: { type: 'manual', pageId: null, endpointId: null },
            steps: [
              {
                ...blank,
                id: 'a',
                type: 'set-field',
                variableName: 'ownerName',
                variableValue: '${row.name}',
              },
              { ...blank, id: 'c', type: 'navigate', pageId: 'p-edit' },
            ],
          },
        ],
      },
      '/run/new-app/people',
    );
    cy.contains('tr', 'Bob').contains('button', 'Open').click();

    cy.get('#f-name').clear().type('Robert').should('have.value', 'Robert');
  });
});

describe('Formats inside text and counted figures', () => {
  const figures = (extra = {}) =>
    page('p-fig', 'Figures', 'figures', [
      field('f-list', 'description-list', 'Account', {
        options: [
          { label: 'Balance', value: '${bal|currency:ZAR:en-ZA}' },
          { label: 'Share', value: '${share|percent:en-ZA}' },
          { label: 'Opened', value: '${opened|date:long:en-US}' },
        ],
      }),
      field('f-stat', 'stat', 'Balance now', {
        content: '${bal}',
        numberFormat: 'currency',
        currency: 'ZAR',
        locale: 'en-ZA',
        animate: true,
        ...extra,
      }),
      field('f-in', 'text', 'Balance', { fieldName: 'bal' }),
    ]);

  beforeEach(() => open({ pages: [figures()] }, '/run/new-app'));

  it('writes values in the format the text asks for', () => {
    cy.get('#f-in').type('1250.5');

    cy.get('[data-cy=description-value]')
      .first()
      .invoke('text')
      .should('match', /R\s?1[\s ,]?250[,.]50/);
  });

  it('shows a figure that counts up to its value, and tells assistive technology the final one', () => {
    cy.get('#f-in').type('500');

    cy.get('[data-cy=number-final]')
      .invoke('text')
      .should('match', /R\s?500[,.]00/);
    cy.get('[data-cy=number-shown]').should('have.attr', 'aria-hidden', 'true');
    cy.get('[data-cy=number-shown]')
      .invoke('text')
      .should('match', /R\s?500[,.]00/);
  });

  it('shows text that is not a number as it is', () => {
    cy.get('#f-in').type('abc');

    cy.get('app-stat-field').should('contain', 'abc');
    cy.get('[data-cy=number-final]').should('not.exist');
  });
});
