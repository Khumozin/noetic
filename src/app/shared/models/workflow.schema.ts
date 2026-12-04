import { z } from 'zod';

export const workflowStepTypeSchema = z.enum([
  'show-toast',
  'show-dialog',
  'call-api',
  'navigate',
  'conditional',
  'set-variable',
  'delay',
  'refresh-data',
  'repeat-until',
  'copy-to-clipboard',
  'reset-form',
  'set-field',
]);

export type WorkflowStepType = z.infer<typeof workflowStepTypeSchema>;

export const conditionOperatorSchema = z.enum([
  'eq',
  'neq',
  'gt',
  'lt',
  'truthy',
  'falsy',
]);

export type ConditionOperator = z.infer<typeof conditionOperatorSchema>;

export const workflowTriggerTypeSchema = z.enum([
  'manual',
  'button-click',
  'page-enter',
  'form-submit',
  'api-success',
  'api-error',
]);

export type WorkflowTriggerType = z.infer<typeof workflowTriggerTypeSchema>;

export const workflowTriggerSchema = z.object({
  type: workflowTriggerTypeSchema,
  /** For `page-enter`: the page that starts the workflow. */
  pageId: z.string().nullable(),
  /** For `api-success` / `api-error`: the endpoint whose outcome starts it. */
  endpointId: z.string().nullable(),
});

export type WorkflowTrigger = z.infer<typeof workflowTriggerSchema>;

export const workflowConditionSchema = z.object({
  variable: z.string(),
  operator: conditionOperatorSchema,
  value: z.string(),
});

export type WorkflowCondition = z.infer<typeof workflowConditionSchema>;

/**
 * Recursive: a `conditional` step holds its own branch step lists, so both the
 * TS type and its zod schema are declared via `z.lazy()` rather than `z.infer`.
 */
/** Copies one value from an API response into a workflow variable. */
export const responseMappingSchema = z.object({
  id: z.string(),
  /** The workflow variable to write. */
  variable: z.string(),
  /**
   * Where to read in the response: a dot path such as `user.name` or
   * `items.0.id`, or `$status` / `$ok` / `$error` for the call's outcome.
   * Empty means the whole response.
   */
  path: z.string(),
});

export type ResponseMapping = z.infer<typeof responseMappingSchema>;

export interface WorkflowStep {
  id: string;
  type: WorkflowStepType;
  toastId: string | null;
  dialogId: string | null;
  endpointId: string | null;
  pageId: string | null;
  condition: WorkflowCondition | null;
  thenSteps: WorkflowStep[];
  elseSteps: WorkflowStep[];
  variableName: string | null;
  variableValue: string | null;
  /** For `call-api`: response values to save into variables. */
  responseMapping: ResponseMapping[];
  /** For `delay`: how long to wait; for `repeat-until`: the wait between tries (ms). */
  delayMs: number | null;
  /** For `repeat-until`: the most times its steps run before giving up. */
  maxAttempts: number | null;
  /** For `show-dialog`: hand the run's variables (a clicked row's `row.*`) to the dialog. */
  passContext?: boolean;
}

/** The longest a `delay` step, or one wait of `repeat-until`, may last. */
export const MAX_DELAY_MS = 30_000;
/** The most tries a `repeat-until` step may make. */
export const MAX_ATTEMPTS = 50;
export const DEFAULT_DELAY_MS = 1_000;
export const DEFAULT_MAX_ATTEMPTS = 10;

export const workflowStepSchema: z.ZodType<WorkflowStep> = z.lazy(() =>
  z.object({
    id: z.string(),
    type: workflowStepTypeSchema,
    toastId: z.string().nullable(),
    dialogId: z.string().nullable(),
    endpointId: z.string().nullable(),
    pageId: z.string().nullable(),
    condition: workflowConditionSchema.nullable(),
    thenSteps: z.array(workflowStepSchema),
    elseSteps: z.array(workflowStepSchema),
    variableName: z.string().nullable(),
    variableValue: z.string().nullable(),
    responseMapping: z.array(responseMappingSchema),
    delayMs: z.number().nullable(),
    maxAttempts: z.number().nullable(),
    passContext: z.boolean().optional(),
  }),
);

export const workflowSchema = z.object({
  id: z.string(),
  name: z.string(),
  steps: z.array(workflowStepSchema),
  /** Reset at the start of each run; written by `set-variable`, read by `conditional`. */
  variables: z.record(z.string(), z.string()),
  trigger: workflowTriggerSchema,
});

export type Workflow = z.infer<typeof workflowSchema>;

const requiredText = (message: string) => z.string().trim().min(1, message);

/** Rules for editing a workflow's name (used by the workflow settings form). */
export const workflowMetadataSchema = workflowSchema
  .pick({ name: true })
  .extend({
    name: requiredText('Enter a workflow name.'),
  });

export type WorkflowMetadata = z.infer<typeof workflowMetadataSchema>;

/**
 * Shape check for a step loaded from storage. An unknown `type` falls back to
 * `show-toast`, and a missing/invalid reference field defaults to `null`, so
 * the step is kept (as a harmless no-op) rather than the whole app being
 * discarded.
 */
export const storedWorkflowStepSchema: z.ZodType<WorkflowStep> = z.lazy(() =>
  z.object({
    id: z.string(),
    type: workflowStepTypeSchema.catch('show-toast'),
    toastId: z.string().nullable().catch(null),
    dialogId: z.string().nullable().catch(null),
    endpointId: z.string().nullable().catch(null),
    pageId: z.string().nullable().catch(null),
    condition: workflowConditionSchema.nullable().catch(null),
    thenSteps: z.array(storedWorkflowStepSchema).default([]),
    elseSteps: z.array(storedWorkflowStepSchema).default([]),
    variableName: z.string().nullable().catch(null),
    variableValue: z.string().nullable().catch(null),
    responseMapping: z.array(responseMappingSchema).default([]),
    delayMs: z.number().nullable().catch(null),
    maxAttempts: z.number().nullable().catch(null),
    passContext: z.boolean().catch(false),
  }),
);

export const storedWorkflowTriggerSchema = workflowTriggerSchema.extend({
  type: workflowTriggerTypeSchema.catch('manual'),
  pageId: z.string().nullable().catch(null),
  endpointId: z.string().nullable().catch(null),
});

export const storedWorkflowSchema = workflowSchema.extend({
  steps: z.array(storedWorkflowStepSchema).default([]),
  variables: z.record(z.string(), z.string()).default({}),
  trigger: storedWorkflowTriggerSchema.default({
    type: 'manual',
    pageId: null,
    endpointId: null,
  }),
});
