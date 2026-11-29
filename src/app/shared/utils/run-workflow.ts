import { ToastConfig } from '../models/notification.schema';
import { Workflow } from '../models/workflow.schema';
import { fireToast } from './fire-toast';

/** Executes a workflow's steps in order, e.g. from a Button's On Click setting. */
export function runWorkflow(
  workflow: Workflow,
  notifications: ToastConfig[],
): void {
  for (const step of workflow.steps) {
    if (step.type !== 'show-toast') continue; // future-proofing: only type today

    const config = notifications.find(n => n.id === step.toastId);
    if (!config) continue; // stale/cleared reference — skip, don't throw

    fireToast(config);
  }
}
