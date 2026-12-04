import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ApiEndpoint } from '../models/api.schema';
import { ToastConfig } from '../models/notification.schema';
import {
  DEFAULT_DELAY_MS,
  DEFAULT_MAX_ATTEMPTS,
  MAX_ATTEMPTS,
  MAX_DELAY_MS,
  Workflow,
  WorkflowStep,
} from '../models/workflow.schema';
import { ApiCallResult } from './api-call';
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
    responseMapping: [],
    delayMs: null,
    maxAttempts: null,
    ...overrides,
  };
}

function makeWorkflow(
  overrides: Partial<Workflow> & Pick<Workflow, 'id' | 'name'>,
): Workflow {
  return {
    steps: [],
    variables: {},
    trigger: { type: 'manual', pageId: null, endpointId: null },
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

      expect(openDialog).toHaveBeenCalledWith('d1', undefined);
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
      useMock: true,
      authScheme: 'none',
      authValue: '',
      apiKeyHeader: 'X-API-Key',
      requestBodyTemplate: '',
      queryParams: [],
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

      expect(navigate).toHaveBeenCalledWith('p1', undefined);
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

  describe('call-api steps with real calls, mapping and triggers', () => {
    const api = (overrides: Partial<ApiEndpoint> = {}): ApiEndpoint => ({
      id: 'e1',
      name: 'Users',
      method: 'GET',
      url: 'https://api.example.com/users',
      description: '',
      headers: [],
      mockResponseJson: '{"user":{"name":"Ada"},"count":3}',
      useMock: true,
      authScheme: 'none',
      authValue: '',
      apiKeyHeader: 'X-API-Key',
      requestBodyTemplate: '',
      queryParams: [],
      ...overrides,
    });

    const okResult = (data: unknown, status = 200): ApiCallResult => ({
      ok: true,
      status,
      statusText: 'OK',
      data,
      error: null,
      mock: false,
    });

    const callStep = (overrides: Partial<WorkflowStep> = {}) =>
      makeStep({
        id: 'call',
        type: 'call-api',
        endpointId: 'e1',
        ...overrides,
      });

    const mapping = (variable: string, path: string, id = variable) => ({
      id,
      variable,
      path,
    });

    const toastStep = (id = 't1') =>
      makeStep({ id: `s-${id}`, type: 'show-toast', toastId: id });

    const notification = (id: string, title: string): ToastConfig =>
      ({
        id,
        name: id,
        title,
        description: 'desc ${n}',
        variant: 'info',
        duration: 4000,
        closeButton: false,
        dismissible: true,
        invert: false,
        important: false,
        position: 'default',
      }) as ToastConfig;

    describe('a mocked call', () => {
      it('should save mapped response values into variables for later steps', () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [
            callStep({ responseMapping: [mapping('who', 'user.name')] }),
            toastStep(),
          ],
        });

        runWorkflow(workflow, [notification('t1', 'Hi ${who}')], undefined, [
          api(),
        ]);

        expect(info).toHaveBeenLastCalledWith(
          'Hi Ada',
          expect.objectContaining({ description: 'desc ' }),
        );
      });

      it('should expose $status for a mocked call', () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [
            callStep({ responseMapping: [mapping('code', '$status')] }),
            toastStep(),
          ],
        });

        runWorkflow(
          workflow,
          [notification('t1', 'Status ${code}')],
          undefined,
          [api()],
        );

        expect(info).toHaveBeenLastCalledWith('Status 200', expect.anything());
      });

      it('should finish synchronously, with nothing to await', () => {
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [callStep(), toastStep()],
        });

        const returned = runWorkflow(
          workflow,
          [notification('t1', 'x')],
          undefined,
          [api()],
        );

        expect(returned).toBeUndefined();
      });

      it('should report the result to onApiResult', () => {
        const onApiResult = vi.fn();
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [callStep()],
        });

        runWorkflow(workflow, [], undefined, [api()], undefined, {
          onApiResult,
        });

        expect(onApiResult).toHaveBeenCalledOnce();
        expect(onApiResult.mock.calls[0][0].id).toBe('e1');
        expect(onApiResult.mock.calls[0][1]).toMatchObject({
          ok: true,
          mock: true,
        });
      });

      it('should not send anything even when a caller supplies callApi', () => {
        const callApi = vi.fn();
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [callStep()],
        });

        runWorkflow(
          workflow,
          [],
          undefined,
          [api({ useMock: true })],
          undefined,
          { callApi },
        );

        expect(callApi).not.toHaveBeenCalled();
      });

      it('should mock an endpoint set to real when no caller can send it', () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [callStep()],
        });

        runWorkflow(workflow, [], undefined, [api({ useMock: false })]);

        expect(info).toHaveBeenCalledWith(
          'Users called',
          expect.objectContaining({
            description: 'GET https://api.example.com/users',
          }),
        );
      });
    });

    describe('a real call', () => {
      const real = () => api({ useMock: false });

      it('should call the supplied callApi with the endpoint and current variables', async () => {
        const callApi = vi.fn(async () => okResult({}));
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          variables: { saved: 'yes' },
          steps: [
            makeStep({
              id: 'v',
              type: 'set-variable',
              variableName: 'id',
              variableValue: '7',
            }),
            callStep(),
          ],
        });

        await runWorkflow(workflow, [], undefined, [real()], undefined, {
          callApi,
        });

        expect(callApi).toHaveBeenCalledOnce();
        const [calledApi, variables] = callApi.mock.calls[0] as unknown as [
          ApiEndpoint,
          Record<string, string>,
        ];
        expect(calledApi.id).toBe('e1');
        expect(variables).toEqual({ saved: 'yes', id: '7' });
      });

      it('should return a promise that settles when the workflow is done', async () => {
        const order: string[] = [];
        vi.spyOn(toast, 'info').mockImplementation((message: unknown) => {
          order.push(String(message));
          return 1;
        });
        const callApi = vi.fn(async () => {
          order.push('network');
          return okResult({});
        });
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [toastStep('before'), callStep(), toastStep('after')],
        });

        const returned = runWorkflow(
          workflow,
          [notification('before', 'before'), notification('after', 'after')],
          undefined,
          [real()],
          undefined,
          { callApi },
        );

        expect(returned).toBeInstanceOf(Promise);
        expect(order).toEqual(['before', 'network']); // the step before ran at once
        await returned;
        expect(order).toEqual(['before', 'network', 'Users called', 'after']);
      });

      it('should map the response into variables for the next steps', async () => {
        const info = vi.spyOn(toast, 'info');
        const callApi = async () => okResult({ user: { name: 'Grace' } });
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [
            callStep({ responseMapping: [mapping('who', 'user.name')] }),
            toastStep(),
          ],
        });

        await runWorkflow(
          workflow,
          [notification('t1', 'Hi ${who}')],
          undefined,
          [real()],
          undefined,
          { callApi },
        );

        expect(info).toHaveBeenLastCalledWith('Hi Grace', expect.anything());
      });

      it('should toast the status of a successful call', async () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [callStep()],
        });

        await runWorkflow(workflow, [], undefined, [real()], undefined, {
          callApi: async () => okResult({}, 201),
        });

        expect(info).toHaveBeenCalledWith(
          'Users called',
          expect.objectContaining({
            description: 'GET https://api.example.com/users → 201 OK',
          }),
        );
      });

      it('should continue past a successful call', async () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [callStep(), toastStep()],
        });

        await runWorkflow(
          workflow,
          [notification('t1', 'after')],
          undefined,
          [real()],
          undefined,
          { callApi: async () => okResult({}) },
        );

        expect(info).toHaveBeenLastCalledWith('after', expect.anything());
      });

      describe('that fails', () => {
        const failing = async (): Promise<ApiCallResult> => ({
          ok: false,
          status: 500,
          statusText: 'Server Error',
          data: { detail: 'x' },
          error: '500 Server Error',
          mock: false,
        });

        it('should toast the error', async () => {
          const error = vi.spyOn(toast, 'error');
          const workflow = makeWorkflow({
            id: 'w',
            name: 'W',
            steps: [callStep()],
          });

          await runWorkflow(workflow, [], undefined, [real()], undefined, {
            callApi: failing,
          });

          expect(error).toHaveBeenCalledWith(
            'Users failed',
            expect.objectContaining({ description: '500 Server Error' }),
          );
        });

        it('should stop the workflow, since later steps depend on it', async () => {
          const info = vi.spyOn(toast, 'info');
          const workflow = makeWorkflow({
            id: 'w',
            name: 'W',
            steps: [callStep(), toastStep()],
          });

          await runWorkflow(
            workflow,
            [notification('t1', 'should not show')],
            undefined,
            [real()],
            undefined,
            { callApi: failing },
          );

          expect(info).not.toHaveBeenCalledWith(
            'should not show',
            expect.anything(),
          );
        });

        it('should not save the response mapping', async () => {
          const workflow = makeWorkflow({
            id: 'w',
            name: 'W',
            steps: [
              callStep({ responseMapping: [mapping('x', 'detail')] }),
              toastStep(),
            ],
          });
          const info = vi.spyOn(toast, 'info');

          await runWorkflow(
            workflow,
            [notification('t1', '[${x}]')],
            undefined,
            [real()],
            undefined,
            { callApi: failing },
          );

          expect(info).not.toHaveBeenCalledWith('[]', expect.anything());
        });

        it('should still report the failure to onApiResult', async () => {
          const onApiResult = vi.fn();
          const workflow = makeWorkflow({
            id: 'w',
            name: 'W',
            steps: [callStep()],
          });

          await runWorkflow(workflow, [], undefined, [real()], undefined, {
            callApi: failing,
            onApiResult,
          });

          expect(onApiResult.mock.calls[0][1]).toMatchObject({
            ok: false,
            status: 500,
          });
        });

        it('should stop the enclosing steps when a call inside a branch fails', async () => {
          const info = vi.spyOn(toast, 'info');
          const workflow = makeWorkflow({
            id: 'w',
            name: 'W',
            variables: { go: '1' },
            steps: [
              makeStep({
                id: 'c',
                type: 'conditional',
                condition: { variable: 'go', operator: 'truthy', value: '' },
                thenSteps: [callStep({ id: 'inner' })],
              }),
              toastStep(),
            ],
          });

          await runWorkflow(
            workflow,
            [notification('t1', 'after the branch')],
            undefined,
            [real()],
            undefined,
            { callApi: failing },
          );

          expect(info).not.toHaveBeenCalledWith(
            'after the branch',
            expect.anything(),
          );
        });
      });

      it('should continue after a successful call inside a branch', async () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          variables: { go: '1' },
          steps: [
            makeStep({
              id: 'c',
              type: 'conditional',
              condition: { variable: 'go', operator: 'truthy', value: '' },
              thenSteps: [callStep({ id: 'inner' })],
            }),
            toastStep(),
          ],
        });

        await runWorkflow(
          workflow,
          [notification('t1', 'after the branch')],
          undefined,
          [real()],
          undefined,
          { callApi: async () => okResult({}) },
        );

        expect(info).toHaveBeenLastCalledWith(
          'after the branch',
          expect.anything(),
        );
      });

      it('should run several calls one after another', async () => {
        const order: string[] = [];
        const callApi = vi.fn(async (a: ApiEndpoint) => {
          order.push(`start ${a.id}`);
          await Promise.resolve();
          order.push(`end ${a.id}`);
          return okResult({});
        });
        const second = { ...real(), id: 'e2', name: 'Second' };
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [callStep(), callStep({ id: 'c2', endpointId: 'e2' })],
        });

        await runWorkflow(
          workflow,
          [],
          undefined,
          [real(), second],
          undefined,
          { callApi },
        );

        expect(order).toEqual(['start e1', 'end e1', 'start e2', 'end e2']);
      });
    });

    describe('seeded variables', () => {
      it('should start the run with the seed', () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [toastStep()],
        });

        runWorkflow(
          workflow,
          [notification('t1', 'status ${apiStatus}')],
          undefined,
          [],
          undefined,
          { seed: { apiStatus: '500' } },
        );

        expect(info).toHaveBeenCalledWith('status 500', expect.anything());
      });

      it('should let the seed override a saved variable', () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          variables: { v: 'saved' },
          steps: [toastStep()],
        });

        runWorkflow(
          workflow,
          [notification('t1', '${v}')],
          undefined,
          [],
          undefined,
          { seed: { v: 'seeded' } },
        );

        expect(info).toHaveBeenCalledWith('seeded', expect.anything());
      });

      it('should not change the workflow it ran', () => {
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          variables: { a: '1' },
        });

        runWorkflow(workflow, [], undefined, [], undefined, {
          seed: { b: '2' },
        });

        expect(workflow.variables).toEqual({ a: '1' });
      });
    });

    describe('variables in notifications', () => {
      it('should fill ${var} in the title and the description', () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [
            makeStep({
              id: 'v',
              type: 'set-variable',
              variableName: 'n',
              variableValue: '3',
            }),
            toastStep(),
          ],
        });

        runWorkflow(workflow, [notification('t1', '${n} new')], undefined, []);

        expect(info).toHaveBeenCalledWith(
          '3 new',
          expect.objectContaining({ description: 'desc 3' }),
        );
      });

      it('should leave a notification without placeholders exactly as written', () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [toastStep()],
        });

        runWorkflow(
          workflow,
          [{ ...notification('t1', 'Plain'), description: 'Text' }],
          undefined,
          [],
        );

        expect(info).toHaveBeenCalledWith(
          'Plain',
          expect.objectContaining({ description: 'Text' }),
        );
      });
    });
  });

  describe('delay, refresh-data and repeat-until', () => {
    const step = (id: string, type: WorkflowStep['type'], o = {}) =>
      makeStep({ id, type, ...o });
    const toastN = (id: string): ToastConfig =>
      ({
        id,
        name: id,
        title: id,
        description: '',
        variant: 'info',
        duration: 4000,
        closeButton: false,
        dismissible: true,
        invert: false,
        important: false,
        position: 'default',
      }) as ToastConfig;
    const show = (id: string) => step(`s-${id}`, 'show-toast', { toastId: id });
    const inc = (name = 'n') =>
      // counts how many times it ran, through a variable
      step(`inc-${Math.random()}`, 'set-variable', {
        variableName: name,
        variableValue: '1',
      });

    const noWait = () => vi.fn(async () => true);

    describe('base variables', () => {
      it('should sit under the workflow variables and over nothing else', () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          variables: { a: 'own' },
          steps: [show('t')],
        });
        const config = {
          ...toastN('t'),
          title: '${a}-${b}-${c}',
        };

        runWorkflow(workflow, [config], undefined, [], undefined, {
          base: { a: 'base', b: 'base' },
          seed: { c: 'seed' },
        });

        expect(info).toHaveBeenCalledWith('own-base-seed', expect.anything());
      });
    });

    describe('delay', () => {
      it('should wait the given time, then carry on', async () => {
        const sleep = noWait();
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [step('d', 'delay', { delayMs: 2500 }), show('t')],
        });

        const result = runWorkflow(
          workflow,
          [toastN('t')],
          undefined,
          [],
          undefined,
          { sleep },
        );

        expect(result).toBeInstanceOf(Promise);
        expect(info).not.toHaveBeenCalled();
        await result;
        expect(sleep).toHaveBeenCalledWith(2500, undefined);
        expect(info).toHaveBeenCalledOnce();
      });

      it('should cap a long wait', async () => {
        const sleep = noWait();
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [step('d', 'delay', { delayMs: 9_999_999 })],
        });

        await runWorkflow(workflow, [], undefined, [], undefined, { sleep });

        expect(sleep).toHaveBeenCalledWith(MAX_DELAY_MS, undefined);
      });

      it('should not wait a negative time', async () => {
        const sleep = noWait();
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [step('d', 'delay', { delayMs: -5 })],
        });

        await runWorkflow(workflow, [], undefined, [], undefined, { sleep });

        expect(sleep).toHaveBeenCalledWith(0, undefined);
      });

      it('should use the default when no time is set', async () => {
        const sleep = noWait();
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [step('d', 'delay')],
        });

        await runWorkflow(workflow, [], undefined, [], undefined, { sleep });

        expect(sleep).toHaveBeenCalledWith(DEFAULT_DELAY_MS, undefined);
      });

      it('should stop the workflow when the run is aborted during the wait', async () => {
        const info = vi.spyOn(toast, 'info');
        const controller = new AbortController();
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [step('d', 'delay', { delayMs: 60_000 }), show('t')],
        });

        const result = runWorkflow(
          workflow,
          [toastN('t')],
          undefined,
          [],
          undefined,
          {
            signal: controller.signal,
          },
        );
        controller.abort();
        await result;

        expect(info).not.toHaveBeenCalled();
      });

      it('should not start a step when already aborted', () => {
        const info = vi.spyOn(toast, 'info');
        const controller = new AbortController();
        controller.abort();
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [show('t')],
        });

        runWorkflow(workflow, [toastN('t')], undefined, [], undefined, {
          signal: controller.signal,
        });

        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('refresh-data', () => {
      it('should ask for the endpoint to be loaded again and wait for it', async () => {
        const order: string[] = [];
        const refreshData = vi.fn(async () => {
          order.push('refresh');
        });
        vi.spyOn(toast, 'info').mockImplementation(() => {
          order.push('toast');
          return 1;
        });
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [step('r', 'refresh-data', { endpointId: 'e1' }), show('t')],
        });

        await runWorkflow(workflow, [toastN('t')], undefined, [], undefined, {
          refreshData,
        });

        expect(refreshData).toHaveBeenCalledWith('e1', {});
        expect(order).toEqual(['refresh', 'toast']);
      });

      it('should do nothing without an endpoint', () => {
        const refreshData = vi.fn();
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [step('r', 'refresh-data')],
        });

        runWorkflow(workflow, [], undefined, [], undefined, { refreshData });

        expect(refreshData).not.toHaveBeenCalled();
      });

      it('should do nothing when the caller cannot refresh', () => {
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [step('r', 'refresh-data', { endpointId: 'e1' })],
        });

        expect(
          runWorkflow(workflow, [], undefined, [], undefined),
        ).toBeUndefined();
      });

      it('should carry on when the refresh fails', async () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [step('r', 'refresh-data', { endpointId: 'e1' }), show('t')],
        });

        await runWorkflow(workflow, [toastN('t')], undefined, [], undefined, {
          refreshData: () => Promise.reject(new Error('boom')),
        });

        expect(info).toHaveBeenCalledOnce();
      });
    });

    describe('repeat-until', () => {
      /** Each run of the body sets `status` to the next value in the list. */
      const polling = (statuses: string[], maxAttempts: number | null = 5) => {
        let call = 0;
        const callApi = vi.fn(async () => ({
          ok: true,
          status: 200,
          statusText: 'OK',
          data: { status: statuses[Math.min(call++, statuses.length - 1)] },
          error: null,
          mock: false,
        }));
        const api = {
          id: 'e1',
          name: 'Poll',
          method: 'GET' as const,
          url: 'https://x.test/',
          description: '',
          headers: [],
          mockResponseJson: '',
          useMock: false,
          authScheme: 'none' as const,
          authValue: '',
          apiKeyHeader: 'X-API-Key',
          requestBodyTemplate: '',
          queryParams: [],
        };
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [
            step('rep', 'repeat-until', {
              maxAttempts,
              delayMs: 500,
              condition: { variable: 'status', operator: 'eq', value: 'DONE' },
              thenSteps: [
                step('c', 'call-api', {
                  endpointId: 'e1',
                  responseMapping: [
                    { id: 'm', variable: 'status', path: 'status' },
                  ],
                }),
              ],
            }),
            show('t'),
          ],
        });
        return { workflow, api, callApi };
      };

      it('should run once and carry on when the condition already holds', async () => {
        const { workflow, api, callApi } = polling(['DONE']);
        const sleep = noWait();
        const info = vi.spyOn(toast, 'info');

        await runWorkflow(
          workflow,
          [toastN('t')],
          undefined,
          [api],
          undefined,
          { callApi, sleep },
        );

        expect(callApi).toHaveBeenCalledTimes(1);
        expect(sleep).not.toHaveBeenCalled();
        expect(info).toHaveBeenLastCalledWith('t', expect.anything());
      });

      it('should repeat, waiting between tries, until the condition holds', async () => {
        const { workflow, api, callApi } = polling([
          'PENDING',
          'PENDING',
          'DONE',
        ]);
        const sleep = noWait();

        await runWorkflow(
          workflow,
          [toastN('t')],
          undefined,
          [api],
          undefined,
          { callApi, sleep },
        );

        expect(callApi).toHaveBeenCalledTimes(3);
        expect(sleep).toHaveBeenCalledTimes(2);
        expect(sleep).toHaveBeenCalledWith(500, undefined);
      });

      it('should give up after the most tries and stop the workflow', async () => {
        const { workflow, api, callApi } = polling(['PENDING'], 3);
        const error = vi.spyOn(toast, 'error');
        const info = vi.spyOn(toast, 'info');

        await runWorkflow(
          workflow,
          [toastN('t')],
          undefined,
          [api],
          undefined,
          {
            callApi,
            sleep: noWait(),
          },
        );

        expect(callApi).toHaveBeenCalledTimes(3);
        expect(error).toHaveBeenCalledWith(
          'Gave up waiting',
          expect.objectContaining({
            description: 'The condition was still not met after 3 tries.',
          }),
        );
        expect(info).not.toHaveBeenCalledWith('t', expect.anything());
      });

      it('should say "1 try" in the singular', async () => {
        const { workflow, api, callApi } = polling(['PENDING'], 1);
        const error = vi.spyOn(toast, 'error');

        await runWorkflow(workflow, [], undefined, [api], undefined, {
          callApi,
          sleep: noWait(),
        });

        expect(error).toHaveBeenCalledWith(
          'Gave up waiting',
          expect.objectContaining({
            description: 'The condition was still not met after 1 try.',
          }),
        );
      });

      it('should never exceed the hard limit, however many tries are asked for', async () => {
        const { workflow, api, callApi } = polling(['PENDING'], 1_000_000);

        await runWorkflow(workflow, [], undefined, [api], undefined, {
          callApi,
          sleep: noWait(),
        });

        expect(callApi).toHaveBeenCalledTimes(MAX_ATTEMPTS);
      });

      it('should try once at least, even when asked for none', async () => {
        const { workflow, api, callApi } = polling(['PENDING'], 0);

        await runWorkflow(workflow, [], undefined, [api], undefined, {
          callApi,
          sleep: noWait(),
        });

        expect(callApi).toHaveBeenCalledTimes(1);
      });

      it('should use the default number of tries when none is set', async () => {
        const { workflow, api, callApi } = polling(['PENDING'], null);

        await runWorkflow(workflow, [], undefined, [api], undefined, {
          callApi,
          sleep: noWait(),
        });

        expect(callApi).toHaveBeenCalledTimes(DEFAULT_MAX_ATTEMPTS);
      });

      it('should stop at once when a step inside fails', async () => {
        const { workflow, api } = polling(['PENDING']);
        const callApi = vi.fn(async () => ({
          ok: false,
          status: 500,
          statusText: '',
          data: null,
          error: '500',
          mock: false,
        }));

        await runWorkflow(
          workflow,
          [toastN('t')],
          undefined,
          [api],
          undefined,
          {
            callApi,
            sleep: noWait(),
          },
        );

        expect(callApi).toHaveBeenCalledTimes(1);
      });

      it('should run its steps once, then continue, when it has no condition', async () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          steps: [
            step('rep', 'repeat-until', { thenSteps: [show('t')] }),
            show('t'),
          ],
        });

        await runWorkflow(workflow, [toastN('t')], undefined, [], undefined, {
          sleep: noWait(),
        });

        expect(info).toHaveBeenCalledTimes(2);
      });

      it('should stop waiting when the run is aborted', async () => {
        const { workflow, api, callApi } = polling(['PENDING'], 10);
        const controller = new AbortController();
        const sleep = vi.fn(async () => {
          controller.abort();
          return false;
        });

        await runWorkflow(
          workflow,
          [toastN('t')],
          undefined,
          [api],
          undefined,
          {
            callApi,
            sleep,
            signal: controller.signal,
          },
        );

        expect(callApi).toHaveBeenCalledTimes(1);
      });

      it('should drop a response that arrives after the run was cancelled', async () => {
        const controller = new AbortController();
        const info = vi.spyOn(toast, 'info');
        const { workflow, api } = polling(['PENDING']);
        const callApi = vi.fn(async () => {
          controller.abort();
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            data: {},
            error: null,
            mock: false,
          };
        });

        await runWorkflow(
          workflow,
          [toastN('t')],
          undefined,
          [api],
          undefined,
          {
            callApi,
            signal: controller.signal,
          },
        );

        expect(info).not.toHaveBeenCalled();
      });

      it('should always return a promise, since it may have to wait', () => {
        const workflow = makeWorkflow({
          id: 'w',
          name: 'W',
          variables: { done: 'yes' },
          steps: [
            step('rep', 'repeat-until', {
              condition: { variable: 'done', operator: 'truthy', value: '' },
              thenSteps: [inc()],
            }),
          ],
        });

        expect(runWorkflow(workflow, [], undefined, [])).toBeInstanceOf(
          Promise,
        );
      });
    });
  });

  describe('steps added for apps that run on their own', () => {
    const wfWith = (...steps: WorkflowStep[]) =>
      makeWorkflow({ id: 'w', name: 'W', steps });
    const cfg = (title: string): ToastConfig =>
      ({
        id: 't',
        name: 't',
        title,
        description: '',
        variant: 'info',
        duration: 4000,
        closeButton: false,
        dismissible: true,
        invert: false,
        important: false,
        position: 'default',
      }) as ToastConfig;
    const toastStep = () =>
      makeStep({ id: 'show', type: 'show-toast', toastId: 't' });

    describe('set-variable', () => {
      it('should fill ${...} in its value from the variables so far', () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = wfWith(
          makeStep({
            id: 'a',
            type: 'set-variable',
            variableName: 'first',
            variableValue: 'Ada',
          }),
          makeStep({
            id: 'b',
            type: 'set-variable',
            variableName: 'greeting',
            variableValue: 'Hi ${first}!',
          }),
          toastStep(),
        );

        runWorkflow(workflow, [cfg('${greeting}')]);

        expect(info).toHaveBeenCalledWith('Hi Ada!', expect.anything());
      });

      it('should read a seeded row value', () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = wfWith(
          makeStep({
            id: 'a',
            type: 'set-variable',
            variableName: 'who',
            variableValue: '${row.name}',
          }),
          toastStep(),
        );

        runWorkflow(workflow, [cfg('${who}')], undefined, [], undefined, {
          seed: { 'row.name': 'Bob' },
        });

        expect(info).toHaveBeenCalledWith('Bob', expect.anything());
      });

      it('should make an unknown name empty and keep plain text as it is', () => {
        const info = vi.spyOn(toast, 'info');
        const workflow = wfWith(
          makeStep({
            id: 'a',
            type: 'set-variable',
            variableName: 'x',
            variableValue: '[${nope}] $5',
          }),
          toastStep(),
        );

        runWorkflow(workflow, [cfg('${x}')]);

        expect(info).toHaveBeenCalledWith('[] $5', expect.anything());
      });
    });

    describe('reset-form', () => {
      it('should clear the forms', () => {
        const resetForm = vi.fn();

        runWorkflow(
          wfWith(makeStep({ id: 'r', type: 'reset-form' })),
          [],
          undefined,
          [],
          undefined,
          {
            resetForm,
          },
        );

        expect(resetForm).toHaveBeenCalledOnce();
      });

      it('should carry on when nothing can clear forms', () => {
        const info = vi.spyOn(toast, 'info');

        runWorkflow(
          wfWith(makeStep({ id: 'r', type: 'reset-form' }), toastStep()),
          [cfg('after')],
        );

        expect(info).toHaveBeenCalledWith('after', expect.anything());
      });
    });

    describe('copy-to-clipboard', () => {
      const copyStep = (text: string | null) =>
        makeStep({ id: 'c', type: 'copy-to-clipboard', variableValue: text });

      it('should copy the text, with ${...} filled in', async () => {
        const copyToClipboard = vi.fn(async () => undefined);

        await runWorkflow(
          wfWith(copyStep('id=${row.id}')),
          [],
          undefined,
          [],
          undefined,
          {
            copyToClipboard,
            seed: { 'row.id': '42' },
          },
        );

        expect(copyToClipboard).toHaveBeenCalledWith('id=42');
      });

      it('should confirm with a toast and carry on', async () => {
        const success = vi.spyOn(toast, 'success');
        const info = vi.spyOn(toast, 'info');

        await runWorkflow(
          wfWith(copyStep('x'), toastStep()),
          [cfg('after')],
          undefined,
          [],
          undefined,
          {
            copyToClipboard: async () => undefined,
          },
        );

        expect(success).toHaveBeenCalledWith('Copied to clipboard');
        expect(info).toHaveBeenCalledWith('after', expect.anything());
      });

      it('should say so, and carry on, when the browser refuses', async () => {
        const error = vi.spyOn(toast, 'error');
        const info = vi.spyOn(toast, 'info');

        await runWorkflow(
          wfWith(copyStep('x'), toastStep()),
          [cfg('after')],
          undefined,
          [],
          undefined,
          {
            copyToClipboard: async () => {
              throw new Error('denied');
            },
          },
        );

        expect(error).toHaveBeenCalledWith('Could not copy', expect.anything());
        expect(info).toHaveBeenCalledWith('after', expect.anything());
      });

      it('should use the browser’s clipboard by default', async () => {
        const writeText = vi.fn(async () => undefined);
        vi.stubGlobal('navigator', { clipboard: { writeText } });

        await runWorkflow(wfWith(copyStep('hello')), []);

        expect(writeText).toHaveBeenCalledWith('hello');
        vi.unstubAllGlobals();
      });
    });

    describe('show-dialog with the clicked row', () => {
      const dialogStep = (passContext: boolean) =>
        makeStep({ id: 'd', type: 'show-dialog', dialogId: 'd1', passContext });

      it('should hand the run’s variables to the dialog when asked', () => {
        const openDialog = vi.fn();

        runWorkflow(wfWith(dialogStep(true)), [], openDialog, [], undefined, {
          seed: { 'row.accountId': 'a1', 'row.owner': 'Ada' },
        });

        expect(openDialog).toHaveBeenCalledWith('d1', {
          'row.accountId': 'a1',
          'row.owner': 'Ada',
        });
      });

      it('should pass nothing otherwise', () => {
        const openDialog = vi.fn();

        runWorkflow(wfWith(dialogStep(false)), [], openDialog, [], undefined, {
          seed: { 'row.accountId': 'a1' },
        });

        expect(openDialog).toHaveBeenCalledWith('d1', undefined);
      });

      it('should pass a copy, so the dialog cannot change the run', () => {
        const openDialog = vi.fn(
          (_id: string, context?: Record<string, string>) => {
            if (context) context['row.accountId'] = 'changed';
          },
        );
        const info = vi.spyOn(toast, 'info');

        runWorkflow(
          wfWith(dialogStep(true), toastStep()),
          [cfg('${row.accountId}')],
          openDialog,
          [],
          undefined,
          { seed: { 'row.accountId': 'a1' } },
        );

        expect(info).toHaveBeenCalledWith('a1', expect.anything());
      });
    });

    describe('onDone', () => {
      it('should say true when the workflow ran to the end', () => {
        const onDone = vi.fn();

        runWorkflow(wfWith(toastStep()), [cfg('x')], undefined, [], undefined, {
          onDone,
        });

        expect(onDone).toHaveBeenCalledExactlyOnceWith(true);
      });

      it('should say true after waiting for a real call', async () => {
        const onDone = vi.fn();
        const api = {
          id: 'e1',
          name: 'A',
          method: 'GET' as const,
          url: 'https://x.test/',
          description: '',
          headers: [],
          mockResponseJson: '',
          useMock: false,
          authScheme: 'none' as const,
          authValue: '',
          apiKeyHeader: 'X-API-Key',
          requestBodyTemplate: '',
          queryParams: [],
        };

        await runWorkflow(
          wfWith(makeStep({ id: 'c', type: 'call-api', endpointId: 'e1' })),
          [],
          undefined,
          [api],
          undefined,
          {
            onDone,
            callApi: async () => ({
              ok: true,
              status: 200,
              statusText: 'OK',
              data: {},
              error: null,
              mock: false,
            }),
          },
        );

        expect(onDone).toHaveBeenCalledExactlyOnceWith(true);
      });

      it('should say false when a call failed and the workflow stopped', async () => {
        const onDone = vi.fn();
        const api = {
          id: 'e1',
          name: 'A',
          method: 'GET' as const,
          url: 'https://x.test/',
          description: '',
          headers: [],
          mockResponseJson: '',
          useMock: false,
          authScheme: 'none' as const,
          authValue: '',
          apiKeyHeader: 'X-API-Key',
          requestBodyTemplate: '',
          queryParams: [],
        };

        await runWorkflow(
          wfWith(makeStep({ id: 'c', type: 'call-api', endpointId: 'e1' })),
          [],
          undefined,
          [api],
          undefined,
          {
            onDone,
            callApi: async () => ({
              ok: false,
              status: 400,
              statusText: '',
              data: null,
              error: '400',
              mock: false,
            }),
          },
        );

        expect(onDone).toHaveBeenCalledExactlyOnceWith(false);
      });

      it('should say false when the run was cancelled', () => {
        const onDone = vi.fn();
        const controller = new AbortController();
        controller.abort();

        runWorkflow(wfWith(toastStep()), [cfg('x')], undefined, [], undefined, {
          onDone,
          signal: controller.signal,
        });

        expect(onDone).toHaveBeenCalledExactlyOnceWith(false);
      });
    });

    describe('a failed call’s toast', () => {
      it('should show what the server said', async () => {
        const error = vi.spyOn(toast, 'error');
        const api = {
          id: 'e1',
          name: 'Transfer',
          method: 'POST' as const,
          url: 'https://x.test/',
          description: '',
          headers: [],
          mockResponseJson: '',
          useMock: false,
          authScheme: 'none' as const,
          authValue: '',
          apiKeyHeader: 'X-API-Key',
          requestBodyTemplate: '',
          queryParams: [],
        };

        await runWorkflow(
          wfWith(makeStep({ id: 'c', type: 'call-api', endpointId: 'e1' })),
          [],
          undefined,
          [api],
          undefined,
          {
            callApi: async () => ({
              ok: false,
              status: 400,
              statusText: 'Bad Request',
              data: null,
              error: '400 Bad Request',
              message: 'Insufficient funds',
              mock: false,
            }),
          },
        );

        expect(error).toHaveBeenCalledWith(
          'Transfer failed',
          expect.objectContaining({ description: 'Insufficient funds' }),
        );
      });
    });
  });

  describe('set-field and navigating with the clicked row', () => {
    const wf = (...steps: WorkflowStep[]) =>
      makeWorkflow({ id: 'w', name: 'W', steps });
    const cfg = (title: string): ToastConfig =>
      ({
        id: 't',
        name: 't',
        title,
        description: '',
        variant: 'info',
        duration: 4000,
        closeButton: false,
        dismissible: true,
        invert: false,
        important: false,
        position: 'default',
      }) as ToastConfig;
    const fieldStep = (name: string | null, value: string | null) =>
      makeStep({
        id: 'f',
        type: 'set-field',
        variableName: name,
        variableValue: value,
      });

    it('should write the value into the form', () => {
      const setFormValue = vi.fn();

      runWorkflow(
        wf(fieldStep('ownerName', 'Ada')),
        [],
        undefined,
        [],
        undefined,
        { setFormValue },
      );

      expect(setFormValue).toHaveBeenCalledWith('ownerName', 'Ada');
    });

    it('should fill ${...} in the value', () => {
      const setFormValue = vi.fn();

      runWorkflow(
        wf(fieldStep('owner', '${row.name}')),
        [],
        undefined,
        [],
        undefined,
        {
          setFormValue,
          seed: { 'row.name': 'Bob' },
        },
      );

      expect(setFormValue).toHaveBeenCalledWith('owner', 'Bob');
    });

    it('should let the steps after it read the value', () => {
      const info = vi.spyOn(toast, 'info');

      runWorkflow(
        wf(
          fieldStep('owner', 'Cy'),
          makeStep({ id: 's', type: 'show-toast', toastId: 't' }),
        ),
        [cfg('Hi ${owner}')],
      );

      expect(info).toHaveBeenCalledWith('Hi Cy', expect.anything());
    });

    it('should do nothing without a field name', () => {
      const setFormValue = vi.fn();

      runWorkflow(
        wf(fieldStep(null, 'x'), fieldStep('  ', 'y')),
        [],
        undefined,
        [],
        undefined,
        { setFormValue },
      );

      expect(setFormValue).not.toHaveBeenCalled();
    });

    it('should trim the field name and carry on when nothing can fill forms', () => {
      const info = vi.spyOn(toast, 'info');

      runWorkflow(
        wf(
          fieldStep(' a ', '1'),
          makeStep({ id: 's', type: 'show-toast', toastId: 't' }),
        ),
        [cfg('${a}')],
      );

      expect(info).toHaveBeenCalledWith('1', expect.anything());
    });

    describe('navigate', () => {
      const nav = (passContext: boolean) =>
        makeStep({ id: 'n', type: 'navigate', pageId: 'p1', passContext });

      it('should hand the run’s variables to the page when asked', () => {
        const navigate = vi.fn();

        runWorkflow(wf(nav(true)), [], undefined, [], navigate, {
          seed: { 'row.id': '7' },
        });

        expect(navigate).toHaveBeenCalledWith('p1', { 'row.id': '7' });
      });

      it('should pass nothing otherwise', () => {
        const navigate = vi.fn();

        runWorkflow(wf(nav(false)), [], undefined, [], navigate, {
          seed: { 'row.id': '7' },
        });

        expect(navigate).toHaveBeenCalledWith('p1', undefined);
      });

      it('should pass a copy', () => {
        const info = vi.spyOn(toast, 'info');
        const navigate = vi.fn((_id: string, ctx?: Record<string, string>) => {
          if (ctx) ctx['row.id'] = 'changed';
        });

        runWorkflow(
          wf(
            nav(true),
            makeStep({ id: 's', type: 'show-toast', toastId: 't' }),
          ),
          [cfg('${row.id}')],
          undefined,
          [],
          navigate,
          { seed: { 'row.id': '7' } },
        );

        expect(info).toHaveBeenCalledWith('7', expect.anything());
      });
    });
  });
});
