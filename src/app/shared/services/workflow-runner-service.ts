import { effect, inject, Service, untracked } from '@angular/core';
import { HlmDialogService } from '@neotic/helm/dialog';
import { RuntimeService } from '../../runtime/runtime-service';
import { ApiEndpoint } from '../models/api.schema';
import { Workflow } from '../models/workflow.schema';
import { ApiCallResult, Variables } from '../utils/api-call';
import { openDialogById } from '../utils/open-dialog';
import { RunDeps, runWorkflow } from '../utils/run-workflow';
import { validateFields } from '../utils/validate-form';
import { ApiDataService } from './api-data-service';
import { ApiRuntimeService } from './api-runtime-service';
import { ApisService } from './apis-service';
import { AppService } from './app-service';
import { EnvironmentsService } from './environments-service';
import { FormStateService } from './form-state-service';
import { NotificationsService } from './notifications-service';
import { PageArgsService } from './page-args-service';
import { PagesService } from './pages-service';
import { WorkflowsService } from './workflows-service';

/**
 * The one place a workflow is run from. Everything that starts a workflow (a
 * Button, a table row action, a dialog action, entering a page, the Run
 * button, an API outcome) goes through here, so they all get the same
 * toasts, dialogs, navigation and real API calls.
 */
interface ActiveRun {
  controller: AbortController;
  /** The page the run belongs to; leaving it cancels the run. */
  pageId: string | null;
  appId: string;
}

/**
 * The one place a workflow is run from. Everything that starts a workflow (a
 * Button, a table row action, a dialog action, entering a page, submitting a
 * form, the Run button, an API outcome) goes through here, so they all get the
 * same toasts, dialogs, navigation and real API calls.
 *
 * A run sees, lowest to highest: the environment's values, the workflow's own
 * variables, the values in the app's forms, then whatever the starter seeds
 * (a clicked row, an API outcome). A run still waiting (a delay, a poll, a
 * request) is cancelled when the user leaves its page or switches app.
 */
@Service()
export class WorkflowRunner {
  private readonly _workflows = inject(WorkflowsService);
  private readonly _notifications = inject(NotificationsService);
  private readonly _apis = inject(ApisService);
  private readonly _pages = inject(PagesService);
  private readonly _dialogs = inject(HlmDialogService);
  private readonly _apiRuntime = inject(ApiRuntimeService);
  private readonly _apiData = inject(ApiDataService);
  private readonly _environments = inject(EnvironmentsService);
  private readonly _forms = inject(FormStateService);
  private readonly _appService = inject(AppService);
  private readonly _pageArgs = inject(PageArgsService);
  private readonly _runtime = inject(RuntimeService);

  private readonly _runs = new Set<ActiveRun>();

  constructor() {
    effect(() => {
      const pageId = this._pages.activePage()?.id ?? null;
      const appId = this._appService.activeApp().id;
      untracked(() => {
        for (const run of this._runs) {
          if (run.pageId !== pageId || run.appId !== appId)
            run.controller.abort();
        }
      });
    });
  }

  /** Runs a workflow; the promise (if any) settles when it has finished. */
  run(workflow: Workflow, seed?: Variables): void | Promise<void> {
    return this._run(workflow, {
      callApi: (api, variables) => this._apiRuntime.call(api, variables),
      onApiResult: (api, result) => this._startApiTriggered(api, result),
      seed,
    });
  }

  /** Runs a workflow by id; does nothing if it no longer exists. */
  runById(workflowId: string, seed?: Variables): void | Promise<void> {
    const workflow = this._workflows.workflows().find(w => w.id === workflowId);
    if (workflow) return this.run(workflow, seed);
  }

  /**
   * Runs a workflow and reports whether it ran to the end (true) or stopped
   * on a failed call or a cancel (false); a workflow that no longer exists
   * reports false. Used where what comes after depends on it, such as a dialog
   * that closes only when its action worked.
   */
  runForResult(workflowId: string, seed?: Variables): Promise<boolean> {
    const workflow = this._workflows.workflows().find(w => w.id === workflowId);
    if (!workflow) return Promise.resolve(false);
    return new Promise<boolean>(resolve => {
      const returned = this._run(workflow, {
        callApi: (api, variables) => this._apiRuntime.call(api, variables),
        onApiResult: (api, result) => this._startApiTriggered(api, result),
        seed,
        onDone: resolve,
      });
      // a run that is cancelled never reaches the end of its steps
      if (returned instanceof Promise) returned.catch(() => resolve(false));
    });
  }

