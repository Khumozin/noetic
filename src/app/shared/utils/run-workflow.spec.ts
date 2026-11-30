import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ApiEndpoint } from '../models/api.schema';
import { ToastConfig } from '../models/notification.schema';
import { Workflow, WorkflowStep } from '../models/workflow.schema';
import { runWorkflow } from './run-workflow';

function makeStep(
  overrides: Partial<WorkflowStep> & Pick<WorkflowStep, 'id' | 'type'>,
): WorkflowStep {
  return {
    toastId: null,
    dialogId: null,
    endpointId: null,
    pageId: null,
    condition: null,
    thenSteps: [],
    elseSteps: [],
    variableName: null,
    variableValue: null,
    ...overrides,
  };
}

function makeWorkflow(
  overrides: Partial<Workflow> & Pick<Workflow, 'id' | 'name'>,
): Workflow {
  return {
    steps: [],
    variables: {},
    trigger: { type: 'manual', pageId: null },
    ...overrides,
  };
}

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
    const workflow = makeWorkflow({
      id: 'w1',
      name: 'Greeting',
      steps: [makeStep({ id: 's1', type: 'show-toast', toastId: 'n1' })],
    });

    runWorkflow(workflow, [notification]);

    expect(success).toHaveBeenCalledOnce();
  });

  it('skips a step whose toastId matches nothing, without throwing', () => {
    const success = vi.spyOn(toast, 'success');
    const workflow = makeWorkflow({
      id: 'w1',
      name: 'Greeting',
      steps: [makeStep({ id: 's1', type: 'show-toast', toastId: 'missing' })],
    });

    expect(() => runWorkflow(workflow, [notification])).not.toThrow();
    expect(success).not.toHaveBeenCalled();
  });

  it('skips a step with no toastId, without throwing', () => {
    const workflow = makeWorkflow({
      id: 'w1',
      name: 'Greeting',
      steps: [makeStep({ id: 's1', type: 'show-toast' })],
    });

    expect(() => runWorkflow(workflow, [notification])).not.toThrow();
  });

  it('is a no-op for an empty steps array', () => {
    const success = vi.spyOn(toast, 'success');
    const workflow = makeWorkflow({ id: 'w1', name: 'Empty' });

    runWorkflow(workflow, [notification]);

    expect(success).not.toHaveBeenCalled();
  });

  it('fires each step in order', () => {
    const success = vi.spyOn(toast, 'success');
    const other: ToastConfig = { ...notification, id: 'n2', title: 'Second' };
    const workflow = makeWorkflow({
      id: 'w1',
      name: 'Multi',
      steps: [
        makeStep({ id: 's1', type: 'show-toast', toastId: 'n1' }),
        makeStep({ id: 's2', type: 'show-toast', toastId: 'n2' }),
      ],
    });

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
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Open it',
        steps: [makeStep({ id: 's1', type: 'show-dialog', dialogId: 'd1' })],
      });

      runWorkflow(workflow, [], openDialog);

      expect(openDialog).toHaveBeenCalledWith('d1');
    });

    it('does nothing if no openDialog callback is given', () => {
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Open it',
        steps: [makeStep({ id: 's1', type: 'show-dialog', dialogId: 'd1' })],
      });

      expect(() => runWorkflow(workflow, [])).not.toThrow();
    });

    it('does nothing if the step has no dialogId, without throwing', () => {
      const openDialog = vi.fn();
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Open it',
        steps: [makeStep({ id: 's1', type: 'show-dialog' })],
      });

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
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Fetch',
        steps: [makeStep({ id: 's1', type: 'call-api', endpointId: 'e1' })],
      });

      runWorkflow(workflow, [], undefined, [endpoint]);

      expect(info).toHaveBeenCalledWith(
        'List users called',
        expect.objectContaining({ description: 'GET /api/users' }),
      );
    });

    it('does nothing if the step has no endpointId, without throwing', () => {
      const info = vi.spyOn(toast, 'info');
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Fetch',
        steps: [makeStep({ id: 's1', type: 'call-api' })],
      });

      expect(() =>
        runWorkflow(workflow, [], undefined, [endpoint]),
      ).not.toThrow();
      expect(info).not.toHaveBeenCalled();
    });
  });

  describe('navigate steps', () => {
    it('calls navigate with the configured pageId', () => {
      const navigate = vi.fn();
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Go',
        steps: [makeStep({ id: 's1', type: 'navigate', pageId: 'p1' })],
      });

      runWorkflow(workflow, [], undefined, [], navigate);

      expect(navigate).toHaveBeenCalledWith('p1');
    });

    it('does nothing if no navigate callback is given', () => {
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Go',
        steps: [makeStep({ id: 's1', type: 'navigate', pageId: 'p1' })],
      });

      expect(() => runWorkflow(workflow, [])).not.toThrow();
    });

    it('does nothing if the step has no pageId, without throwing', () => {
      const navigate = vi.fn();
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Go',
        steps: [makeStep({ id: 's1', type: 'navigate' })],
      });

      expect(() =>
        runWorkflow(workflow, [], undefined, [], navigate),
      ).not.toThrow();
      expect(navigate).not.toHaveBeenCalled();
    });
  });

  describe('set-variable steps', () => {
    it('writes the variable, then a later conditional step can read it', () => {
      const success = vi.spyOn(toast, 'success');
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Remember',
        steps: [
          makeStep({
            id: 's1',
            type: 'set-variable',
            variableName: 'name',
            variableValue: 'Ada',
          }),
          makeStep({
            id: 's2',
            type: 'conditional',
            condition: { variable: 'name', operator: 'eq', value: 'Ada' },
            thenSteps: [
              makeStep({ id: 's2a', type: 'show-toast', toastId: 'n1' }),
            ],
          }),
        ],
      });

      runWorkflow(workflow, [notification]);

      expect(success).toHaveBeenCalledOnce();
    });

    it('does nothing if the step has no variableName, without throwing', () => {
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Remember',
        steps: [
          makeStep({ id: 's1', type: 'set-variable', variableValue: 'Ada' }),
        ],
      });

      expect(() => runWorkflow(workflow, [])).not.toThrow();
    });
  });

  describe('conditional steps', () => {
    it('runs thenSteps when the condition is true', () => {
      const success = vi.spyOn(toast, 'success');
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Branch',
        variables: { role: 'admin' },
        steps: [
          makeStep({
            id: 's1',
            type: 'conditional',
            condition: { variable: 'role', operator: 'eq', value: 'admin' },
            thenSteps: [
              makeStep({ id: 's1a', type: 'show-toast', toastId: 'n1' }),
            ],
            elseSteps: [],
          }),
        ],
      });

      runWorkflow(workflow, [notification]);

      expect(success).toHaveBeenCalledOnce();
    });

    it('runs elseSteps when the condition is false', () => {
      const success = vi.spyOn(toast, 'success');
      const other: ToastConfig = { ...notification, id: 'n2', title: 'Else' };
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Branch',
        variables: { role: 'guest' },
        steps: [
          makeStep({
            id: 's1',
            type: 'conditional',
            condition: { variable: 'role', operator: 'eq', value: 'admin' },
            thenSteps: [
              makeStep({ id: 's1a', type: 'show-toast', toastId: 'n1' }),
            ],
            elseSteps: [
              makeStep({ id: 's1b', type: 'show-toast', toastId: 'n2' }),
            ],
          }),
        ],
      });

      runWorkflow(workflow, [notification, other]);

      expect(success).toHaveBeenCalledOnce();
      expect(success).toHaveBeenCalledWith('Else', expect.anything());
    });

    it.each([
      ['gt', '5', '3', true],
      ['gt', '3', '5', false],
      ['lt', '3', '5', true],
      ['lt', '5', '3', false],
      ['neq', 'a', 'b', true],
      ['neq', 'a', 'a', false],
    ] as const)(
      'evaluates %s(%s, %s) -> %s',
      (operator, actual, compareTo, expected) => {
        const success = vi.spyOn(toast, 'success');
        const workflow = makeWorkflow({
          id: 'w1',
          name: 'Branch',
          variables: { n: actual },
          steps: [
            makeStep({
              id: 's1',
              type: 'conditional',
              condition: { variable: 'n', operator, value: compareTo },
              thenSteps: [
                makeStep({ id: 's1a', type: 'show-toast', toastId: 'n1' }),
              ],
              elseSteps: [],
            }),
          ],
        });

        runWorkflow(workflow, [notification]);

        expect(success.mock.calls.length > 0).toBe(expected);
      },
    );

    it.each([
      ['truthy', 'yes', true],
      ['truthy', '', false],
      ['truthy', 'false', false],
      ['falsy', '', true],
      ['falsy', 'yes', false],
    ] as const)('evaluates %s(%s) -> %s', (operator, actual, expected) => {
      const success = vi.spyOn(toast, 'success');
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Branch',
        variables: { flag: actual },
        steps: [
          makeStep({
            id: 's1',
            type: 'conditional',
            condition: { variable: 'flag', operator, value: '' },
            thenSteps: [
              makeStep({ id: 's1a', type: 'show-toast', toastId: 'n1' }),
            ],
            elseSteps: [],
          }),
        ],
      });

      runWorkflow(workflow, [notification]);

      expect(success.mock.calls.length > 0).toBe(expected);
    });

    it('does nothing if the step has no condition, without throwing', () => {
      const success = vi.spyOn(toast, 'success');
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Branch',
        steps: [
          makeStep({
            id: 's1',
            type: 'conditional',
            thenSteps: [
              makeStep({ id: 's1a', type: 'show-toast', toastId: 'n1' }),
            ],
          }),
        ],
      });

      expect(() => runWorkflow(workflow, [notification])).not.toThrow();
      expect(success).not.toHaveBeenCalled();
    });

    it('does not mutate the workflow across runs', () => {
      const workflow = makeWorkflow({
        id: 'w1',
        name: 'Branch',
        variables: { count: '1' },
        steps: [
          makeStep({
            id: 's1',
            type: 'set-variable',
            variableName: 'count',
            variableValue: '2',
          }),
        ],
      });

      runWorkflow(workflow, []);

      expect(workflow.variables['count']).toBe('1');
    });
  });
});
