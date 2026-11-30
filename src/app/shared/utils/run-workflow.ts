import { toast } from '@spartan-ng/brain/sonner';
import { ApiEndpoint } from '../models/api.schema';
import { ToastConfig } from '../models/notification.schema';
import {
  Workflow,
  WorkflowCondition,
  WorkflowStep,
} from '../models/workflow.schema';
import { fireToast } from './fire-toast';

/** Executes a workflow's steps in order, e.g. from a Button's On Click setting. */
export function runWorkflow(
  workflow: Workflow,
  notifications: ToastConfig[],
  openDialog?: (dialogId: string) => void,
  apis: ApiEndpoint[] = [],
  navigate?: (pageId: string) => void,
): void {
  // copied so a run never mutates the workflow's saved variables
  const variables = { ...workflow.variables };

  runSteps(
    workflow.steps,
    variables,
    notifications,
    openDialog,
    apis,
    navigate,
  );
}

function runSteps(
  steps: WorkflowStep[],
  variables: Record<string, string>,
  notifications: ToastConfig[],
  openDialog: ((dialogId: string) => void) | undefined,
  apis: ApiEndpoint[],
  navigate: ((pageId: string) => void) | undefined,
): void {
  for (const step of steps) {
    if (step.type === 'show-toast') {
      const config = notifications.find(n => n.id === step.toastId);
      if (config) fireToast(config); // stale/cleared reference — skip, don't throw
    } else if (step.type === 'show-dialog') {
      if (step.dialogId && openDialog) openDialog(step.dialogId);
    } else if (step.type === 'call-api') {
      // no live backend to call — fires a toast naming the mocked endpoint instead
      const api = apis.find(a => a.id === step.endpointId);
      if (api)
        toast.info(`${api.name} called`, {
          description: `${api.method} ${api.url}`,
        });
    } else if (step.type === 'navigate') {
      if (step.pageId && navigate) navigate(step.pageId);
    } else if (step.type === 'set-variable') {
      if (step.variableName)
        variables[step.variableName] = step.variableValue ?? '';
    } else if (step.type === 'conditional') {
      if (!step.condition) continue;
      const branch = evaluateCondition(step.condition, variables)
        ? step.thenSteps
        : step.elseSteps;
      runSteps(branch, variables, notifications, openDialog, apis, navigate);
    }
  }
}

function evaluateCondition(
  condition: WorkflowCondition,
  variables: Record<string, string>,
): boolean {
  const raw = variables[condition.variable];

  switch (condition.operator) {
    case 'truthy':
      return isTruthy(raw);
    case 'falsy':
      return !isTruthy(raw);
    case 'eq':
      return raw === condition.value;
    case 'neq':
      return raw !== condition.value;
    case 'gt':
      return Number(raw) > Number(condition.value);
    case 'lt':
      return Number(raw) < Number(condition.value);
  }
}

function isTruthy(raw: string | undefined): boolean {
  return (
    raw !== undefined &&
    raw !== '' &&
    raw !== '0' &&
    raw.toLowerCase() !== 'false'
  );
}
