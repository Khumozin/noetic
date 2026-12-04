import { appMetadataSchema, storedAppsSchema } from './app.schema';
import { appPageSchema } from './page.schema';

const valid = {
  name: 'Shop',
  slug: 'shop',
  description: '',
  version: '1.0.0',
  prefix: 'app',
};

function messages(input: Partial<Record<keyof typeof valid, string>>) {
  const result = appMetadataSchema.safeParse({ ...valid, ...input });
  return result.success ? [] : result.error.issues.map(i => i.message);
}

describe('appMetadataSchema', () => {
  it('should accept valid metadata', () => {
    expect(appMetadataSchema.safeParse(valid).success).toBe(true);
  });

  it('should trim the name', () => {
    expect(appMetadataSchema.parse({ ...valid, name: '  Shop ' }).name).toBe(
      'Shop',
    );
  });

  it.each(['', '   '])('should reject blank name %j', name => {
    expect(messages({ name })).toEqual(['Enter an app name.']);
  });

  it('should report only the required message for an empty slug', () => {
    expect(messages({ slug: '' })).toEqual(['Enter a slug.']);
  });

  it.each(['Not Valid', 'UPPER', 'a--b', '-a', 'a-', 'a_b', 'shop!'])(
    'should reject slug %j',
    slug => {
      expect(messages({ slug })).toEqual([
        'Use lowercase letters, numbers and hyphens only.',
      ]);
    },
  );

  it.each(['shop', 'my-shop', 'shop2', '2fast'])(
    'should accept slug %j',
    slug => {
      expect(messages({ slug })).toEqual([]);
    },
  );

  it.each(['1.0', 'abc', 'v1.0.0', '1.0.0.0'])(
    'should reject version %j',
    version => {
      expect(messages({ version })).toEqual([
        'Use a semantic version, e.g. 1.0.0.',
      ]);
    },
  );

  it.each(['0.0.1', '1.2.3', '2.0.0-beta.1'])(
    'should accept version %j',
    version => {
      expect(messages({ version })).toEqual([]);
    },
  );

  it.each(['1app', 'App', 'a_b', '-a'])('should reject prefix %j', prefix => {
    expect(messages({ prefix })).toHaveLength(1);
  });

  it('should reject reserved prefix ng', () => {
    expect(messages({ prefix: 'ng' })).toEqual(["'ng' is reserved."]);
  });

  it.each(['app', 'shop', 'my-shop', 'ng2'])(
    'should accept prefix %j',
    prefix => {
      expect(messages({ prefix })).toEqual([]);
    },
  );
});

