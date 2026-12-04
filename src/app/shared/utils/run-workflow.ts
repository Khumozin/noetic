import { toast } from '@spartan-ng/brain/sonner';
import { ApiEndpoint } from '../models/api.schema';
import { ToastConfig } from '../models/notification.schema';
import {
  Workflow,
  WorkflowCondition,
  WorkflowStep,
} from '../models/workflow.schema';
import {
  ApiCallResult,
  applyResponseMapping,
  mockApiResult,
  Variables,
} from './api-call';
import { fireToast } from './fire-toast';

/** Optional capabilities a caller can give a run. */
export interface RunDeps {
  /**
   * Sends a real request for an endpoint that has mocking off. Without it,
   * every endpoint is mocked, which is what a run with no network wants.
   */
  callApi?: (api: ApiEndpoint, variables: Variables) => Promise<ApiCallResult>;
  /** Told about every finished call, to start `api-success`/`api-error` workflows. */
  onApiResult?: (api: ApiEndpoint, result: ApiCallResult) => void;
  /** Variables the run starts with, on top of the workflow's own. */
  seed?: Variables;
}

interface RunContext {
  variables: Variables;
  notifications: ToastConfig[];
  openDialog: ((dialogId: string) => void) | undefined;
  apis: ApiEndpoint[];
  navigate: ((pageId: string) => void) | undefined;
  deps: RunDeps;
}

type Outcome = 'continue' | 'stop';

/**
 * Executes a workflow's steps in order, e.g. from a Button's On Click setting.
 *
 * Everything runs synchronously until a step has to wait for the network, so a
 * workflow of toasts, dialogs, navigation and mocked calls finishes before this
 * returns. A real call makes it return a promise that settles when the
 * workflow does. A failed call stops the workflow (later steps usually depend
 * on it) and is reported to `onApiResult`, where an `api-error` workflow can
 * pick it up.
 */
export function runWorkflow(
  workflow: Workflow,
  notifications: ToastConfig[],
  openDialog?: (dialogId: string) => void,
  apis: ApiEndpoint[] = [],
  navigate?: (pageId: string) => void,
  deps: RunDeps = {},
): void | Promise<void> {
  const context: RunContext = {
    // copied so a run never mutates the workflow's saved variables
    variables: { ...workflow.variables, ...deps.seed },
    notifications,
    openDialog,
    apis,
    navigate,
    deps,
  };

  const outcome = runSteps(workflow.steps, context);
  if (outcome instanceof Promise) return outcome.then(() => undefined);
}

function runSteps(
  steps: WorkflowStep[],
  context: RunContext,
  from = 0,
): Outcome | Promise<Outcome> {
  for (let i = from; i < steps.length; i++) {
    const outcome = runStep(steps[i], context);

    if (outcome instanceof Promise) {
      return outcome.then(result =>
        result === 'stop' ? 'stop' : runSteps(steps, context, i + 1),
      );
    }
    if (outcome === 'stop') return 'stop';
  }
  return 'continue';
}

function runStep(
  step: WorkflowStep,
  context: RunContext,
): Outcome | Promise<Outcome> {
  const { variables, notifications, openDialog, navigate } = context;

  switch (step.type) {
    case 'show-toast': {
      const config = notifications.find(n => n.id === step.toastId);
      // stale/cleared reference: skip rather than throw
      if (config) fireToast(config, variables);
      return 'continue';
    }
    case 'show-dialog':
      if (step.dialogId && openDialog) openDialog(step.dialogId);
      return 'continue';
    case 'navigate':
      if (step.pageId && navigate) navigate(step.pageId);
      return 'continue';
    case 'set-variable':
      if (step.variableName) {
        variables[step.variableName] = step.variableValue ?? '';
      }
      return 'continue';
    case 'call-api':
      return runCallApi(step, context);
    case 'conditional': {
      if (!step.condition) return 'continue';
      const branch = evaluateCondition(step.condition, variables)
        ? step.thenSteps
        : step.elseSteps;
      return runSteps(branch, context);
    }
  }
}

function runCallApi(
  step: WorkflowStep,
  context: RunContext,
): Outcome | Promise<Outcome> {
  const api = context.apis.find(a => a.id === step.endpointId);
  if (!api) return 'continue'; // stale/cleared reference

  const { callApi } = context.deps;
  if (api.useMock || !callApi) {
    return finishCall(api, step, mockApiResult(api), context);
  }

  return callApi(api, context.variables).then(result =>
    finishCall(api, step, result, context),
  );
}

function finishCall(
  api: ApiEndpoint,
  step: WorkflowStep,
  result: ApiCallResult,
  context: RunContext,
): Outcome {
  if (result.mock) {
    toast.info(`${api.name} called`, {
      description: `${api.method} ${api.url}`,
    });
  } else if (result.ok) {
    toast.info(`${api.name} called`, {
      description:
        `${api.method} ${api.url} → ${result.status} ${result.statusText}`.trim(),
    });
  } else {
    toast.error(`${api.name} failed`, {
      description: result.error ?? 'The request failed.',
    });
  }

  if (result.ok) {
    applyResponseMapping(step.responseMapping, result, context.variables);
  }
  context.deps.onApiResult?.(api, result);

  return result.ok ? 'continue' : 'stop';
}

function evaluateCondition(
  condition: WorkflowCondition,
  variables: Variables,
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
