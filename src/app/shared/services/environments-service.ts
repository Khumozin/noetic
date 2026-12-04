import { computed, inject, Service } from '@angular/core';
import {
  AppEnvironment,
  EnvironmentVariable,
} from '../models/environment.schema';
import { AppService } from './app-service';

@Service()
export class EnvironmentsService {
  private readonly _appService = inject(AppService);

  readonly environments = computed(
    () => this._appService.activeApp().environments,
  );

  /** The environment in use; none when the app has none or the id is stale. */
  readonly activeEnvironment = computed<AppEnvironment | null>(() => {
    const app = this._appService.activeApp();
    return app.environments.find(e => e.id === app.activeEnvironmentId) ?? null;
  });

  /**
   * The active environment's values by name, for `${name}` placeholders.
   * A later row wins over an earlier one with the same name; blank names are
   * ignored.
   */
  readonly variables = computed<Record<string, string>>(() => {
    const result: Record<string, string> = {};
    for (const { key, value } of this.activeEnvironment()?.variables ?? []) {
      const name = key.trim();
      if (name) result[name] = value;
    }
    return result;
  });

  /** Adds an environment and makes it the active one; returns its id. */
  addEnvironment(
    name = 'New Environment',
    variables: Omit<EnvironmentVariable, 'id'>[] = [],
  ): string {
    const id = crypto.randomUUID();
    const environment: AppEnvironment = {
      id,
      name,
      variables: variables.map(v => ({ ...v, id: crypto.randomUUID() })),
    };
    this._appService.updateActiveApp(app => ({
      ...app,
      environments: [...app.environments, environment],
      activeEnvironmentId: id,
    }));
    return id;
  }

  selectEnvironment(id: string | null): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      activeEnvironmentId: id,
    }));
  }

  renameEnvironment(id: string, name: string): void {
    this._mapEnvironment(id, e => ({ ...e, name }));
  }

  deleteEnvironment(id: string): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      environments: app.environments.filter(e => e.id !== id),
      activeEnvironmentId:
        app.activeEnvironmentId === id ? null : app.activeEnvironmentId,
    }));
  }

  addVariable(environmentId: string): void {
    const variable: EnvironmentVariable = {
      id: crypto.randomUUID(),
      key: '',
      value: '',
    };
    this._mapEnvironment(environmentId, e => ({
      ...e,
      variables: [...e.variables, variable],
    }));
  }

  updateVariable(
    environmentId: string,
    variableId: string,
    data: Partial<Omit<EnvironmentVariable, 'id'>>,
  ): void {
    this._mapEnvironment(environmentId, e => ({
      ...e,
      variables: e.variables.map(v =>
        v.id === variableId ? { ...v, ...data } : v,
      ),
    }));
  }

  removeVariable(environmentId: string, variableId: string): void {
    this._mapEnvironment(environmentId, e => ({
      ...e,
      variables: e.variables.filter(v => v.id !== variableId),
    }));
  }

  private _mapEnvironment(
    id: string,
    fn: (environment: AppEnvironment) => AppEnvironment,
  ): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      environments: app.environments.map(e => (e.id === id ? fn(e) : e)),
    }));
  }
}
