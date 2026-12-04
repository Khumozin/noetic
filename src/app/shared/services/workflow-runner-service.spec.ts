import { TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { MockInstance, vi } from 'vitest';
import { WorkflowTrigger } from '../models/workflow.schema';
import { ApiDataService } from './api-data-service';
import { API_FETCH } from './api-runtime-service';
import { ApisService } from './apis-service';
import { AppService } from './app-service';
import { EnvironmentsService } from './environments-service';
import { FormStateService } from './form-state-service';
import { NotificationsService } from './notifications-service';
import { PageArgsService } from './page-args-service';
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

  describe('environment and form values', () => {
    it('should let a workflow read environment values', () => {
      TestBed.inject(EnvironmentsService).addEnvironment('Dev', [
        { key: 'region', value: 'eu' },
      ]);
      const id = toastWorkflow('W', 'in ${region}');

      runner.runById(id);

      expect(titles()).toEqual(['in eu']);
    });

    it("should let the workflow's own variable beat the environment's", () => {
      TestBed.inject(EnvironmentsService).addEnvironment('Dev', [
        { key: 'region', value: 'eu' },
      ]);
      const id = toastWorkflow('W', '${region}');
      workflows.updateWorkflow(id, { variables: { region: 'own' } });

      runner.runById(id);

      expect(titles()).toEqual(['own']);
    });

    it('should let a workflow read what was typed in the forms', () => {
      TestBed.inject(FormStateService).set('ownerName', 'Ada');
      const id = toastWorkflow('W', 'hi ${ownerName}');

      runner.runById(id);

      expect(titles()).toEqual(['hi Ada']);
    });

    it('should let form values beat the environment', () => {
      TestBed.inject(EnvironmentsService).addEnvironment('Dev', [
        { key: 'x', value: 'env' },
      ]);
      TestBed.inject(FormStateService).set('x', 'form');
      const id = toastWorkflow('W', '${x}');

      runner.runById(id);

      expect(titles()).toEqual(['form']);
    });

    it('should let a seed beat form values', () => {
      TestBed.inject(FormStateService).set('row.id', 'form');
      const id = toastWorkflow('W', '${row.id}');

      runner.runById(id, { 'row.id': '7' });

      expect(titles()).toEqual(['7']);
    });

    it('should pass form values into a request body', async () => {
      TestBed.inject(FormStateService).set('ownerName', 'Ada');
      TestBed.inject(FormStateService).set('amount', '12.5');
      const endpoint = apis.addApi({
        name: 'Create',
        method: 'POST',
        url: 'https://x.test/accounts',
        useMock: false,
        requestBodyTemplate:
          '{"ownerName":"${ownerName}","amount":"${amount:number}"}',
      });
      const id = workflows.addWorkflow({ name: 'W' });
      addCallStep(id, endpoint);

      await runner.runById(id);

      expect(JSON.parse(fetchStub.mock.calls[0][1].body)).toEqual({
        ownerName: 'Ada',
        amount: 12.5,
      });
    });

    it('should use an environment base URL for a request', async () => {
      TestBed.inject(EnvironmentsService).addEnvironment('Dev', [
        { key: 'base', value: 'http://localhost:5001' },
      ]);
      const endpoint = apis.addApi({
        name: 'List',
        url: '${base}/api/accounts',
        useMock: false,
      });
      const id = workflows.addWorkflow({ name: 'W' });
      addCallStep(id, endpoint);

      await runner.runById(id);

      expect(fetchStub.mock.calls[0][0]).toBe(
        'http://localhost:5001/api/accounts',
      );
    });
  });

  describe('submitForm', () => {
    let pageId: string;

    const addField = (over: Record<string, unknown>) =>
      pages.updatePage(pageId, {
        rows: [
          {
            id: 'r',
            fields: [
              ...(pages.pages().find(p => p.id === pageId)?.rows[0]?.fields ??
                []),
              {
                id: `f${Math.random()}`,
                type: 'text',
                required: false,
                label: 'Name',
                ...over,
              },
            ],
          },
        ],
      });

    beforeEach(() => {
      pageId = pages.addPage({ name: 'Form' });
    });

    it("should start the page's form-submit workflows when the form is valid", () => {
      toastWorkflow(
        'on submit',
        'submitted',
        trigger('form-submit', { pageId }),
      );

      expect(runner.submitForm(pageId)).toBe(true);
      expect(titles()).toEqual(['submitted']);
    });

    it('should not start them while a required field is empty', () => {
      addField({ required: true });
      toastWorkflow(
        'on submit',
        'submitted',
        trigger('form-submit', { pageId }),
      );

      expect(runner.submitForm(pageId)).toBe(false);
      expect(titles()).toEqual([]);
    });

    it('should show the problems under the fields', () => {
      addField({ required: true });

      runner.submitForm(pageId);

      expect(TestBed.inject(FormStateService).errors()).toEqual({
        name: 'Name is required.',
      });
    });

    it('should clear old problems once the form is valid', () => {
      addField({ required: true });
      runner.submitForm(pageId);

      TestBed.inject(FormStateService).set('name', 'Ada');
      runner.submitForm(pageId);

      expect(TestBed.inject(FormStateService).errors()).toEqual({});
    });

    it('should give the workflow what was entered', () => {
      addField({ required: true });
      TestBed.inject(FormStateService).set('name', 'Ada');
      toastWorkflow(
        'on submit',
        'hi ${name}',
        trigger('form-submit', { pageId }),
      );

      runner.submitForm(pageId);

      expect(titles()).toEqual(['hi Ada']);
    });

    it('should not start the form-submit workflows of another page', () => {
      const other = pages.addPage({ name: 'Other' });
      toastWorkflow(
        'other',
        'wrong',
        trigger('form-submit', { pageId: other }),
      );

      runner.submitForm(pageId);

      expect(titles()).toEqual([]);
    });

    it('should not start workflows with other triggers', () => {
      toastWorkflow('enter', 'wrong', trigger('page-enter', { pageId }));
      toastWorkflow('manual', 'wrong too', trigger('manual'));

      runner.submitForm(pageId);

      expect(titles()).toEqual([]);
    });

    it('should return false for a page that does not exist', () => {
      expect(runner.submitForm('gone')).toBe(false);
    });
  });

  describe('cancelling a run', () => {
    const slowWorkflow = () => {
      const toastId = notifications.addNotification({
        name: 'N',
        title: 'after',
      });
      const id = workflows.addWorkflow({ name: 'Slow' });
      workflows.updateStepById(id, workflows.addStep(id, 'delay'), {
        delayMs: 20_000,
      });
      workflows.updateStepById(id, workflows.addStep(id, 'show-toast'), {
        toastId,
      });
      return id;
    };

    beforeEach(() => {
      vi.useFakeTimers();
      TestBed.tick();
    });
    afterEach(() => vi.useRealTimers());

    it('should carry on when nothing changed', async () => {
      const result = runner.runById(slowWorkflow());

      await vi.advanceTimersByTimeAsync(20_000);
      await result;

      expect(titles()).toEqual(['after']);
    });

    it('should stop a waiting run when the user moves to another page', async () => {
      const first = pages.addPage({ name: 'A' });
      const second = pages.addPage({ name: 'B' });
      pages.selectPage(first);
      TestBed.tick();
      const result = runner.runById(slowWorkflow());

      pages.selectPage(second);
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(20_000);
      await result;

      expect(titles()).toEqual([]);
    });

    it('should stop a waiting run when another app is opened', async () => {
      const result = runner.runById(slowWorkflow());

      TestBed.inject(AppService).createApp('Other');
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(20_000);
      await result;

      expect(titles()).toEqual([]);
    });

    it('should not stop a run that moves to another page itself', async () => {
      const target = pages.addPage({ name: 'Target' });
      const toastId = notifications.addNotification({
        name: 'N',
        title: 'after',
      });
      const id = workflows.addWorkflow({ name: 'Go' });
      workflows.updateStepById(id, workflows.addStep(id, 'navigate'), {
        pageId: target,
      });
      workflows.updateStepById(id, workflows.addStep(id, 'delay'), {
        delayMs: 1000,
      });
      workflows.updateStepById(id, workflows.addStep(id, 'show-toast'), {
        toastId,
      });

      const result = runner.runById(id);
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(1000);
      await result;

      expect(titles()).toEqual(['after']);
    });

    it('should not stop a run started by entering the new page', async () => {
      const first = pages.addPage({ name: 'A' });
      const second = pages.addPage({ name: 'B' });
      pages.selectPage(first);
      TestBed.tick();
      const toastId = notifications.addNotification({
        name: 'N',
        title: 'entered',
      });
      const id = workflows.addWorkflow({
        name: 'Enter',
        trigger: trigger('page-enter', { pageId: second }),
      });
      workflows.updateStepById(id, workflows.addStep(id, 'delay'), {
        delayMs: 500,
      });
      workflows.updateStepById(id, workflows.addStep(id, 'show-toast'), {
        toastId,
      });

      pages.selectPage(second);
      runner.runPageEnter(second);
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(500);

      expect(titles()).toEqual(['entered']);
    });
  });

  describe('refresh-data', () => {
    it('should load the endpoint again into the data store', async () => {
      const endpoint = apis.addApi({
        name: 'List',
        url: 'https://x.test/list',
        useMock: false,
      });
      const data = TestBed.inject(ApiDataService);
      await data.load(endpoint);
      const id = workflows.addWorkflow({ name: 'W' });
      workflows.updateStepById(id, workflows.addStep(id, 'refresh-data'), {
        endpointId: endpoint,
      });

      await runner.runById(id);

      expect(fetchStub).toHaveBeenCalledTimes(2);
    });
  });

  describe('runForResult', () => {
    it('should say true when the workflow ran to the end', async () => {
      const id = toastWorkflow('W', 'done');

      expect(await runner.runForResult(id)).toBe(true);
      expect(titles()).toEqual(['done']);
    });

    it('should say false when a call failed and stopped the workflow', async () => {
      fetchStub.mockImplementation(
        async () => new Response('', { status: 500, statusText: 'Boom' }),
      );
      const endpoint = apis.addApi({
        name: 'Users',
        url: 'https://api.example.com/users',
        useMock: false,
      });
      const id = workflows.addWorkflow({ name: 'W' });
      addCallStep(id, endpoint);

      expect(await runner.runForResult(id)).toBe(false);
    });

    it('should say false for a workflow that does not exist', async () => {
      expect(await runner.runForResult('gone')).toBe(false);
    });

    it('should say false when the run is cancelled while waiting', async () => {
      vi.useFakeTimers();
      TestBed.tick();
      const id = workflows.addWorkflow({ name: 'Slow' });
      workflows.updateStepById(id, workflows.addStep(id, 'delay'), {
        delayMs: 20_000,
      });
      const result = runner.runForResult(id);

      TestBed.inject(AppService).createApp('Other');
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(20_000);

      expect(await result).toBe(false);
      vi.useRealTimers();
    });

    it('should hand the seed to the workflow', async () => {
      const id = toastWorkflow('W', 'hi ${row.name}');

      await runner.runForResult(id, { 'row.name': 'Ada' });

      expect(titles()).toEqual(['hi Ada']);
    });
  });

  describe('validateForm', () => {
    let pageId: string;
    beforeEach(() => {
      pageId = pages.addPage({
        name: 'F',
        rows: [
          {
            id: 'r',
            fields: [{ id: 'f', type: 'text', label: 'Name', required: true }],
          },
        ],
      });
    });

    it('should say false and show the problems when a required field is empty', () => {
      expect(runner.validateForm(pageId)).toBe(false);
      expect(TestBed.inject(FormStateService).errors()).toEqual({
        name: 'Name is required.',
      });
    });

    it('should say true, and clear old problems, once it is filled in', () => {
      runner.validateForm(pageId);
      TestBed.inject(FormStateService).set('name', 'Ada');

      expect(runner.validateForm(pageId)).toBe(true);
      expect(TestBed.inject(FormStateService).errors()).toEqual({});
    });

    it('should not start any workflow', () => {
      toastWorkflow('on submit', 'wrong', trigger('form-submit', { pageId }));
      TestBed.inject(FormStateService).set('name', 'Ada');

      runner.validateForm(pageId);

      expect(titles()).toEqual([]);
    });

    it('should say false for a page that does not exist', () => {
      expect(runner.validateForm('gone')).toBe(false);
    });
  });

  describe('server messages', () => {
    it('should give an api-error workflow the server’s message', async () => {
      fetchStub.mockImplementation(
        async () =>
          new Response('{"message":"Insufficient funds"}', {
            status: 400,
            statusText: 'Bad Request',
          }),
      );
      const endpoint = apis.addApi({
        name: 'Pay',
        url: 'https://api.example.com/pay',
        useMock: false,
      });
      const caller = workflows.addWorkflow({ name: 'Caller' });
      addCallStep(caller, endpoint);
      toastWorkflow(
        'on fail',
        'Failed: ${apiMessage}',
        trigger('api-error', { endpointId: endpoint }),
      );

      await runner.runById(caller);

      expect(titles()).toContain('Failed: Insufficient funds');
    });
  });

  describe('reset-form step', () => {
    it('should clear what was typed', async () => {
      const forms = TestBed.inject(FormStateService);
      forms.set('a', '1');
      forms.setErrors({ a: 'x' });
      const id = workflows.addWorkflow({ name: 'W' });
      workflows.addStep(id, 'reset-form');

      await runner.runById(id);

      expect(forms.values()).toEqual({});
      expect(forms.errors()).toEqual({});
    });
  });

  describe('set-field step', () => {
    it('should fill the field in the app’s forms', async () => {
      const id = workflows.addWorkflow({ name: 'W' });
      workflows.updateStepById(id, workflows.addStep(id, 'set-field'), {
        variableName: 'ownerName',
        variableValue: '${row.name}',
      });

      await runner.runById(id, { 'row.name': 'Ada' });

      expect(TestBed.inject(FormStateService).values()['ownerName']).toBe(
        'Ada',
      );
    });
  });

  describe('navigating with the clicked row', () => {
    let target: string;
    let go: string;

    beforeEach(() => {
      target = pages.addPage({ name: 'Detail' });
      go = workflows.addWorkflow({ name: 'Go' });
    });

    const addNavigate = (passContext: boolean) =>
      workflows.updateStepById(go, workflows.addStep(go, 'navigate'), {
        pageId: target,
        passContext,
      });

    it('should leave the row for the page it opens', async () => {
      addNavigate(true);

      await runner.runById(go, { 'row.accountId': 'a1' });

      expect(TestBed.inject(PageArgsService).variablesFor(target)).toEqual({
        'row.accountId': 'a1',
      });
    });

    it('should clear what the page was opened with when it is opened plainly', async () => {
      TestBed.inject(PageArgsService).set(target, { 'row.accountId': 'old' });
      addNavigate(false);

      await runner.runById(go, { 'row.accountId': 'a1' });

      expect(TestBed.inject(PageArgsService).variablesFor(target)).toEqual({});
    });

    it('should give the page’s enter workflows what it was opened with', async () => {
      addNavigate(true);
      toastWorkflow(
        'on enter',
        'Opened for ${row.accountId}',
        trigger('page-enter', { pageId: target }),
      );

      await runner.runById(go, { 'row.accountId': 'a1' });
      runner.runPageEnter(target);

      expect(titles()).toContain('Opened for a1');
    });
  });
});
