import { toast } from '@spartan-ng/brain/sonner';
import { ApiEndpoint } from '../models/api.schema';
import { ToastConfig } from '../models/notification.schema';
import {
  DEFAULT_DELAY_MS,
  DEFAULT_MAX_ATTEMPTS,
  MAX_ATTEMPTS,
  MAX_DELAY_MS,
  Workflow,
  WorkflowCondition,
  WorkflowStep,
} from '../models/workflow.schema';
import {
  ApiCallResult,
  applyResponseMapping,
  interpolate,
  mockApiResult,
  Variables,
} from './api-call';
import { fireToast } from './fire-toast';
import { sleep } from './sleep';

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
  /** Values the workflow's own variables override (the environment's). */
  base?: Variables;
  /** Aborting it stops the run at its next step, and cuts a wait short. */
  signal?: AbortSignal;
  /** Fetches an endpoint again for a `refresh-data` step. */
  refreshData?: (endpointId: string, variables: Variables) => Promise<void>;
  /** Puts text on the clipboard for a `copy-to-clipboard` step. */
  copyToClipboard?: (text: string) => Promise<void>;
  /** Writes a value into a form field, for a `set-field` step. */
  setFormValue?: (name: string, value: string) => void;
  /** Clears what was typed into the forms, for a `reset-form` step. */
  resetForm?: () => void;
  /** Told how the run ended: true when it ran to the end, false when it stopped (a failed call, a cancel). */
  onDone?: (completed: boolean) => void;
  /** Waits for a `delay` or between `repeat-until` tries; replaceable in tests. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<boolean>;
}

interface RunContext {
  variables: Variables;
  notifications: ToastConfig[];
  openDialog: ((dialogId: string, context?: Variables) => void) | undefined;
  apis: ApiEndpoint[];
  navigate: ((pageId: string, context?: Variables) => void) | undefined;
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
  openDialog?: (dialogId: string, context?: Variables) => void,
  apis: ApiEndpoint[] = [],
  navigate?: (pageId: string, context?: Variables) => void,
  deps: RunDeps = {},
): void | Promise<void> {
  const context: RunContext = {
    // copied so a run never mutates the workflow's saved variables
    variables: { ...deps.base, ...workflow.variables, ...deps.seed },
    notifications,
    openDialog,
    apis,
    navigate,
    deps,
  };

  const outcome = runSteps(workflow.steps, context);
  if (outcome instanceof Promise) {
    return outcome.then(done => {
      deps.onDone?.(done === 'continue');
    });
  }
  deps.onDone?.(outcome === 'continue');
}

function runSteps(
  steps: WorkflowStep[],
  context: RunContext,
  from = 0,
): Outcome | Promise<Outcome> {
  for (let i = from; i < steps.length; i++) {
    if (context.deps.signal?.aborted) return 'stop';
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
      if (step.dialogId && openDialog) {
        openDialog(
          step.dialogId,
          step.passContext ? { ...variables } : undefined,
        );
      }
      return 'continue';
    case 'navigate':
      if (step.pageId && navigate) {
        navigate(step.pageId, step.passContext ? { ...variables } : undefined);
      }
      return 'continue';
    case 'set-variable':
      if (step.variableName) {
        variables[step.variableName] = interpolate(
          step.variableValue ?? '',
          variables,
        );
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
    case 'delay':
      return wait(clampDelay(step.delayMs), context).then(toOutcome);
    case 'refresh-data': {
      const { refreshData } = context.deps;
      if (!step.endpointId || !refreshData) return 'continue';
      return refreshData(step.endpointId, variables).then(
        () => 'continue' as const,
        () => 'continue' as const, // refreshing is best effort; the data shows its own error
      );
    }
    case 'repeat-until':
      return runRepeat(step, context);
    case 'reset-form':
      context.deps.resetForm?.();
      return 'continue';
    case 'set-field': {
      const name = step.variableName?.trim();
      if (!name) return 'continue';
      const value = interpolate(step.variableValue ?? '', variables);
      // the form shows it, and the steps after this one read it
      context.deps.setFormValue?.(name, value);
      variables[name] = value;
      return 'continue';
    }
    case 'copy-to-clipboard':
      return copyText(
        interpolate(step.variableValue ?? '', variables),
        context,
      );
  }
}

async function copyText(text: string, context: RunContext): Promise<Outcome> {
  const copy =
    context.deps.copyToClipboard ??
    ((value: string) => navigator.clipboard.writeText(value));
  try {
    await copy(text);
    toast.success('Copied to clipboard');
  } catch {
    toast.error('Could not copy', {
      description: 'The browser did not allow access to the clipboard.',
    });
  }
  return 'continue';
}

const toOutcome = (completed: boolean): Outcome =>
  completed ? 'continue' : 'stop';

function clampDelay(ms: number | null): number {
  if (ms === null || !Number.isFinite(ms)) return DEFAULT_DELAY_MS;
  return Math.min(Math.max(0, ms), MAX_DELAY_MS);
}

function wait(ms: number, context: RunContext): Promise<boolean> {
  return (context.deps.sleep ?? sleep)(ms, context.deps.signal);
}

/**
 * Runs the step's steps, then checks its condition; repeats (waiting between
 * tries) until it holds. Always capped: after `maxAttempts` tries it gives up
 * and stops the workflow rather than running forever.
 */
async function runRepeat(
  step: WorkflowStep,
  context: RunContext,
): Promise<Outcome> {
  const max = Math.min(
    Math.max(1, Math.floor(step.maxAttempts ?? DEFAULT_MAX_ATTEMPTS)),
    MAX_ATTEMPTS,
  );
  const pause = clampDelay(step.delayMs);

  for (let attempt = 1; attempt <= max; attempt++) {
    const outcome = await runSteps(step.thenSteps, context);
    if (outcome === 'stop' || context.deps.signal?.aborted) return 'stop';
    if (
      !step.condition ||
      evaluateCondition(step.condition, context.variables)
    ) {
      return 'continue';
    }
    if (attempt === max) break;
    if (!(await wait(pause, context))) return 'stop';
  }

  toast.error('Gave up waiting', {
    description: `The condition was still not met after ${max} ${max === 1 ? 'try' : 'tries'}.`,
  });
  return 'stop';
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
    // the run was cancelled while the request was out: drop what came back
    context.deps.signal?.aborted
      ? 'stop'
      : finishCall(api, step, result, context),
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
      description: result.message ?? result.error ?? 'The request failed.',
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
