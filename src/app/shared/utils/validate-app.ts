import { AngularApp } from '../models/app.schema';
import { AppRoute } from '../models/route.schema';
import { WorkflowStep } from '../models/workflow.schema';

export type AppIssueKind =
  'page' | 'table' | 'workflow' | 'notification' | 'dialog' | 'api';

export interface AppIssue {
  kind: AppIssueKind;
  message: string;
}

// with the article, so "an API endpoint" reads right ("a API" does not)
const KIND_LABEL: Record<AppIssueKind, string> = {
  page: 'a page',
  table: 'a table',
  workflow: 'a workflow',
  notification: 'a notification',
  dialog: 'a dialog',
  api: 'an API endpoint',
};

// dialog actions are either one of these or the id of a workflow to run
const BUILT_IN_DIALOG_ACTIONS = ['close', 'submit'];

/**
 * Finds references to resources that don't exist in the app (a deleted page,
 * table, workflow, notification, dialog or endpoint). An unset reference is
 * "not configured yet", not dangling, so it is not reported. Pure: it
 * reports, never repairs.
 */
export function validateApp(app: AngularApp): AppIssue[] {
  const issues: AppIssue[] = [];
  const known: Record<AppIssueKind, Set<string>> = {
    page: new Set(app.pages.map(p => p.id)),
    table: new Set(app.tables.map(t => t.id)),
    workflow: new Set(app.workflows.map(w => w.id)),
    notification: new Set(app.notifications.map(n => n.id)),
    dialog: new Set(app.dialogs.map(d => d.id)),
    api: new Set(app.apis.map(a => a.id)),
  };

  const check = (
    kind: AppIssueKind,
    id: string | null | undefined,
    where: string,
  ) => {
    if (!id || known[kind].has(id)) return;
    issues.push({
      kind,
      message: `${where} points to ${KIND_LABEL[kind]} that no longer exists.`,
    });
  };

  check('page', app.homePageId, 'The home page');

  for (const page of app.pages) {
    check('table', page.tableConfigId, `Page "${page.name}"`);
    for (const source of page.dataSources) {
      check(
        'api',
        source.endpointId,
        `Data "${source.name}" of page "${page.name}"`,
      );
    }
    for (const row of page.rows) {
      for (const field of row.fields) {
        const where = `${field.type === 'empty-state' ? 'Empty state' : 'Button'} "${field.label}" on page "${page.name}"`;
        check('workflow', field.onClickWorkflowId, where);
        check(
          'table',
          field.tableConfigId,
          `Table block on page "${page.name}"`,
        );
        check(
          'api',
          field.optionsEndpointId,
          `Options of "${field.label}" on page "${page.name}"`,
        );
      }
    }
  }

  for (const dialog of app.dialogs) {
    check('page', dialog.contentPageId, `Dialog "${dialog.name}"`);
    for (const action of dialog.actions) {
      if (BUILT_IN_DIALOG_ACTIONS.includes(action.action)) continue;
      check(
        'workflow',
        action.action,
        `Action "${action.label}" of dialog "${dialog.name}"`,
      );
    }
  }

  for (const table of app.tables) {
    if (table.dataSourceType === 'api') {
      check('api', table.endpointId, `Table "${table.name}"`);
    }
    for (const action of table.toolbarActions ?? []) {
      check(
        'workflow',
        action.workflowId,
        `Button "${action.label}" above table "${table.name}"`,
      );
    }
    for (const action of table.rowActions) {
      check(
        'workflow',
        action.workflowId,
        `Row action "${action.label}" of table "${table.name}"`,
      );
    }
  }

  for (const workflow of app.workflows) {
    const where = `The trigger of workflow "${workflow.name}"`;
    if (
      workflow.trigger.type === 'page-enter' ||
      workflow.trigger.type === 'form-submit'
    ) {
      check('page', workflow.trigger.pageId, where);
    } else if (
      workflow.trigger.type === 'api-success' ||
      workflow.trigger.type === 'api-error'
    ) {
      check('api', workflow.trigger.endpointId, where);
    }
    checkSteps(workflow.steps, `Workflow "${workflow.name}"`, check);
  }

  checkRoutes(app.routes, check);

  return issues;
}

type Check = (
  kind: AppIssueKind,
  id: string | null | undefined,
  where: string,
) => void;

function checkSteps(
  steps: WorkflowStep[],
  workflowLabel: string,
  check: Check,
  parentLabel = '',
): void {
  steps.forEach((step, index) => {
    const where = `${workflowLabel}, ${parentLabel}step ${index + 1}`;
    // only the field the step's type actually uses can be dangling; the
    // others may hold stale values from an earlier type
    switch (step.type) {
      case 'show-toast':
        check('notification', step.toastId, where);
        break;
      case 'show-dialog':
        check('dialog', step.dialogId, where);
        break;
      case 'call-api':
        check('api', step.endpointId, where);
        break;
      case 'navigate':
        check('page', step.pageId, where);
        break;
      case 'refresh-data':
        check('api', step.endpointId, where);
        break;
      case 'repeat-until':
        checkSteps(
          step.thenSteps,
          workflowLabel,
          check,
          `${parentLabel}step ${index + 1} (repeat), `,
        );
        break;
      case 'conditional':
        checkSteps(
          step.thenSteps,
          workflowLabel,
          check,
          `${parentLabel}step ${index + 1} (then), `,
        );
        checkSteps(
          step.elseSteps,
          workflowLabel,
          check,
          `${parentLabel}step ${index + 1} (else), `,
        );
        break;
    }
  });
}

function checkRoutes(routes: AppRoute[], check: Check): void {
  for (const route of routes) {
    check('page', route.pageId, `Route "${route.name}"`);
    checkRoutes(route.children, check);
  }
}
