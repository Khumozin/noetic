import { inject, InjectionToken, Signal } from '@angular/core';
import { Variables } from './api-call';

/**
 * Variables a surface was opened with, e.g. the row a dialog was opened for
 * (`row.accountId`). A dialog provides it for everything inside it, so the
 * text, the data sources and the tables in its page can use `${row.accountId}`.
 * Absent outside such a surface.
 */
export const PAGE_VARIABLES = new InjectionToken<Signal<Variables>>(
  'PAGE_VARIABLES',
);

/** The variables of the surface this is called in, or undefined when there are none. */
export function injectPageVariables(): Signal<Variables> | null {
  return inject(PAGE_VARIABLES, { optional: true });
}
