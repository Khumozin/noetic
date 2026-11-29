import { ToastConfig } from '../models/notification.schema';
import { Workflow } from '../models/workflow.schema';
import { fireToast } from './fire-toast';

/** Executes a workflow's steps in order, e.g. from a Button's On Click setting. */
export function runWorkflow(
  workflow: Workflow,
  notifications: ToastConfig[],
  openDialog?: (dialogId: string) => void,
): void {
  for (const step of workflow.steps) {
    if (step.type === 'show-toast') {
      const config = notifications.find(n => n.id === step.toastId);
      if (config) fireToast(config); // stale/cleared reference — skip, don't throw
    } else if (step.type === 'show-dialog') {
      if (step.dialogId && openDialog) openDialog(step.dialogId);
    }
  }
}
