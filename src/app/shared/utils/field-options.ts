import { computed, effect, inject, Signal, untracked } from '@angular/core';
import { FormField, OptionItem } from '../models/field';
import { ApiDataService } from '../services/api-data-service';
import { getByPath, valueToString } from './api-call';
import { injectPageVariables } from './page-variables';

export type OptionsStatus = 'static' | 'loading' | 'error' | 'ready';

/**
 * Turns the response of an endpoint into options: `listPath` finds the list,
 * `labelPath` what is shown and `valuePath` what is stored (each empty = the
 * item itself). Items that give no value are left out.
 */
export function optionsFromResponse(
  data: unknown,
  listPath: string,
  labelPath: string,
  valuePath: string,
): OptionItem<string>[] {
  const list = getByPath(data, listPath);
  if (!Array.isArray(list)) return [];
  const options: OptionItem<string>[] = [];
  for (const item of list) {
    const value = valueToString(getByPath(item, valuePath));
    if (value === '') continue;
    const label = valueToString(getByPath(item, labelPath)) || value;
    options.push({ label, value });
  }
  return options;
}

/**
 * The options a select or radio group offers: its own list, or, when it names
 * an endpoint, what that endpoint returns (loaded when the field appears, and
 * shared with anything else showing the same endpoint). Call where a field is
 * created (it injects).
 */
export function fieldOptions(field: Signal<FormField>) {
  const data = inject(ApiDataService);
  const variables = injectPageVariables();

  effect(() => {
    const id = field().optionsEndpointId;
    const vars = variables?.();
    data.epoch(); // load again after the data was cleared
    if (id) untracked(() => data.load(id, false, vars));
  });

  const entry = computed(() => {
    const id = field().optionsEndpointId;
    return id ? data.entry(id, variables?.()) : undefined;
  });

  const status = computed<OptionsStatus>(() => {
    if (!field().optionsEndpointId) return 'static';
    return entry()?.status ?? 'loading';
  });

  const options = computed<OptionItem[]>(() => {
    const f = field();
    if (!f.optionsEndpointId) return f.options ?? [];
    const e = entry();
    if (!e || e.data === null || e.data === undefined) return [];
    return optionsFromResponse(
      e.data,
      f.optionsPath ?? '',
      f.optionLabelPath ?? '',
      f.optionValuePath ?? '',
    );
  });

  return { options, status, error: computed(() => entry()?.error ?? null) };
}
