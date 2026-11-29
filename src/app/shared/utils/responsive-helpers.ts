/**
 * The breakpoints a responsive field setting can vary across.
 * There is no viewport switcher in the canvas yet, so callers default to 'lg'.
 */
export type ViewportSize = 'sm' | 'md' | 'lg';

/** Type guard for a responsive object with sm, md, lg keys. */
export function isResponsiveValue<T>(
  value: unknown,
): value is { sm: T; md: T; lg: T } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'sm' in value &&
    'md' in value &&
    'lg' in value
  );
}

/**
 * Resolves a potentially responsive value for one viewport.
 * A plain (non-responsive) value is returned as-is; `undefined` falls back
 * to `defaultValue`.
 */
export function getValueForViewport<T>(
  value: T | { sm: T; md: T; lg: T } | undefined,
  viewport: ViewportSize,
  defaultValue: T,
): T {
  if (value === undefined) return defaultValue;
  if (isResponsiveValue<T>(value)) return value[viewport];
  return value;
}

/**
 * Classes for a field-preview's label when stacked above its control.
 * `HlmFieldLabel` forces `flex w-fit` unconditionally, which makes
 * text-align a no-op unless overridden — so Label Alignment has somewhere
 * to move the text. A no-op (empty string) when the label sits beside the
 * control instead, since alignment only applies to the stacked layout.
 */
export function getLabelAlignmentClass(
  labelPosition: string,
  labelAlignment: string,
): string {
  if (labelPosition !== 'top') return '';

  const align =
    labelAlignment === 'alignCenter'
      ? 'text-center'
      : labelAlignment === 'alignRight'
        ? 'text-right'
        : 'text-left';

  return `!block !w-full ${align}`;
}
