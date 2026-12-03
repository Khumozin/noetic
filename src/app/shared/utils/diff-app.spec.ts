import { diffApp, MAX_DIFF_PATHS } from './diff-app';

describe('diffApp', () => {
  it('should report nothing for the same reference', () => {
    const app = { a: 1 };

    expect(diffApp(app, app)).toEqual({
      paths: [],
      structural: false,
      truncated: false,
    });
  });

  it('should report nothing for different references with equal content', () => {
    const a = { x: [{ id: '1', n: 'a' }], y: { z: 1 } };
    const b = { x: [{ id: '1', n: 'a' }], y: { z: 1 } };

    expect(diffApp(a, b).paths).toEqual([]);
  });

  it('should treat two empty arrays as equal', () => {
    expect(diffApp({ x: [] }, { x: [] }).paths).toEqual([]);
  });

  describe('value changes', () => {
    it('should report a changed primitive as a plain path', () => {
      const diff = diffApp(
        { metadata: { name: 'A' } },
        { metadata: { name: 'B' } },
      );

      expect(diff).toEqual({
        paths: ['metadata.name'],
        structural: false,
        truncated: false,
      });
    });

    it('should report every changed leaf', () => {
      const diff = diffApp({ a: 1, b: 2, c: 3 }, { a: 9, b: 2, c: 8 });

      expect(diff.paths.sort()).toEqual(['a', 'c']);
      expect(diff.structural).toBe(false);
    });

    it('should report a key that appeared or disappeared as a value change', () => {
      expect(diffApp({ a: 1 }, { a: 1, b: 2 }).paths).toEqual(['b']);
      expect(diffApp({ a: 1, b: 2 }, { a: 1 }).paths).toEqual(['b']);
    });

    it('should not descend into untouched subtrees', () => {
      const shared = new Proxy(
        { big: 1 },
        {
          ownKeys: () => {
            throw new Error('walked into an untouched subtree');
          },
        },
      );

      expect(() => diffApp({ shared, v: 1 }, { shared, v: 2 })).not.toThrow();
    });
  });

  describe('arrays with ids', () => {
    const item = (id: string, name = id) => ({ id, name });

    it('should address items by id, not index', () => {
      const diff = diffApp(
        { workflows: [item('w1'), item('w2')] },
        { workflows: [item('w1'), item('w2', 'renamed')] },
      );

      expect(diff.paths).toEqual(['workflows[w2].name']);
      expect(diff.structural).toBe(false);
    });

    it('should keep the same path for an item after it moves', () => {
      const before = diffApp(
        { l: [item('a'), item('b')] },
        { l: [item('a'), item('b', 'x')] },
      );
      const after = diffApp(
        { l: [item('b'), item('a')] },
        { l: [item('b', 'x'), item('a')] },
      );

      expect(before.paths).toEqual(['l[b].name']);
      expect(after.paths).toEqual(['l[b].name']);
    });

    it('should mark an added item as structural', () => {
      const diff = diffApp({ l: [item('a')] }, { l: [item('a'), item('b')] });

      expect(diff).toMatchObject({ paths: ['l[b]'], structural: true });
    });

    it('should mark a removed item as structural', () => {
      const diff = diffApp({ l: [item('a'), item('b')] }, { l: [item('a')] });

      expect(diff).toMatchObject({ paths: ['l[b]'], structural: true });
    });

    it('should mark a pure reorder as structural', () => {
      const diff = diffApp(
        { l: [item('a'), item('b')] },
        { l: [item('b'), item('a')] },
      );

      expect(diff).toEqual({
        paths: ['l#order'],
        structural: true,
        truncated: false,
      });
    });

    it('should go from empty to populated as structural', () => {
      const diff = diffApp({ l: [] }, { l: [item('a')] });

      expect(diff).toMatchObject({ paths: ['l[a]'], structural: true });
    });

    it('should walk nested id arrays (rows and fields)', () => {
      const make = (label: string) => ({
        rows: [{ id: 'r1', fields: [{ id: 'f1', label }] }],
      });

      expect(diffApp(make('A'), make('B')).paths).toEqual([
        'rows[r1].fields[f1].label',
      ]);
    });
  });

  describe('arrays without ids', () => {
    it('should address items by index', () => {
      const diff = diffApp(
        { o: [{ v: 'a' }, { v: 'b' }] },
        { o: [{ v: 'a' }, { v: 'z' }] },
      );

      expect(diff).toMatchObject({ paths: ['o[1].v'], structural: false });
    });

    it('should mark a length change as structural', () => {
      const diff = diffApp({ o: ['a'] }, { o: ['a', 'b'] });

      expect(diff.paths).toEqual(['o#length']);
      expect(diff.structural).toBe(true);
    });
  });

  describe('replacements', () => {
    it('should mark a primitive replaced by an object as structural', () => {
      const diff = diffApp({ v: null }, { v: { a: 1 } });

      expect(diff).toMatchObject({ paths: ['v'], structural: true });
    });

    it('should mark an array replaced by an object as structural', () => {
      expect(diffApp({ v: [] }, { v: {} }).structural).toBe(true);
    });
  });

  describe('truncation', () => {
    it('should stop at the cap and say it was cut short', () => {
      const wide = (offset: number) =>
        Object.fromEntries(
          Array.from({ length: MAX_DIFF_PATHS + 10 }, (_, i) => [
            `k${i}`,
            i + offset,
          ]),
        );

      const diff = diffApp(wide(0), wide(1));

      expect(diff.truncated).toBe(true);
      expect(diff.paths).toHaveLength(MAX_DIFF_PATHS);
    });
  });
});
