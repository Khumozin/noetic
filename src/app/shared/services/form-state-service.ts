import { effect, inject, Service, signal, untracked } from '@angular/core';
import { AppService } from './app-service';

/**
 * What the user has typed or chosen in the previewed app's forms, by the
 * field's variable name (see `fieldVariableName`), plus the problems found
 * when a form was submitted. Lives only while the app is open: never saved,
 * exported or put in undo history. Names are shared across the whole app, so
 * a dialog's form and a page's form can feed the same workflow.
 */
@Service()
export class FormStateService {
  private readonly _appService = inject(AppService);

  readonly values = signal<Record<string, string>>({});
  readonly errors = signal<Record<string, string>>({});

  private _appId = this._appService.activeApp().id;

  constructor() {
    // another app means another set of forms
    effect(() => {
      const appId = this._appService.activeApp().id;
      untracked(() => {
        if (appId === this._appId) return;
        this._appId = appId;
        this.clear();
      });
    });
  }

  /** Stores a value; typing in a field also clears that field's error. */
  set(name: string, value: string): void {
    if (!name) return;
    this.values.update(values => ({ ...values, [name]: value }));
    this.errors.update(errors => {
      if (!(name in errors)) return errors;
      const rest = { ...errors };
      delete rest[name];
      return rest;
    });
  }

  setErrors(errors: Record<string, string>): void {
    this.errors.set(errors);
  }

  clear(): void {
    this.values.set({});
    this.errors.set({});
  }
}
