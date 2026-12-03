/**
 * Where two versions of an app differ, as a list of paths. Built for the
 * undo history, which needs to know what an edit touched so that rapid edits
 * to the same field can merge into one step.
 *
 * - Arrays whose items all have a string `id` are matched by id, not index,
 *   so the path for a field survives reordering (`rows[r1].fields[f2].label`).
 * - A path is a plain value change (typing in a field) or a structural one
 *   (an item added or removed, a list reordered, a value replaced by an
 *   object). Structural paths contain `[id]` of the added/removed item, or
 *   `#order` / `#length`.
 * - Untouched subtrees are skipped by reference, so diffing a large app after
 *   a small edit only visits what changed.
 */
export interface AppDiff {
  paths: string[];
  /** At least one path is structural, so the edit is never merged. */
  structural: boolean;
  /** More than `MAX_PATHS` differences: too broad to describe or merge. */
  truncated: boolean;
}

export const MAX_DIFF_PATHS = 25;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasId(value: unknown): value is { id: string } {
  return isRecord(value) && typeof value['id'] === 'string';
}

function isObjectLike(value: unknown): boolean {
  return typeof value === 'object' && value !== null;
}

export function diffApp(before: unknown, after: unknown): AppDiff {
  const diff: AppDiff = { paths: [], structural: false, truncated: false };
  walk(before, after, '', diff);
  return diff;
}

function add(diff: AppDiff, path: string, structural: boolean): void {
  if (diff.paths.length >= MAX_DIFF_PATHS) {
    diff.truncated = true;
    return;
  }
  diff.paths.push(path);
  if (structural) diff.structural = true;
}

function child(path: string, key: string): string {
  return path ? `${path}.${key}` : key;
}

function walk(a: unknown, b: unknown, path: string, diff: AppDiff): void {
  if (diff.truncated || a === b) return;

  if (Array.isArray(a) && Array.isArray(b)) {
    walkArrays(a, b, path, diff);
    return;
  }

  if (isRecord(a) && isRecord(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of keys) walk(a[key], b[key], child(path, key), diff);
    return;
  }

  // two different primitives is a value change; anything involving an
  // object or array that we couldn't walk is a replacement
  add(diff, path, isObjectLike(a) || isObjectLike(b));
}

function walkArrays(
  a: unknown[],
  b: unknown[],
  path: string,
  diff: AppDiff,
): void {
  const keyed = a.length + b.length > 0 && a.every(hasId) && b.every(hasId);

  if (!keyed) {
    if (a.length !== b.length) add(diff, `${path}#length`, true);
    const common = Math.min(a.length, b.length);
    for (let i = 0; i < common; i++) walk(a[i], b[i], `${path}[${i}]`, diff);
    return;
  }

  const byIdA = new Map((a as { id: string }[]).map(item => [item.id, item]));
  const byIdB = new Map((b as { id: string }[]).map(item => [item.id, item]));
  let membershipChanged = false;

  for (const [id, itemA] of byIdA) {
    const itemB = byIdB.get(id);
    if (itemB === undefined) {
      membershipChanged = true;
      add(diff, `${path}[${id}]`, true);
    } else {
      walk(itemA, itemB, `${path}[${id}]`, diff);
    }
  }
  for (const id of byIdB.keys()) {
    if (!byIdA.has(id)) {
      membershipChanged = true;
      add(diff, `${path}[${id}]`, true);
    }
  }

  if (
    !membershipChanged &&
    (a as { id: string }[]).some(
      (item, i) => item.id !== (b[i] as { id: string }).id,
    )
  ) {
    add(diff, `${path}#order`, true);
  }
}
