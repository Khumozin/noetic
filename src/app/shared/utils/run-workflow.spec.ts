import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ApiEndpoint } from '../models/api.schema';
import { ToastConfig } from '../models/notification.schema';
import { Workflow } from '../models/workflow.schema';
import { runWorkflow } from './run-workflow';

describe('runWorkflow', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const notification: ToastConfig = {
    id: 'n1',
    name: 'Saved',
    title: 'Saved successfully',
    description: '',
    variant: 'success',
    duration: 3000,
    closeButton: false,
    dismissible: true,
    position: 'default',
    invert: false,
    important: false,
  };

  it('fires the matching notification for a show-toast step', () => {
    const success = vi.spyOn(toast, 'success');
    const workflow: Workflow = {
      id: 'w1',
      name: 'Greeting',
      steps: [
        {
          id: 's1',
          type: 'show-toast',
          toastId: 'n1',
          dialogId: null,
          endpointId: null,
          pageId: null,
        },
      ],
    };

    runWorkflow(workflow, [notification]);

    expect(success).toHaveBeenCalledOnce();
  });

  it('skips a step whose toastId matches nothing, without throwing', () => {
    const success = vi.spyOn(toast, 'success');
    const workflow: Workflow = {
      id: 'w1',
      name: 'Greeting',
      steps: [
        {
          id: 's1',
          type: 'show-toast',
          toastId: 'missing',
          dialogId: null,
          endpointId: null,
          pageId: null,
        },
      ],
    };

    expect(() => runWorkflow(workflow, [notification])).not.toThrow();
    expect(success).not.toHaveBeenCalled();
  });

  it('skips a step with no toastId, without throwing', () => {
    const workflow: Workflow = {
      id: 'w1',
      name: 'Greeting',
      steps: [
        {
          id: 's1',
          type: 'show-toast',
          toastId: null,
          dialogId: null,
          endpointId: null,
          pageId: null,
        },
      ],
    };

    expect(() => runWorkflow(workflow, [notification])).not.toThrow();
  });

  it('is a no-op for an empty steps array', () => {
    const success = vi.spyOn(toast, 'success');
    const workflow: Workflow = { id: 'w1', name: 'Empty', steps: [] };

    runWorkflow(workflow, [notification]);

    expect(success).not.toHaveBeenCalled();
  });

  it('fires each step in order', () => {
    const success = vi.spyOn(toast, 'success');
    const other: ToastConfig = { ...notification, id: 'n2', title: 'Second' };
    const workflow: Workflow = {
      id: 'w1',
      name: 'Multi',
      steps: [
        {
          id: 's1',
          type: 'show-toast',
          toastId: 'n1',
          dialogId: null,
          endpointId: null,
          pageId: null,
        },
        {
          id: 's2',
          type: 'show-toast',
          toastId: 'n2',
          dialogId: null,
          endpointId: null,
          pageId: null,
        },
      ],
    };

    runWorkflow(workflow, [notification, other]);

    expect(success).toHaveBeenCalledTimes(2);
    expect(success).toHaveBeenNthCalledWith(
      1,
      'Saved successfully',
      expect.anything(),
    );
    expect(success).toHaveBeenNthCalledWith(2, 'Second', expect.anything());
  });

  describe('show-dialog steps', () => {
    it('calls openDialog with the configured dialogId', () => {
      const openDialog = vi.fn();
      const workflow: Workflow = {
        id: 'w1',
        name: 'Open it',
        steps: [
          {
            id: 's1',
            type: 'show-dialog',
            toastId: null,
            dialogId: 'd1',
            endpointId: null,
            pageId: null,
          },
        ],
      };

      runWorkflow(workflow, [], openDialog);

      expect(openDialog).toHaveBeenCalledWith('d1');
    });

    it('does nothing if no openDialog callback is given', () => {
      const workflow: Workflow = {
        id: 'w1',
        name: 'Open it',
        steps: [
          {
            id: 's1',
            type: 'show-dialog',
            toastId: null,
            dialogId: 'd1',
            endpointId: null,
            pageId: null,
          },
        ],
      };

      expect(() => runWorkflow(workflow, [])).not.toThrow();
    });

    it('does nothing if the step has no dialogId, without throwing', () => {
      const openDialog = vi.fn();
      const workflow: Workflow = {
        id: 'w1',
        name: 'Open it',
        steps: [
          {
            id: 's1',
            type: 'show-dialog',
            toastId: null,
            dialogId: null,
            endpointId: null,
            pageId: null,
          },
        ],
      };

      expect(() => runWorkflow(workflow, [], openDialog)).not.toThrow();
      expect(openDialog).not.toHaveBeenCalled();
    });
  });

  describe('call-api steps', () => {
    const endpoint: ApiEndpoint = {
      id: 'e1',
      name: 'List users',
      method: 'GET',
      url: '/api/users',
      description: '',
      headers: [],
      mockResponseJson: '[]',
    };

    it('fires a toast naming the configured endpoint', () => {
      const info = vi.spyOn(toast, 'info');
      const workflow: Workflow = {
        id: 'w1',
        name: 'Fetch',
        steps: [
          {
            id: 's1',
            type: 'call-api',
            toastId: null,
            dialogId: null,
            endpointId: 'e1',
            pageId: null,
          },
        ],
      };

      runWorkflow(workflow, [], undefined, [endpoint]);

      expect(info).toHaveBeenCalledWith(
        'List users called',
        expect.objectContaining({ description: 'GET /api/users' }),
      );
    });

    it('does nothing if the step has no endpointId, without throwing', () => {
      const info = vi.spyOn(toast, 'info');
      const workflow: Workflow = {
        id: 'w1',
        name: 'Fetch',
        steps: [
          {
            id: 's1',
            type: 'call-api',
            toastId: null,
            dialogId: null,
            endpointId: null,
            pageId: null,
          },
        ],
      };

      expect(() =>
        runWorkflow(workflow, [], undefined, [endpoint]),
      ).not.toThrow();
      expect(info).not.toHaveBeenCalled();
    });
  });

  describe('navigate steps', () => {
    it('calls navigate with the configured pageId', () => {
      const navigate = vi.fn();
      const workflow: Workflow = {
        id: 'w1',
        name: 'Go',
        steps: [
          {
            id: 's1',
            type: 'navigate',
            toastId: null,
            dialogId: null,
            endpointId: null,
            pageId: 'p1',
          },
        ],
      };

      runWorkflow(workflow, [], undefined, [], navigate);

      expect(navigate).toHaveBeenCalledWith('p1');
    });

    it('does nothing if no navigate callback is given', () => {
      const workflow: Workflow = {
        id: 'w1',
        name: 'Go',
        steps: [
          {
            id: 's1',
            type: 'navigate',
            toastId: null,
            dialogId: null,
            endpointId: null,
            pageId: 'p1',
          },
        ],
      };

      expect(() => runWorkflow(workflow, [])).not.toThrow();
    });

    it('does nothing if the step has no pageId, without throwing', () => {
      const navigate = vi.fn();
      const workflow: Workflow = {
        id: 'w1',
        name: 'Go',
        steps: [
          {
            id: 's1',
            type: 'navigate',
            toastId: null,
            dialogId: null,
            endpointId: null,
            pageId: null,
          },
        ],
      };

      expect(() =>
        runWorkflow(workflow, [], undefined, [], navigate),
      ).not.toThrow();
      expect(navigate).not.toHaveBeenCalled();
    });
  });
});
