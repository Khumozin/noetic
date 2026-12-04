import {
  columnFormatSchema,
  storedTableColumnSchema,
  storedTableConfigSchema,
  tableColumnSchema,
  tableColumnTypeSchema,
  tableDataSourceTypeSchema,
} from './table.schema';

const OLD_COLUMN = { id: 'c1', key: 'name', header: 'Name', type: 'text' };

describe('table column schema', () => {
  describe('column types', () => {
    it('should include link', () => {
      expect(tableColumnTypeSchema.options).toContain('link');
    });

    it('should keep the existing types', () => {
      expect(tableColumnTypeSchema.options).toEqual([
        'text',
        'number',
        'date',
        'boolean',
        'badge',
        'link',
      ]);
    });
  });

  describe('the strict schema', () => {
    const full = {
      ...OLD_COLUMN,
      sortable: false,
      filterable: true,
      hidden: false,
      width: '120px',
      linkTemplate: '',
    };

    it('should accept a column with every field', () => {
      expect(tableColumnSchema.parse(full)).toEqual(full);
    });

    it.each(['filterable', 'hidden', 'width', 'linkTemplate'])(
      'should require %s',
      field => {
        const rest = Object.fromEntries(
          Object.entries(full).filter(([key]) => key !== field),
        );

        expect(tableColumnSchema.safeParse(rest).success).toBe(false);
      },
    );

    it('should accept the link type', () => {
      expect(tableColumnSchema.parse({ ...full, type: 'link' }).type).toBe(
        'link',
      );
    });
  });

  describe('loading older saves', () => {
    it('should give a column saved before these fields the old behaviour', () => {
      const column = storedTableColumnSchema.parse(OLD_COLUMN);

      expect(column).toEqual({
        ...OLD_COLUMN,
        sortable: false,
        filterable: false,
        hidden: false,
        width: '',
        linkTemplate: '',
      });
    });

    it('should keep the values of a column that has them', () => {
      const column = storedTableColumnSchema.parse({
        ...OLD_COLUMN,
        type: 'link',
        sortable: true,
        filterable: true,
        hidden: true,
        width: '20%',
        linkTemplate: '/u/{{id}}',
      });

      expect(column).toMatchObject({
        type: 'link',
        sortable: true,
        filterable: true,
        hidden: true,
        width: '20%',
        linkTemplate: '/u/{{id}}',
      });
    });

    it('should still fall back to text for an unknown type', () => {
      expect(
        storedTableColumnSchema.parse({ ...OLD_COLUMN, type: 'sparkline' })
          .type,
      ).toBe('text');
    });

    it('should fill in the new fields for every column of a stored table', () => {
      const table = storedTableConfigSchema.parse({
        id: 't1',
        name: 'T',
        dataSourceType: 'static',
        columns: [OLD_COLUMN, { ...OLD_COLUMN, id: 'c2', type: 'link' }],
        rowActions: [],
      });

      for (const column of table.columns) {
        expect(column).toMatchObject({
          filterable: false,
          hidden: false,
          width: '',
          linkTemplate: '',
        });
      }
    });
  });
});

describe('API-backed tables', () => {
  const base = { id: 't', name: 'T' };

  it('should accept api as a data source', () => {
    expect(tableDataSourceTypeSchema.parse('api')).toBe('api');
  });

  it('should default an older stored table to no endpoint and an empty rows path', () => {
    expect(storedTableConfigSchema.parse(base)).toMatchObject({
      endpointId: null,
      rowsPath: '',
    });
  });

  it('should keep an api table as stored', () => {
    expect(
      storedTableConfigSchema.parse({
        ...base,
        dataSourceType: 'api',
        endpointId: 'e1',
        rowsPath: 'data.items',
      }),
    ).toMatchObject({
      dataSourceType: 'api',
      endpointId: 'e1',
      rowsPath: 'data.items',
    });
  });

  it('should fall back to no endpoint when it is not text', () => {
    expect(
      storedTableConfigSchema.parse({ ...base, endpointId: 5 }).endpointId,
    ).toBeNull();
  });

  it('should still fall back to static for an unknown data source', () => {
    expect(
      storedTableConfigSchema.parse({ ...base, dataSourceType: 'graphql' })
        .dataSourceType,
    ).toBe('static');
  });
});

describe('table display options', () => {
  const base = { id: 't', name: 'T' };

  it('should leave every new option unset for an older stored table', () => {
    const parsed = storedTableConfigSchema.parse(base);

    expect(parsed.columnMenu).toBeUndefined();
    expect(parsed.toolbarActions).toBeUndefined();
    expect(parsed.filters).toBeUndefined();
    expect(parsed.rowActionStyle).toBeUndefined();
    expect(parsed.refreshSeconds).toBeUndefined();
  });

  it('should keep options as stored', () => {
    const parsed = storedTableConfigSchema.parse({
      ...base,
      columnMenu: true,
      pageSizeSelector: true,
      rowCount: true,
      edgePageButtons: true,
      refreshOnFocus: true,
      refreshSeconds: 30,
      rowActionStyle: 'menu',
      toolbarActions: [
        {
          id: 'a',
          label: 'Add',
          workflowId: 'w',
          icon: 'lucidePlus',
          variant: 'default',
        },
      ],
      filters: [
        {
          id: 'f',
          columnKey: 'status',
          label: 'Status',
          mode: 'server',
          param: 'status',
        },
      ],
    });

    expect(parsed).toMatchObject({
      columnMenu: true,
      rowActionStyle: 'menu',
      refreshSeconds: 30,
      toolbarActions: [{ label: 'Add' }],
      filters: [{ mode: 'server', param: 'status' }],
    });
  });

  it('should repair an unknown row action style and a bad refresh time', () => {
    const parsed = storedTableConfigSchema.parse({
      ...base,
      rowActionStyle: 'floating',
      refreshSeconds: 'soon',
    });

    expect(parsed.rowActionStyle).toBeUndefined();
    expect(parsed.refreshSeconds).toBeUndefined();
  });

  describe('column formats', () => {
    const column = { id: 'c', key: 'k', header: 'K', type: 'text' };

    it('should leave a stored column unformatted', () => {
      const parsed = storedTableColumnSchema.parse(column);

      expect(parsed.format).toBeUndefined();
      expect(parsed.copyable).toBeUndefined();
    });

    it('should keep a format with its details', () => {
      expect(
        storedTableColumnSchema.parse({
          ...column,
          format: 'currency',
          currency: 'ZAR',
          locale: 'en-ZA',
          dateStyle: 'long',
          copyable: true,
        }),
      ).toMatchObject({
        format: 'currency',
        currency: 'ZAR',
        locale: 'en-ZA',
        dateStyle: 'long',
        copyable: true,
      });
    });

    it('should drop an unknown format or date style', () => {
      const parsed = storedTableColumnSchema.parse({
        ...column,
        format: 'bitcoin',
        dateStyle: 'epic',
      });

      expect(parsed.format).toBeUndefined();
      expect(parsed.dateStyle).toBeUndefined();
    });

    it('should keep badge colours and icons', () => {
      expect(
        storedTableColumnSchema.parse({
          ...column,
          type: 'badge',
          badgeMap: { A: 'success' },
          badgeIcons: { A: 'lucideCheck' },
        }),
      ).toMatchObject({
        badgeMap: { A: 'success' },
        badgeIcons: { A: 'lucideCheck' },
      });
    });

    it.each(['none', 'currency', 'number', 'percent', 'date', 'datetime'])(
      'should know the %s format',
      f => {
        expect(columnFormatSchema.parse(f)).toBe(f);
      },
    );
  });
});