  /** Runs every workflow set to start when `pageId` is entered. */
  runPageEnter(pageId: string): void {
    for (const workflow of this._workflows.workflows()) {
      if (
        workflow.trigger.type === 'page-enter' &&
        workflow.trigger.pageId === pageId
      ) {
        // what the page was opened with is the workflow's too
        this.run(workflow, { ...this._pageArgs.variablesFor(pageId) });
      }
    }
  }

  /**
   * Submits the form of `pageId`: checks every field's rules against what was
   * entered, shows the problems under the fields, and only when there are none
   * starts the page's `form-submit` workflows. Returns whether it was valid.
   */
  submitForm(pageId: string): boolean {
    if (!this.validateForm(pageId)) return false;

    for (const workflow of this._workflows.workflows()) {
      if (
        workflow.trigger.type === 'form-submit' &&
        workflow.trigger.pageId === pageId
      ) {
        this.run(workflow);
      }
    }
    return true;
  }

  /**
   * Checks the form of `pageId` against what was entered and shows the
   * problems under the fields. True when there are none.
   */
  validateForm(pageId: string): boolean {
    const page = this._pages.pages().find(p => p.id === pageId);
    if (!page) return false;
    const errors = validateFields(
      page.rows.flatMap(row => row.fields),
      this._forms.values(),
    );
    this._forms.setErrors(errors);
    return Object.keys(errors).length === 0;
  }

  /**
   * Starts the workflows waiting on this endpoint's outcome. They get the
   * outcome as `apiStatus` and `apiError`. A workflow started this way does
   * not report its own calls, so two workflows can never trigger each other
   * in a loop.
   */
  private _startApiTriggered(api: ApiEndpoint, result: ApiCallResult): void {
    const type = result.ok ? 'api-success' : 'api-error';

    for (const workflow of this._workflows.workflows()) {
      if (
        workflow.trigger.type === type &&
        workflow.trigger.endpointId === api.id
      ) {
        this._run(workflow, {
          callApi: (a, variables) => this._apiRuntime.call(a, variables),
          seed: {
            apiStatus: String(result.status),
            apiError: result.error ?? '',
            apiMessage: result.message ?? '',
          },
        });
      }
    }
  }

  private _run(
    workflow: Workflow,
    deps: Pick<RunDeps, 'callApi' | 'onApiResult' | 'seed' | 'onDone'>,
  ): void | Promise<void> {
    const run: ActiveRun = {
      controller: new AbortController(),
      pageId: this._pages.activePage()?.id ?? null,
      appId: this._appService.activeApp().id,
    };
    this._runs.add(run);
    const finish = () => this._runs.delete(run);

    let result: void | Promise<void>;
    try {
      result = runWorkflow(
        workflow,
        this._notifications.notifications(),
        (id, variables) => openDialogById(this._dialogs, id, variables),
        this._apis.apis(),
        (pageId, context) => {
          // the page opens with what the step passed, or with nothing
          this._pageArgs.set(pageId, context ?? null);
          // in a running app a page is a URL; in the builder it is the selected page
          if (!this._runtime.goToPage(pageId)) this._pages.selectPage(pageId);
          // the run chose to go there, so it stays alive
          run.pageId = pageId;
        },
        {
          ...deps,
          base: this._environments.variables(),
          seed: { ...this._forms.values(), ...deps.seed },
          signal: run.controller.signal,
          refreshData: endpointId => this._apiData.reload(endpointId),
          resetForm: () => this._forms.clear(),
          setFormValue: (name, value) => this._forms.set(name, value),
        },
      );
    } catch (error) {
      finish();
      throw error;
    }

    if (result instanceof Promise) return result.finally(finish);
    finish();
    return result;
  }
}
