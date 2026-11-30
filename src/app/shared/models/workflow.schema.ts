import { z } from 'zod';

export const workflowStepTypeSchema = z.enum([
  'show-toast',
  'show-dialog',
  'call-api',
  'navigate',
]);

export type WorkflowStepType = z.infer<typeof workflowStepTypeSchema>;

export const workflowStepSchema = z.object({
  id: z.string(),
  type: workflowStepTypeSchema,
  toastId: z.string().nullable(),
  dialogId: z.string().nullable(),
  endpointId: z.string().nullable(),
  pageId: z.string().nullable(),
});

export type WorkflowStep = z.infer<typeof workflowStepSchema>;

export const workflowSchema = z.object({
  id: z.string(),
  name: z.string(),
  steps: z.array(workflowStepSchema),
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
export const storedWorkflowStepSchema = workflowStepSchema.extend({
  type: workflowStepTypeSchema.catch('show-toast'),
  toastId: z.string().nullable().catch(null),
  dialogId: z.string().nullable().catch(null),
  endpointId: z.string().nullable().catch(null),
  pageId: z.string().nullable().catch(null),
});

export const storedWorkflowSchema = workflowSchema.extend({
  steps: z.array(storedWorkflowStepSchema).default([]),
});
