import { TableColumn } from '../models/table.schema';
import { generateFakeRows } from './fake-table-data';

function makeColumn(overrides: Partial<TableColumn> = {}): TableColumn {
  return {
    id: 'c1',
    key: 'value',
    header: 'Value',
    type: 'text',
    sortable: false,
    filterable: false,
    hidden: false,
    width: '',
    linkTemplate: '',
    ...overrides,
  };
}

describe('generateFakeRows', () => {
  it('should generate the requested number of rows', () => {
    const rows = generateFakeRows([makeColumn()], 3);

    expect(rows).toHaveLength(3);
  });

  it('should default to 5 rows', () => {
    const rows = generateFakeRows([makeColumn()]);

    expect(rows).toHaveLength(5);
  });

  it('should key each row by the column key', () => {
    const rows = generateFakeRows([makeColumn({ key: 'fullName' })], 1);

    expect(rows[0]).toHaveProperty('fullName');
  });

  it('should alternate booleans for a boolean column', () => {
    const rows = generateFakeRows(
      [makeColumn({ key: 'active', type: 'boolean' })],
      2,
    );

    expect(rows[0]['active']).toBe(true);
    expect(rows[1]['active']).toBe(false);
  });

  it('should generate increasing numbers for a number column', () => {
    const rows = generateFakeRows(
      [makeColumn({ key: 'count', type: 'number' })],
      2,
    );

    expect(rows[0]['count']).toBe(10);
    expect(rows[1]['count']).toBe(20);
  });

  it('should generate ISO date strings for a date column', () => {
    const rows = generateFakeRows(
      [makeColumn({ key: 'createdAt', type: 'date' })],
      1,
    );

    expect(rows[0]['createdAt']).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('should cycle through the badgeMap keys for a badge column', () => {
    const rows = generateFakeRows(
      [
        makeColumn({
          key: 'status',
          type: 'badge',
          badgeMap: { done: 'green', todo: 'gray' },
        }),
      ],
      3,
    );

    expect(rows.map(r => r['status'])).toEqual(['done', 'todo', 'done']);
  });

  it('should produce an email-looking value for an "email" key', () => {
    const rows = generateFakeRows([makeColumn({ key: 'email' })], 1);

    expect(rows[0]['email']).toContain('@example.com');
  });

  it('should fall back to "header N" for an unrecognized text key', () => {
    const rows = generateFakeRows(
      [makeColumn({ key: 'widget', header: 'Widget' })],
      2,
    );

    expect(rows[0]['widget']).toBe('Widget 1');
    expect(rows[1]['widget']).toBe('Widget 2');
  });

  it('should produce an independent value per column', () => {
    const rows = generateFakeRows(
      [makeColumn({ key: 'name' }), makeColumn({ id: 'c2', key: 'city' })],
      1,
    );

    expect(rows[0]['name']).not.toBe(rows[0]['city']);
  });

  describe('link columns', () => {
    it('should generate a distinct https URL per row', () => {
      const rows = generateFakeRows(
        [makeColumn({ key: 'website', type: 'link' })],
        3,
      );

      expect(rows.map(r => r['website'])).toEqual([
        'https://example.com/website/1',
        'https://example.com/website/2',
        'https://example.com/website/3',
      ]);
    });

    it('should make a safe slug from an awkward key', () => {
      const rows = generateFakeRows(
        [makeColumn({ key: 'My Site!', type: 'link' })],
        1,
      );

      expect(rows[0]['My Site!']).toBe('https://example.com/my-site-/1');
    });

    it('should be deterministic', () => {
      const column = makeColumn({ key: 'site', type: 'link' });

      expect(generateFakeRows([column], 4)).toEqual(
        generateFakeRows([column], 4),
      );
    });
  });
});
