/**
 * Runs `callback` inside a view transition when the browser supports the
 * View Transitions API, so DOM changes it makes (e.g. reordering rows)
 * animate instead of jumping. Falls back to calling it directly otherwise.
 */
export function startViewTransition(callback: () => void): void {
  if (!document.startViewTransition) {
    callback();
    return;
  }
  document.startViewTransition(callback);
}
