import { toast } from '@spartan-ng/brain/sonner';
import { ApiEndpoint } from '../models/api.schema';
import { ToastConfig } from '../models/notification.schema';
import { Workflow } from '../models/workflow.schema';
import { fireToast } from './fire-toast';

/** Executes a workflow's steps in order, e.g. from a Button's On Click setting. */
export function runWorkflow(
  workflow: Workflow,
  notifications: ToastConfig[],
  openDialog?: (dialogId: string) => void,
  apis: ApiEndpoint[] = [],
  navigate?: (pageId: string) => void,
): void {
  for (const step of workflow.steps) {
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
    }
  }
}