describe('storedAppsSchema', () => {
  const stored = (metadata: Record<string, unknown>) => [
    { id: 'a', homePageId: null, metadata },
  ];

  it('should default description for older saves', () => {
    const result = storedAppsSchema.parse(
      stored({ name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' }),
    );

    expect(result[0].metadata.description).toBe('');
  });

  it('should default pages for older saves', () => {
    const result = storedAppsSchema.parse([
      {
        id: 'a',
        homePageId: null,
        metadata: { name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' },
      },
    ]);

    expect(result[0].pages).toEqual([]);
  });

  it('should default notifications for older saves', () => {
    const result = storedAppsSchema.parse([
      {
        id: 'a',
        homePageId: null,
        metadata: { name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' },
      },
    ]);

    expect(result[0].notifications).toEqual([]);
  });

  it('should default workflows for older saves', () => {
    const result = storedAppsSchema.parse([
      {
        id: 'a',
        homePageId: null,
        metadata: { name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' },
      },
    ]);

    expect(result[0].workflows).toEqual([]);
  });

  it('should keep workflows, defaulting a missing/invalid step toastId', () => {
    const result = storedAppsSchema.parse([
      {
        ...stored({ name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' })[0],
        workflows: [
          {
            id: 'w1',
            name: 'Greeting',
            steps: [
              { id: 's1', type: 'show-toast', toastId: 'n1' },
              { id: 's2', type: 'show-toast' },
              { id: 's3', type: 'chart', toastId: 'n2' },
            ],
          },
        ],
      },
    ]);

    expect(result[0].workflows).toEqual([
      {
        id: 'w1',
        name: 'Greeting',
        variables: {},
        trigger: { type: 'manual', pageId: null, endpointId: null },
        steps: [
          {
            id: 's1',
            type: 'show-toast',
            toastId: 'n1',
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
          },
          {
            id: 's2',
            type: 'show-toast',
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
          },
          {
            id: 's3',
            type: 'show-toast',
            toastId: 'n2',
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
          },
        ],
      },
    ]);
  });

  it('should default a workflow trigger to manual for saves from before triggers existed', () => {
    const result = storedAppsSchema.parse([
      {
        ...stored({ name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' })[0],
        workflows: [{ id: 'w1', name: 'Greeting', steps: [] }],
      },
    ]);

    expect(result[0].workflows[0].trigger).toEqual({
      type: 'manual',
      pageId: null,
      endpointId: null,
    });
  });

  it('should keep a workflow trigger, defaulting an unknown type', () => {
    const result = storedAppsSchema.parse([
      {
        ...stored({ name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' })[0],
        workflows: [
          {
            id: 'w1',
            name: 'Greeting',
            steps: [],
            trigger: { type: 'unknown', pageId: 'p1', endpointId: null },
          },
        ],
      },
    ]);

    expect(result[0].workflows[0].trigger).toEqual({
      type: 'manual',
      pageId: 'p1',
      endpointId: null,
    });
  });

  it('should default tables for older saves', () => {
    const result = storedAppsSchema.parse([
      {
        id: 'a',
        homePageId: null,
        metadata: { name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' },
      },
    ]);

    expect(result[0].tables).toEqual([]);
  });

  it('should keep tables, defaulting missing/invalid column and row-action fields', () => {
    const result = storedAppsSchema.parse([
      {
        ...stored({ name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' })[0],
        tables: [
          {
            id: 't1',
            name: 'Users',
            dataSourceType: 'fake',
            columns: [
              {
                id: 'c1',
                key: 'name',
                header: 'Name',
                type: 'text',
                sortable: true,
                filterable: false,
                hidden: false,
                width: '',
                linkTemplate: '',
              },
              { id: 'c2', key: 'active', header: 'Active' },
              { id: 'c3', key: 'weird', header: 'Weird', type: 'unknown' },
            ],
            rowActions: [{ id: 'r1', label: 'Edit', workflowId: 'w1' }],
          },
        ],
      },
    ]);

    expect(result[0].tables).toEqual([
      {
        id: 't1',
        name: 'Users',
        dataSourceType: 'fake',
        staticData: [],
        endpointId: null,
        rowsPath: '',
        columns: [
          {
            id: 'c1',
            key: 'name',
            header: 'Name',
            type: 'text',
            sortable: true,
            filterable: false,
            hidden: false,
            width: '',
            linkTemplate: '',
          },
          {
            id: 'c2',
            key: 'active',
            header: 'Active',
            type: 'text',
            sortable: false,
            filterable: false,
            hidden: false,
            width: '',
            linkTemplate: '',
          },
          {
            id: 'c3',
            key: 'weird',
            header: 'Weird',
            type: 'text',
            sortable: false,
            filterable: false,
            hidden: false,
            width: '',
            linkTemplate: '',
          },
        ],
        rowActions: [{ id: 'r1', label: 'Edit', workflowId: 'w1' }],
        paginated: true,
        pageSize: 10,
        searchable: false,
      },
    ]);
  });

  it('should default dialogs for older saves', () => {
    const result = storedAppsSchema.parse([
      {
        id: 'a',
        homePageId: null,
        metadata: { name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' },
      },
    ]);

    expect(result[0].dialogs).toEqual([]);
  });

  it('should keep dialogs, defaulting missing/invalid size, description and action variant', () => {
    const result = storedAppsSchema.parse([
      {
        ...stored({ name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' })[0],
        dialogs: [
          {
            id: 'd1',
            name: 'Confirm',
            title: 'Are you sure?',
            size: 'chart',
            contentPageId: 'p1',
            actions: [
              { id: 'a1', label: 'Close', variant: 'ghost', action: 'close' },
              { id: 'a2', label: 'Go', variant: 'unknown', action: 'w1' },
            ],
          },
        ],
      },
    ]);

    expect(result[0].dialogs).toEqual([
      {
        id: 'd1',
        name: 'Confirm',
        title: 'Are you sure?',
        description: '',
        size: 'md',
        contentPageId: 'p1',
        actions: [
          { id: 'a1', label: 'Close', variant: 'ghost', action: 'close' },
          { id: 'a2', label: 'Go', variant: 'default', action: 'w1' },
        ],
      },
    ]);
  });

  it('should default apis for older saves', () => {
    const result = storedAppsSchema.parse([
      {
        id: 'a',
        homePageId: null,
        metadata: { name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' },
      },
    ]);

    expect(result[0].apis).toEqual([]);
  });

  it('should keep apis, defaulting missing/invalid method, url, description and header fields', () => {
    const result = storedAppsSchema.parse([
      {
        ...stored({ name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' })[0],
        apis: [
          {
            id: 'e1',
            name: 'List users',
            method: 'unknown',
            headers: [{ id: 'h1', key: 'Authorization', value: 'Bearer x' }],
            mockResponseJson: '[]',
          },
        ],
      },
    ]);

    expect(result[0].apis).toEqual([
      {
        id: 'e1',
        name: 'List users',
        method: 'GET',
        url: '',
        description: '',
        headers: [{ id: 'h1', key: 'Authorization', value: 'Bearer x' }],
        mockResponseJson: '[]',
        // saved before real calls existed: still mocked, no auth, no body
        useMock: true,
        authScheme: 'none',
        authValue: '',
        apiKeyHeader: 'X-API-Key',
        requestBodyTemplate: '',
        queryParams: [],
      },
    ]);
  });

  it('should default routes for older saves', () => {
    const result = storedAppsSchema.parse([
      {
        id: 'a',
        homePageId: null,
        metadata: { name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' },
      },
    ]);

    expect(result[0].routes).toEqual([]);
  });

  it('should keep routes, defaulting missing/invalid guard type and nested children', () => {
    const result = storedAppsSchema.parse([
      {
        ...stored({ name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' })[0],
        routes: [
          {
            id: 'r1',
            name: 'Home',
            path: '',
            pageId: 'p1',
            guards: [{ id: 'g1', type: 'unknown', redirectTo: '/login' }],
            children: [{ id: 'r2', name: 'Child', pageId: 'p2' }],
          },
        ],
      },
    ]);

    expect(result[0].routes).toEqual([
      {
        id: 'r1',
        name: 'Home',
        path: '',
        pageId: 'p1',
        lazyLoad: false,
        redirectTo: null,
        icon: '',
        guards: [{ id: 'g1', type: 'auth', redirectTo: '/login' }],
        children: [
          {
            id: 'r2',
            name: 'Child',
            path: '',
            pageId: 'p2',
            lazyLoad: false,
            redirectTo: null,
            icon: '',
            guards: [],
            children: [],
          },
        ],
      },
    ]);
  });

  it('should keep notifications, defaulting an unknown variant and duration', () => {
    const result = storedAppsSchema.parse([
      {
        ...stored({ name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' })[0],
        notifications: [
          {
            id: 'n1',
            name: 'Saved',
            title: 'Saved!',
            variant: 'success',
            duration: 2000,
          },
          { id: 'n2', name: 'Bad', title: 'Oops', variant: 'chart' },
        ],
      },
    ]);

    expect(result[0].notifications).toEqual([
      {
        id: 'n1',
        name: 'Saved',
        title: 'Saved!',
        description: '',
        variant: 'success',
        duration: 2000,
        closeButton: false,
        dismissible: true,
        position: 'default',
        invert: false,
        important: false,
      },
      {
        id: 'n2',
        name: 'Bad',
        title: 'Oops',
        description: '',
        variant: 'info',
        duration: 4000,
        closeButton: false,
        dismissible: true,
        position: 'default',
        invert: false,
        important: false,
      },
    ]);
  });

  it('should keep pages, defaulting a missing title', () => {
    const result = storedAppsSchema.parse([
      {
        ...stored({ name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' })[0],
        pages: [
          { id: 'p1', name: 'One', slug: 'one', type: 'form' },
          { id: 'p2', name: 'Two', slug: 'two', type: 'table', title: 'T' },
        ],
      },
    ]);

    expect(result[0].pages).toEqual([
      {
        id: 'p1',
        name: 'One',
        slug: 'one',
        type: 'form',
        title: '',
        rows: [],
        tableConfigId: null,
        dataSources: [],
      },
      {
        id: 'p2',
        name: 'Two',
        slug: 'two',
        type: 'table',
        title: 'T',
        rows: [],
        tableConfigId: null,
        dataSources: [],
      },
    ]);
  });

  it('should keep a page with an unknown type as custom', () => {
    const result = storedAppsSchema.parse([
      {
        ...stored({ name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' })[0],
        pages: [{ id: 'p1', name: 'One', slug: 'one', type: 'chart' }],
      },
    ]);

    expect(result[0].pages[0].type).toBe('custom');
  });

  it('should reject pages that are not an array', () => {
    const result = storedAppsSchema.safeParse([
      {
        ...stored({ name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' })[0],
        pages: 'nope',
      },
    ]);

    expect(result.success).toBe(false);
  });

  it('should not reject values the editing rules would refuse', () => {
    const result = storedAppsSchema.safeParse(
      stored({
        name: 'My App!',
        slug: 'my-app!',
        description: '',
        prefix: 'App',
        version: 'x',
      }),
    );

    expect(result.success).toBe(true);
  });

  it.each([[[]], [{}], [[{ foo: 1 }]], ['text']])(
    'should reject bad shape %j',
    value => {
      expect(storedAppsSchema.safeParse(value).success).toBe(false);
    },
  );
});

describe('appPageSchema', () => {
  const page = {
    id: 'p',
    name: 'Page',
    slug: 'page',
    type: 'form',
    title: '',
    rows: [],
    tableConfigId: null,
    dataSources: [],
  };

  it('should require a title (use storedPageSchema to default a missing one)', () => {
    const withoutTitle: Partial<typeof page> = { ...page };
    delete withoutTitle.title;
    expect(appPageSchema.safeParse(withoutTitle).success).toBe(false);
  });

  it.each(['form', 'table', 'custom'])('should accept type %s', type => {
    expect(appPageSchema.safeParse({ ...page, type }).success).toBe(true);
  });

  it('should reject an unknown type', () => {
    expect(appPageSchema.safeParse({ ...page, type: 'chart' }).success).toBe(
      false,
    );
  });
});
