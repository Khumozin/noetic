import { effect, inject, signal, Signal, WritableSignal } from '@angular/core';
import { PageArgsService } from '../services/page-args-service';
import { Variables } from './api-call';
import { PAGE_VARIABLES } from './page-variables';

/** Provide on a component that shows a whole page, so the blocks inside can read what the page was opened with. */
export const PAGE_ARGS_PROVIDERS = [
  { provide: PAGE_VARIABLES, useFactory: () => signal<Variables>({}) },
];

/**
 * Keeps the variables of the surface (provided by `PAGE_ARGS_PROVIDERS`)
 * equal to what the page named by `pageId` was opened with. Call in the
 * constructor of the component that provides them.
 */
export function bindPageArgs(pageId: Signal<string | null | undefined>): void {
  const target = inject(PAGE_VARIABLES) as WritableSignal<Variables>;
  const args = inject(PageArgsService);
  effect(() => {
    const id = pageId();
    target.set(id ? args.variablesFor(id) : {});
  });
}
