import { TableColumn } from '../models/table.schema';
import {
  cellText,
  columnWidth,
  resolveLinkHref,
  rowValue,
  rowVariables,
} from './table-cell';

function col(overrides: Partial<TableColumn> = {}): TableColumn {
  return {
    id: 'c1',
    key: 'url',
    header: 'URL',
    type: 'link',
    sortable: false,
    filterable: false,
    hidden: false,
    width: '',
    linkTemplate: '',
    ...overrides,
  };
}

describe('cellText', () => {
  it('should stringify a value', () => {
    expect(cellText({ n: 42 }, col({ key: 'n', type: 'number' }))).toBe('42');
  });

  it('should be blank for a missing or null value', () => {
    expect(cellText({}, col({ key: 'n' }))).toBe('');
    expect(cellText({ n: null }, col({ key: 'n' }))).toBe('');
  });

  it('should read booleans as Yes / No', () => {
    const column = col({ key: 'b', type: 'boolean' });

    expect(cellText({ b: true }, column)).toBe('Yes');
    expect(cellText({ b: false }, column)).toBe('No');
    expect(cellText({}, column)).toBe('No');
  });
});

describe('columnWidth', () => {
  it('should be automatic when empty or blank', () => {
    expect(columnWidth(col({ width: '' }))).toBeNull();
    expect(columnWidth(col({ width: '   ' }))).toBeNull();
  });

  it.each([
    ['120px', '120px'],
    ['20%', '20%'],
    ['8rem', '8rem'],
    ['10em', '10em'],
    ['12ch', '12ch'],
    ['12.5px', '12.5px'],
    ['  200px  ', '200px'],
  ])('should accept the length %j', (width, expected) => {
    expect(columnWidth(col({ width }))).toBe(expected);
  });

  it('should read a bare number as pixels', () => {
    expect(columnWidth(col({ width: '150' }))).toBe('150px');
    expect(columnWidth(col({ width: '99.5' }))).toBe('99.5px');
  });

  it.each([
    'wide',
    'px',
    '-10px',
    '10 px',
    '10vw',
    'calc(100% - 4px)',
    '10px; color: red',
    'url(x)',
    '1e3px',
  ])('should ignore %j rather than emit odd CSS', width => {
    expect(columnWidth(col({ width }))).toBeNull();
  });
});

describe('resolveLinkHref', () => {
  describe('with a template', () => {
    it('should fill each {{key}} from the row', () => {
      const column = col({
        linkTemplate: 'https://example.com/{{org}}/{{id}}',
      });

      expect(resolveLinkHref({ org: 'acme', id: 7 }, column)).toBe(
        'https://example.com/acme/7',
      );
    });

    it('should tolerate spaces inside the braces', () => {
      const column = col({ linkTemplate: 'https://example.com/{{ id }}' });

      expect(resolveLinkHref({ id: 7 }, column)).toBe('https://example.com/7');
    });

    it('should fill the same key twice', () => {
      const column = col({ linkTemplate: 'https://e.com/{{id}}/{{id}}' });

      expect(resolveLinkHref({ id: 3 }, column)).toBe('https://e.com/3/3');
    });

    it('should leave a key the row lacks empty', () => {
      const column = col({ linkTemplate: 'https://e.com/{{missing}}/x' });

      expect(resolveLinkHref({}, column)).toBe('https://e.com//x');
    });

    it('should leave a null value empty', () => {
      const column = col({ linkTemplate: 'https://e.com/{{id}}' });

      expect(resolveLinkHref({ id: null }, column)).toBe('https://e.com/');
    });

    it('should URL-encode values so they cannot change the URL', () => {
      const column = col({ linkTemplate: 'https://e.com/search?q={{q}}' });

      expect(resolveLinkHref({ q: 'a b&c=d/../#x' }, column)).toBe(
        'https://e.com/search?q=a%20b%26c%3Dd%2F..%2F%23x',
      );
    });

    it('should not let a value smuggle in a scheme', () => {
      const column = col({ linkTemplate: '{{target}}' });

      // encoded, so it no longer reads as a scheme: not a safe link
      expect(
        resolveLinkHref({ target: 'javascript:alert(1)' }, column),
      ).toBeNull();
    });

    it('should support relative paths, fragments, mailto and tel', () => {
      expect(
        resolveLinkHref({ id: 1 }, col({ linkTemplate: '/users/{{id}}' })),
      ).toBe('/users/1');
      expect(
        resolveLinkHref({ id: 1 }, col({ linkTemplate: '#row-{{id}}' })),
      ).toBe('#row-1');
      expect(
        resolveLinkHref({ e: 'a@b.c' }, col({ linkTemplate: 'mailto:{{e}}' })),
      ).toBe('mailto:a%40b.c');
      expect(
        resolveLinkHref({ p: '555' }, col({ linkTemplate: 'tel:{{p}}' })),
      ).toBe('tel:555');
    });

    it('should ignore surrounding whitespace in the template', () => {
      const column = col({ linkTemplate: '  https://e.com/{{id}}  ' });

      expect(resolveLinkHref({ id: 1 }, column)).toBe('https://e.com/1');
    });
  });

  describe('without a template', () => {
    it("should use the cell's own value as the URL", () => {
      const column = col({ key: 'site' });

      expect(resolveLinkHref({ site: 'https://example.com' }, column)).toBe(
        'https://example.com',
      );
    });

    it('should not encode the value', () => {
      const column = col({ key: 'site' });

      expect(
        resolveLinkHref({ site: 'https://example.com/a b?x=1&y=2' }, column),
      ).toBe('https://example.com/a b?x=1&y=2');
    });

    it('should be null for an empty or missing value', () => {
      expect(resolveLinkHref({ url: '' }, col())).toBeNull();
      expect(resolveLinkHref({}, col())).toBeNull();
    });
  });

  describe('which URLs may be followed', () => {
    const link = (value: string) =>
      resolveLinkHref({ url: value }, col({ key: 'url' }));

    it.each([
      'https://example.com',
      'http://example.com',
      'HTTPS://EXAMPLE.COM',
      'mailto:a@b.c',
      'tel:+15551234',
      '/relative/path',
      '#section',
    ])('should allow %j', value => {
      expect(link(value)).toBe(value);
    });

    it.each([
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      ' javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'ftp://example.com',
      'example.com',
      'relative/path',
      'blob:https://example.com/x',
    ])('should refuse %j', value => {
      expect(link(value)).toBeNull();
    });
  });
});

