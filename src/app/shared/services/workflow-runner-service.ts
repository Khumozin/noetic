import { inject, Service } from '@angular/core';
import { HlmDialogService } from '@neotic/helm/dialog';
import { ApiEndpoint } from '../models/api.schema';
import { Workflow } from '../models/workflow.schema';
import { ApiCallResult, Variables } from '../utils/api-call';
import { openDialogById } from '../utils/open-dialog';
import { runWorkflow } from '../utils/run-workflow';
import { ApiRuntimeService } from './api-runtime-service';
import { ApisService } from './apis-service';
import { NotificationsService } from './notifications-service';
import { PagesService } from './pages-service';
import { WorkflowsService } from './workflows-service';

/**
 * The one place a workflow is run from. Everything that starts a workflow (a
 * Button, a table row action, a dialog action, entering a page, the Run
 * button, an API outcome) goes through here, so they all get the same
 * toasts, dialogs, navigation and real API calls.
 */
@Service()
export class WorkflowRunner {
  private readonly _workflows = inject(WorkflowsService);
  private readonly _notifications = inject(NotificationsService);
  private readonly _apis = inject(ApisService);
  private readonly _pages = inject(PagesService);
  private readonly _dialogs = inject(HlmDialogService);
  private readonly _apiRuntime = inject(ApiRuntimeService);

  /** Runs a workflow; the promise (if any) settles when it has finished. */
  run(workflow: Workflow, seed?: Variables): void | Promise<void> {
    return this._run(workflow, {
      callApi: (api, variables) => this._apiRuntime.call(api, variables),
      onApiResult: (api, result) => this._startApiTriggered(api, result),
      seed,
    });
  }

  /** Runs a workflow by id; does nothing if it no longer exists. */
  runById(workflowId: string): void | Promise<void> {
    const workflow = this._workflows.workflows().find(w => w.id === workflowId);
    if (workflow) return this.run(workflow);
  }

  /** Runs every workflow set to start when `pageId` is entered. */
  runPageEnter(pageId: string): void {
    for (const workflow of this._workflows.workflows()) {
      if (
        workflow.trigger.type === 'page-enter' &&
        workflow.trigger.pageId === pageId
      ) {
        this.run(workflow);
      }
    }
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
          },
        });
      }
    }
  }

  private _run(
    workflow: Workflow,
    deps: Parameters<typeof runWorkflow>[5],
  ): void | Promise<void> {
    return runWorkflow(
      workflow,
      this._notifications.notifications(),
      id => openDialogById(this._dialogs, id),
      this._apis.apis(),
      pageId => this._pages.selectPage(pageId),
      deps,
    );
  }
}
