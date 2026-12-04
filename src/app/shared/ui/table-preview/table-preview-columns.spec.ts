import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { TableColumn, TableConfig } from '../../models/table.schema';
import { TablePreview } from './table-preview';

function col(overrides: Partial<TableColumn> = {}): TableColumn {
  return {
    id: 'c1',
    key: 'name',
    header: 'Name',
    type: 'text',
    sortable: false,
    filterable: false,
    hidden: false,
    width: '',
    linkTemplate: '',
    ...overrides,
  };
}

function makeTable(overrides: Partial<TableConfig> = {}): TableConfig {
  return {
    id: 't1',
    name: 'Users',
    dataSourceType: 'static',
    staticData: [],
    endpointId: null,
    rowsPath: '',
    columns: [],
    rowActions: [],
    paginated: false,
    pageSize: 10,
    searchable: false,
    ...overrides,
  };
}

const PEOPLE = [
  { name: 'Alice', city: 'Austin', active: true, secret: 'zzz-1' },
  { name: 'Bob', city: 'Boston', active: false, secret: 'zzz-2' },
  { name: 'Carol', city: 'Austin', active: false, secret: 'zzz-3' },
  { name: 'alan', city: 'Denver', active: true, secret: 'zzz-4' },
];

describe('TablePreview columns', () => {
  let fixture: ComponentFixture<TablePreview>;
  let el: HTMLElement;

  async function render(table: TableConfig) {
    fixture = TestBed.createComponent(TablePreview);
    fixture.componentRef.setInput('table', table);
    el = fixture.nativeElement;
    await fixture.whenStable();
  }

  async function update(table: TableConfig) {
    fixture.componentRef.setInput('table', table);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [TablePreview],
    }).compileComponents();
  });

  afterEach(() => vi.unstubAllGlobals());

  const headers = () =>
    Array.from(el.querySelectorAll('th')).map(h => h.textContent?.trim());
  const rows = () =>
    Array.from(el.querySelectorAll('tbody tr')).map(tr =>
      Array.from(tr.querySelectorAll('td')).map(td => td.textContent?.trim()),
    );
  const names = () => rows().map(r => r[0]);
  const filterBox = (id: string) =>
    el.querySelector<HTMLInputElement>(`[data-cy="table-filter-${id}"]`);

  async function typeFilter(id: string, value: string) {
    const box = filterBox(id)!;
    box.value = value;
    box.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function typeSearch(value: string) {
    const box = el.querySelector<HTMLInputElement>('[data-cy=table-search]')!;
    box.value = value;
    box.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  describe('hidden columns', () => {
    const table = () =>
      makeTable({
        staticData: PEOPLE,
        columns: [
          col({ id: 'n', key: 'name', header: 'Name' }),
          col({ id: 's', key: 'secret', header: 'Secret', hidden: true }),
          col({ id: 'c', key: 'city', header: 'City' }),
        ],
      });

    it('should not render the header or cells of a hidden column', async () => {
      await render(table());

      expect(headers()).toEqual(['Name', 'City']);
      expect(rows()[0]).toEqual(['Alice', 'Austin']);
      expect(el.textContent).not.toContain('zzz-1');
    });

    it('should show the column again when it is unhidden', async () => {
      await render(table());

      await update(
        makeTable({
          ...table(),
          columns: table().columns.map(c => ({ ...c, hidden: false })),
        }),
      );

      expect(headers()).toEqual(['Name', 'Secret', 'City']);
    });

    it('should size the empty-state cell to the visible columns', async () => {
      await render(makeTable({ ...table(), staticData: [] }));

      expect(el.querySelector('td[colspan]')!.getAttribute('colspan')).toBe(
        '2',
      );
    });

    it('should count the actions column in that width', async () => {
      await render(
        makeTable({
          ...table(),
          staticData: [],
          rowActions: [{ id: 'a', label: 'Edit', workflowId: null }],
        }),
      );

      expect(el.querySelector('td[colspan]')!.getAttribute('colspan')).toBe(
        '3',
      );
    });

    it('should keep hidden data out of the search', async () => {
      await render(makeTable({ ...table(), searchable: true }));

      await typeSearch('zzz-2');

      expect(rows()).toEqual([['No rows.']]);
    });

    it('should still search the visible columns', async () => {
      await render(makeTable({ ...table(), searchable: true }));

      await typeSearch('boston');

      expect(names()).toEqual(['Bob']);
    });

    it('should not show a filter box for a hidden filterable column', async () => {
      await render(
        makeTable({
          ...table(),
          columns: [
            col({ id: 'n', key: 'name', header: 'Name' }),
            col({
              id: 's',
              key: 'secret',
              header: 'Secret',
              hidden: true,
              filterable: true,
            }),
          ],
        }),
      );

      expect(filterBox('s')).toBeNull();
    });

    it('should render nothing for the columns when all are hidden', async () => {
      await render(
        makeTable({
          staticData: PEOPLE,
          columns: [col({ hidden: true })],
        }),
      );

      expect(headers()).toEqual([]);
    });
  });

  describe('column width', () => {
    const widthOf = (header: string) =>
      Array.from(el.querySelectorAll<HTMLElement>('th')).find(
        h => h.textContent?.trim() === header,
      )!.style.width;

    it('should apply a CSS length to the header', async () => {
      await render(
        makeTable({
          columns: [
            col({ id: 'a', header: 'A', width: '120px' }),
            col({ id: 'b', header: 'B', width: '25%' }),
          ],
        }),
      );

      expect(widthOf('A')).toBe('120px');
      expect(widthOf('B')).toBe('25%');
    });

    it('should read a bare number as pixels', async () => {
      await render(makeTable({ columns: [col({ header: 'A', width: '90' })] }));

      expect(widthOf('A')).toBe('90px');
    });

    it('should leave the width automatic when empty or invalid', async () => {
      await render(
        makeTable({
          columns: [
            col({ id: 'a', header: 'A', width: '' }),
            col({ id: 'b', header: 'B', width: 'huge; color: red' }),
          ],
        }),
      );

      expect(widthOf('A')).toBe('');
      expect(widthOf('B')).toBe('');
    });
  });

  describe('per-column filters', () => {
    const table = (overrides: Partial<TableConfig> = {}) =>
      makeTable({
        staticData: PEOPLE,
        columns: [
          col({ id: 'n', key: 'name', header: 'Name', filterable: true }),
          col({ id: 'c', key: 'city', header: 'City', filterable: true }),
          col({
            id: 'a',
            key: 'active',
            header: 'Active',
            type: 'boolean',
            filterable: true,
          }),
          col({ id: 'x', key: 'secret', header: 'Secret' }),
        ],
        ...overrides,
      });

    it('should show a filter box only for filterable columns', async () => {
      await render(table());

      expect(filterBox('n')).not.toBeNull();
      expect(filterBox('c')).not.toBeNull();
      expect(filterBox('x')).toBeNull();
    });

    it('should label each filter box for assistive tech', async () => {
      await render(table());

      expect(filterBox('n')!.getAttribute('aria-label')).toBe('Filter Name');
      expect(filterBox('c')!.getAttribute('aria-label')).toBe('Filter City');
    });

    it('should show every row until something is typed', async () => {
      await render(table());

      expect(names()).toEqual(['Alice', 'Bob', 'Carol', 'alan']);
    });

    it('should keep rows whose cell contains the text, ignoring case', async () => {
      await render(table());

      await typeFilter('n', 'AL');

      expect(names()).toEqual(['Alice', 'alan']);
    });

    it('should match anywhere in the text, not just the start', async () => {
      await render(table());

      await typeFilter('n', 'ob');

      expect(names()).toEqual(['Bob']);
    });

    it('should ignore leading and trailing spaces in the filter', async () => {
      await render(table());

      await typeFilter('n', '  bob  ');

      expect(names()).toEqual(['Bob']);
    });

    it('should combine filters on different columns (and)', async () => {
      await render(table());

      await typeFilter('c', 'austin');
      expect(names()).toEqual(['Alice', 'Carol']);

      await typeFilter('n', 'car');
      expect(names()).toEqual(['Carol']);
    });

    it('should filter a boolean column by its Yes / No text', async () => {
      await render(table());

      await typeFilter('a', 'yes');

      expect(names()).toEqual(['Alice', 'alan']);
    });

    it('should restore the rows when the filter is cleared', async () => {
      await render(table());
      await typeFilter('n', 'bob');

      await typeFilter('n', '');

      expect(names()).toEqual(['Alice', 'Bob', 'Carol', 'alan']);
    });

    it('should say so when nothing matches', async () => {
      await render(table());

      await typeFilter('n', 'nobody');

      expect(rows()).toEqual([['No rows.']]);
    });

    it('should combine with the search box (and)', async () => {
      await render(table({ searchable: true }));

      await typeSearch('austin');
      await typeFilter('n', 'carol');

      expect(names()).toEqual(['Carol']);
    });

    it('should keep each column filter separate', async () => {
      await render(table());

      await typeFilter('n', 'alice');
      await typeFilter('c', 'denver');

      expect(rows()).toEqual([['No rows.']]);
      expect(filterBox('n')!.value).toBe('alice');
      expect(filterBox('c')!.value).toBe('denver');
    });

    it('should stop applying a filter once the column is not filterable', async () => {
      await render(table());
      await typeFilter('n', 'bob');
      expect(names()).toEqual(['Bob']);

      await update(
        table({
          columns: table().columns.map(c => ({ ...c, filterable: false })),
        }),
      );

      expect(names()).toEqual(['Alice', 'Bob', 'Carol', 'alan']);
    });

    it('should stop applying a filter once the column is hidden', async () => {
      await render(table());
      await typeFilter('n', 'bob');

      await update(
        table({
          columns: table().columns.map(c =>
            c.id === 'n' ? { ...c, hidden: true } : c,
          ),
        }),
      );

      expect(rows().length).toBe(4);
    });

    it('should resume the old filter text if the column becomes filterable again', async () => {
      await render(table());
      await typeFilter('n', 'bob');
      await update(
        table({
          columns: table().columns.map(c => ({ ...c, filterable: false })),
        }),
      );

      await update(table());

      expect(filterBox('n')!.value).toBe('bob');
      expect(names()).toEqual(['Bob']);
    });

    it('should work with the fake data source', async () => {
      await render(
        makeTable({
          dataSourceType: 'fake',
          columns: [
            col({ id: 'n', key: 'name', header: 'Name', filterable: true }),
          ],
        }),
      );
      const all = names().length;

      await typeFilter('n', 'alex');

      expect(all).toBe(5);
      expect(names().length).toBeGreaterThan(0);
      expect(names().every(n => n?.toLowerCase().includes('alex'))).toBe(true);
    });

    describe('with pagination', () => {
      const paged = () =>
        table({
          paginated: true,
          pageSize: 2,
          staticData: Array.from({ length: 7 }, (_, i) => ({
            name: i < 5 ? `match ${i}` : `other ${i}`,
            city: 'x',
            active: true,
            secret: '',
          })),
        });
      const pageLabel = () => el.textContent!.match(/Page \d+ of \d+/)?.[0];
      const next = () =>
        el.querySelector<HTMLButtonElement>('[data-cy=table-next-page]')!;

      it('should go back to page one when a filter changes', async () => {
        await render(paged());
        next().click();
        await fixture.whenStable();
        next().click();
        await fixture.whenStable();
        expect(pageLabel()).toBe('Page 3 of 4');

        await typeFilter('n', 'match');

        expect(pageLabel()).toBe('Page 1 of 3');
      });

      it('should go back to page one when the search changes', async () => {
        await render({ ...paged(), searchable: true });
        next().click();
        await fixture.whenStable();
        expect(pageLabel()).toBe('Page 2 of 4');

        await typeSearch('match');

        expect(pageLabel()).toBe('Page 1 of 3');
      });
    });
  });

  describe('link columns', () => {
    const links = () =>
      Array.from(
        el.querySelectorAll<HTMLAnchorElement>('[data-cy=table-link]'),
      );
    const SITES = [
      { id: 7, name: 'Acme', site: 'https://acme.example' },
      { id: 8, name: 'Bad', site: 'javascript:alert(1)' },
      { id: 9, name: 'Blank', site: '' },
    ];

    it('should render the cell as a link built from the template', async () => {
      await render(
        makeTable({
          staticData: SITES,
          columns: [
            col({
              id: 'l',
              key: 'name',
              type: 'link',
              linkTemplate: 'https://app.example/users/{{id}}',
            }),
          ],
        }),
      );

      expect(links()).toHaveLength(3);
      expect(links()[0].getAttribute('href')).toBe(
        'https://app.example/users/7',
      );
      expect(links()[1].getAttribute('href')).toBe(
        'https://app.example/users/8',
      );
    });

    it('should show the cell value as the link text', async () => {
      await render(
        makeTable({
          staticData: SITES,
          columns: [
            col({ key: 'name', type: 'link', linkTemplate: '/u/{{id}}' }),
          ],
        }),
      );

      expect(links()[0].textContent).toContain('Acme');
    });

    it('should open links in a new tab without leaking the opener', async () => {
      await render(
        makeTable({
          staticData: [SITES[0]],
          columns: [col({ key: 'site', type: 'link' })],
        }),
      );

      const link = links()[0];
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    });

    it('should tell assistive tech the link opens a new tab', async () => {
      await render(
        makeTable({
          staticData: [SITES[0]],
          columns: [col({ key: 'site', type: 'link' })],
        }),
      );

      const hint = links()[0].querySelector('.sr-only');
      expect(hint?.textContent).toContain('opens in a new tab');
    });

    it("should use the cell's own value as the URL when there is no template", async () => {
      await render(
        makeTable({
          staticData: [SITES[0]],
          columns: [col({ key: 'site', type: 'link' })],
        }),
      );

      expect(links()[0].getAttribute('href')).toBe('https://acme.example');
    });

    it('should not link a URL that is not safe to follow', async () => {
      await render(
        makeTable({
          staticData: [SITES[1]],
          columns: [col({ key: 'site', type: 'link' })],
        }),
      );

      expect(links()).toHaveLength(0);
      expect(el.textContent).toContain('javascript:alert(1)'); // plain text
    });

    it('should not link a blank value', async () => {
      await render(
        makeTable({
          staticData: [SITES[2]],
          columns: [col({ key: 'site', type: 'link' })],
        }),
      );

      expect(links()).toHaveLength(0);
    });

    it('should fall back to the URL as text when the value is empty but the template resolves', async () => {
      await render(
        makeTable({
          staticData: [{ id: 5, label: '' }],
          columns: [
            col({ key: 'label', type: 'link', linkTemplate: '/item/{{id}}' }),
          ],
        }),
      );

      expect(links()[0].textContent).toContain('/item/5');
    });

    it('should URL-encode row values placed in the template', async () => {
      await render(
        makeTable({
          staticData: [{ q: 'a b&c', label: 'Search' }],
          columns: [
            col({
              key: 'label',
              type: 'link',
              linkTemplate: 'https://s.example/?q={{q}}',
            }),
          ],
        }),
      );

      expect(links()[0].getAttribute('href')).toBe(
        'https://s.example/?q=a%20b%26c',
      );
    });

    it('should not turn other column types into links', async () => {
      await render(
        makeTable({
          staticData: [SITES[0]],
          columns: [col({ key: 'site', type: 'text' })],
        }),
      );

      expect(links()).toHaveLength(0);
      expect(el.textContent).toContain('https://acme.example');
    });

    it('should generate link values for the fake data source', async () => {
      await render(
        makeTable({
          dataSourceType: 'fake',
          columns: [col({ key: 'website', header: 'Website', type: 'link' })],
        }),
      );

      expect(links()).toHaveLength(5);
      expect(links()[0].getAttribute('href')).toBe(
        'https://example.com/website/1',
      );
    });

    it('should not render a link in a hidden column', async () => {
      await render(
        makeTable({
          staticData: [SITES[0]],
          columns: [col({ key: 'site', type: 'link', hidden: true })],
        }),
      );

      expect(links()).toHaveLength(0);
    });

    it('should be filterable by the link text', async () => {
      await render(
        makeTable({
          staticData: SITES,
          columns: [
            col({
              id: 'l',
              key: 'name',
              type: 'link',
              linkTemplate: '/u/{{id}}',
              filterable: true,
            }),
          ],
        }),
      );

      await typeFilter('l', 'acme');

      expect(links()).toHaveLength(1);
    });
  });
});