describe('rowValue and nested keys', () => {
  it('should read a plain key', () => {
    expect(rowValue({ a: 1 }, 'a')).toBe(1);
  });

  it('should read into nested data with a dotted key', () => {
    expect(rowValue({ owner: { name: 'Ada' } }, 'owner.name')).toBe('Ada');
  });

  it('should prefer a key spelled exactly with the dot', () => {
    expect(rowValue({ 'a.b': 1, a: { b: 2 } }, 'a.b')).toBe(1);
  });

  it('should be undefined for a missing path', () => {
    expect(rowValue({ a: 1 }, 'a.b.c')).toBeUndefined();
  });

  it('should not follow prototype keys', () => {
    expect(rowValue({}, 'constructor.name')).toBeUndefined();
    expect(rowValue({}, '__proto__')).toBeUndefined();
  });

  it('should show nested values in a cell', () => {
    expect(
      cellText(
        { owner: { name: 'Ada' } },
        col({ key: 'owner.name', type: 'text' }),
      ),
    ).toBe('Ada');
  });

  it('should fill a link template from nested data', () => {
    expect(
      resolveLinkHref(
        { owner: { id: 'a b' } },
        col({ linkTemplate: 'https://x.test/{{owner.id}}' }),
      ),
    ).toBe('https://x.test/a%20b');
  });
});

describe('rowVariables', () => {
  it('should prefix each value with row.', () => {
    expect(rowVariables({ id: 7, name: 'Ada' })).toEqual({
      'row.id': '7',
      'row.name': 'Ada',
    });
  });

  it('should write booleans and nothing as text', () => {
    expect(rowVariables({ ok: true, none: null, gone: undefined })).toEqual({
      'row.ok': 'true',
      'row.none': '',
      'row.gone': '',
    });
  });

  it('should flatten nested objects with dots', () => {
    expect(rowVariables({ owner: { name: 'Ada', tag: { id: 1 } } })).toEqual({
      'row.owner.name': 'Ada',
      'row.owner.tag.id': '1',
    });
  });

  it('should write a list as JSON', () => {
    expect(rowVariables({ tags: ['a', 'b'] })).toEqual({
      'row.tags': '["a","b"]',
    });
  });

  it('should stop flattening at a sensible depth', () => {
    const deep = rowVariables({ a: { b: { c: { d: 1 } } } });

    expect(deep['row.a.b.c']).toBe('{"d":1}');
  });

  it('should be empty for an empty row', () => {
    expect(rowVariables({})).toEqual({});
  });
});
