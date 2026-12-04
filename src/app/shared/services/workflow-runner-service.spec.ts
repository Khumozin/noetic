import { TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { MockInstance, vi } from 'vitest';
import { WorkflowTrigger } from '../models/workflow.schema';
import { API_FETCH } from './api-runtime-service';
import { ApisService } from './apis-service';
import { NotificationsService } from './notifications-service';
import { PagesService } from './pages-service';
import { WorkflowRunner } from './workflow-runner-service';
import { WorkflowsService } from './workflows-service';

describe('WorkflowRunner', () => {
  let runner: WorkflowRunner;
  let workflows: WorkflowsService;
  let notifications: NotificationsService;
  let apis: ApisService;
  let pages: PagesService;
  let fetchStub: ReturnType<typeof vi.fn>;
  let info: MockInstance<typeof toast.info>;
  let error: MockInstance<typeof toast.error>;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    fetchStub = vi.fn(
      async () =>
        new Response('{"ok":true}', { status: 200, statusText: 'OK' }),
    );
    TestBed.configureTestingModule({
      providers: [{ provide: API_FETCH, useValue: fetchStub }],
    });
    runner = TestBed.inject(WorkflowRunner);
    workflows = TestBed.inject(WorkflowsService);
    notifications = TestBed.inject(NotificationsService);
    apis = TestBed.inject(ApisService);
    pages = TestBed.inject(PagesService);
    info = vi.spyOn(toast, 'info');
    error = vi.spyOn(toast, 'error');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const trigger = (
    type: WorkflowTrigger['type'],
    patch: Partial<WorkflowTrigger> = {},
  ): WorkflowTrigger => ({ type, pageId: null, endpointId: null, ...patch });

  /** A workflow whose only step shows a toast with this title. */
  function toastWorkflow(
    name: string,
    title: string,
    workflowTrigger: WorkflowTrigger = trigger('manual'),
  ): string {
    const toastId = notifications.addNotification({ name, title });
    const id = workflows.addWorkflow({ name, trigger: workflowTrigger });
    workflows.updateStepById(id, workflows.addStep(id, 'show-toast'), {
      toastId,
    });
    return id;
  }

  function addCallStep(workflowId: string, endpointId: string) {
    workflows.updateStepById(
      workflowId,
      workflows.addStep(workflowId, 'call-api'),
      { endpointId },
    );
  }

  const titles = () => info.mock.calls.map(call => String(call[0]));

  describe('run / runById', () => {
    it('should run a workflow', () => {
      const id = toastWorkflow('W', 'ran');

      runner.run(workflows.workflows().find(w => w.id === id)!);

      expect(titles()).toEqual(['ran']);
    });

    it('should run a workflow by id', () => {
      const id = toastWorkflow('W', 'ran by id');

      runner.runById(id);

      expect(titles()).toEqual(['ran by id']);
    });

    it('should do nothing for an id that does not exist', () => {
      expect(() => runner.runById('missing')).not.toThrow();
      expect(info).not.toHaveBeenCalled();
    });

    it('should navigate with a navigate step', () => {
      const pageId = pages.addPage({ name: 'Target' });
      const id = workflows.addWorkflow({ name: 'Go' });
      workflows.updateStepById(id, workflows.addStep(id, 'navigate'), {
        pageId,
      });

      runner.runById(id);

      expect(pages.activePage()?.id).toBe(pageId);
    });

    it('should seed variables', () => {
      const toastId = notifications.addNotification({
        name: 'N',
        title: 'hi ${who}',
      });
      const id = workflows.addWorkflow({ name: 'W' });
      workflows.updateStepById(id, workflows.addStep(id, 'show-toast'), {
        toastId,
      });

      runner.run(workflows.workflows()[0], { who: 'Ada' });

      expect(titles()).toEqual(['hi Ada']);
    });
  });

  describe('runPageEnter', () => {
    it('should run only the page-enter workflows for that page', () => {
      const pageA = pages.addPage({ name: 'A' });
      const pageB = pages.addPage({ name: 'B' });
      toastWorkflow(
        'on A',
        'entered A',
        trigger('page-enter', { pageId: pageA }),
      );
      toastWorkflow(
        'on B',
        'entered B',
        trigger('page-enter', { pageId: pageB }),
      );
      toastWorkflow('manual', 'manual', trigger('manual'));
      toastWorkflow(
        'click',
        'click',
        trigger('button-click', { pageId: pageA }),
      );

      runner.runPageEnter(pageA);

      expect(titles()).toEqual(['entered A']);
    });

    it('should run every workflow waiting on the page', () => {
      const page = pages.addPage({ name: 'A' });
      toastWorkflow('one', 'first', trigger('page-enter', { pageId: page }));
      toastWorkflow('two', 'second', trigger('page-enter', { pageId: page }));

      runner.runPageEnter(page);

      expect(titles()).toEqual(['first', 'second']);
    });

    it('should do nothing for a page nothing is waiting on', () => {
      runner.runPageEnter('nobody');

      expect(info).not.toHaveBeenCalled();
    });
  });

  describe('real calls', () => {
    function realEndpoint(url = 'https://api.example.com/users') {
      return apis.addApi({ name: 'Users', url, useMock: false });
    }

    it('should send a real request for an endpoint with mocking off', async () => {
      const id = workflows.addWorkflow({ name: 'W' });
      addCallStep(id, realEndpoint());

      await runner.runById(id);

      expect(fetchStub).toHaveBeenCalledOnce();
      expect(fetchStub.mock.calls[0][0]).toBe('https://api.example.com/users');
    });

    it('should not send anything for an endpoint that is mocked', async () => {
      const id = workflows.addWorkflow({ name: 'W' });
      addCallStep(
        id,
        apis.addApi({
          name: 'Mocked',
          url: 'https://x.example/',
          useMock: true,
        }),
      );

      await runner.runById(id);

      expect(fetchStub).not.toHaveBeenCalled();
    });

    it('should pass workflow variables into the request', async () => {
      const id = workflows.addWorkflow({ name: 'W' });
      workflows.updateStepById(id, workflows.addStep(id, 'set-variable'), {
        variableName: 'uid',
        variableValue: '42',
      });
      addCallStep(id, realEndpoint('https://api.example.com/users/${uid}'));

      await runner.runById(id);

      expect(fetchStub.mock.calls[0][0]).toBe(
        'https://api.example.com/users/42',
      );
    });

    it('should toast a failure and stop', async () => {
      fetchStub.mockImplementation(
        async () => new Response('', { status: 500, statusText: 'Boom' }),
      );
      const id = toastWorkflow('W', 'never');
      addCallStep(id, realEndpoint());
      const wf = workflows.workflows().find(w => w.id === id)!;
      // the toast step is first, so move the call before it
      workflows.moveStepUp(id, wf.steps[1].id);

      await runner.runById(id);

      expect(error).toHaveBeenCalledWith(
        'Users failed',
        expect.objectContaining({ description: '500 Boom' }),
      );
      expect(titles()).not.toContain('never');
    });
  });

  describe('api-success and api-error triggers', () => {
    let endpointId: string;

    beforeEach(() => {
      endpointId = apis.addApi({
        name: 'Users',
        url: 'https://api.example.com/users',
        useMock: false,
      });
    });

    function caller(): string {
      const id = workflows.addWorkflow({ name: 'Caller' });
      addCallStep(id, endpointId);
      return id;
    }

    const failWith = (status: number, statusText: string) =>
      fetchStub.mockImplementation(
        async () => new Response('', { status, statusText }),
      );

    it('should start an api-success workflow when a call succeeds', async () => {
      toastWorkflow(
        'on ok',
        'it worked',
        trigger('api-success', { endpointId }),
      );

      await runner.runById(caller());

      expect(titles()).toContain('it worked');
    });

    it('should not start an api-error workflow when a call succeeds', async () => {
      toastWorkflow(
        'on fail',
        'it failed',
        trigger('api-error', { endpointId }),
      );

      await runner.runById(caller());

      expect(titles()).not.toContain('it failed');
    });

    it('should start an api-error workflow when a call fails', async () => {
      failWith(503, 'Down');
      toastWorkflow('on fail', 'handled', trigger('api-error', { endpointId }));

      await runner.runById(caller());

      expect(titles()).toContain('handled');
    });

    it('should not start an api-success workflow when a call fails', async () => {
      failWith(503, 'Down');
      toastWorkflow(
        'on ok',
        'wrongly ok',
        trigger('api-success', { endpointId }),
      );

      await runner.runById(caller());

      expect(titles()).not.toContain('wrongly ok');
    });

    it('should start an api-error workflow when the network fails', async () => {
      fetchStub.mockImplementation(async () => {
        throw new TypeError('Failed to fetch');
      });
      toastWorkflow(
        'on fail',
        'offline handled',
        trigger('api-error', { endpointId }),
      );

      await runner.runById(caller());

      expect(titles()).toContain('offline handled');
    });

    it('should give the triggered workflow the status', async () => {
      toastWorkflow(
        'on ok',
        'status ${apiStatus}',
        trigger('api-success', { endpointId }),
      );

      await runner.runById(caller());

      expect(titles()).toContain('status 200');
    });

    it('should give a failed-call workflow the status and the error', async () => {
      failWith(404, 'Not Found');
      toastWorkflow(
        'on fail',
        '${apiStatus}: ${apiError}',
        trigger('api-error', { endpointId }),
      );

      await runner.runById(caller());

      expect(titles()).toContain('404: 404 Not Found');
    });

    it('should only start workflows waiting on that endpoint', async () => {
      const other = apis.addApi({
        name: 'Other',
        url: 'https://o.example/',
        useMock: false,
      });
      toastWorkflow(
        'other',
        'other endpoint',
        trigger('api-success', { endpointId: other }),
      );
      toastWorkflow(
        'mine',
        'this endpoint',
        trigger('api-success', { endpointId }),
      );

      await runner.runById(caller());

      expect(titles()).toContain('this endpoint');
      expect(titles()).not.toContain('other endpoint');
    });

    it('should not start a trigger with no endpoint chosen', async () => {
      toastWorkflow(
        'unset',
        'unset trigger',
        trigger('api-success', { endpointId: null }),
      );

      await runner.runById(caller());

      expect(titles()).not.toContain('unset trigger');
    });

    it('should start every workflow waiting on the endpoint', async () => {
      toastWorkflow(
        'a',
        'first waiter',
        trigger('api-success', { endpointId }),
      );
      toastWorkflow(
        'b',
        'second waiter',
        trigger('api-success', { endpointId }),
      );

      await runner.runById(caller());

      expect(titles()).toEqual(
        expect.arrayContaining(['first waiter', 'second waiter']),
      );
    });

    it('should also start api-success workflows for a mocked call', async () => {
      const mocked = apis.addApi({
        name: 'Mocked',
        url: 'https://m.example/',
        useMock: true,
      });
      toastWorkflow(
        'on ok',
        'mock worked',
        trigger('api-success', { endpointId: mocked }),
      );
      const id = workflows.addWorkflow({ name: 'Caller' });
      addCallStep(id, mocked);

      await runner.runById(id);

      expect(titles()).toContain('mock worked');
      expect(fetchStub).not.toHaveBeenCalled();
    });

    it('should not start a manual workflow just because it calls the endpoint', async () => {
      toastWorkflow('manual', 'manual ran', trigger('manual', { endpointId }));

      await runner.runById(caller());

      expect(titles()).not.toContain('manual ran');
    });

    describe('loops', () => {
      it('should not loop when the triggered workflow calls the same endpoint', async () => {
        const id = workflows.addWorkflow({
          name: 'Self',
          trigger: trigger('api-success', { endpointId }),
        });
        addCallStep(id, endpointId);

        await runner.runById(caller());

        // the caller's call + the triggered workflow's own call, and no more
        expect(fetchStub).toHaveBeenCalledTimes(2);
      });

      it('should not chain: a triggered workflow does not start further triggers', async () => {
        const second = apis.addApi({
          name: 'Second',
          url: 'https://s.example/',
          useMock: false,
        });
        const middle = workflows.addWorkflow({
          name: 'Middle',
          trigger: trigger('api-success', { endpointId }),
        });
        addCallStep(middle, second);
        toastWorkflow(
          'last',
          'chained',
          trigger('api-success', { endpointId: second }),
        );

        await runner.runById(caller());

        expect(fetchStub).toHaveBeenCalledTimes(2); // caller + middle
        expect(titles()).not.toContain('chained');
      });

      it("should not loop between two workflows that call each other's endpoints", async () => {
        const second = apis.addApi({
          name: 'Second',
          url: 'https://s.example/',
          useMock: false,
        });
        const a = workflows.addWorkflow({
          name: 'A',
          trigger: trigger('api-success', { endpointId: second }),
        });
        addCallStep(a, endpointId);
        const b = workflows.addWorkflow({
          name: 'B',
          trigger: trigger('api-success', { endpointId }),
        });
        addCallStep(b, second);

        await runner.runById(caller());

        // caller -> endpoint, triggers B -> second; B's run is not reported
        expect(fetchStub).toHaveBeenCalledTimes(2);
      });
    });
  });
});
