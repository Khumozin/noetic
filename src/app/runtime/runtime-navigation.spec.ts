import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { PagesService } from '../shared/services/pages-service';
import { WorkflowRunner } from '../shared/services/workflow-runner-service';
import { WorkflowsService } from '../shared/services/workflows-service';
import { makeApp, page, route } from './make-test-app';
import { RunStub } from './run-stub';
import { EMPTY_RUNTIME_CONFIG } from './runtime-config';
import { RuntimeService } from './runtime-service';

const navigateStep = (pageId: string) => ({
  id: 's',
  type: 'navigate' as const,
  toastId: null,
  dialogId: null,
  endpointId: null,
  pageId,
  condition: null,
  thenSteps: [],
  elseSteps: [],
  variableName: null,
  variableValue: null,
  responseMapping: [],
  delayMs: null,
  maxAttempts: null,
});

describe('a navigate step', () => {
  let runner: WorkflowRunner;
  let router: Router;

  const app = () =>
    makeApp({
      pages: [page({ id: 'home' }), page({ id: 'acc', slug: 'accounts' })],
      routes: [route({ path: 'accounts', pageId: 'acc' })],
      workflows: [
        {
          id: 'go',
          name: 'Go',
          variables: {},
          trigger: { type: 'manual', pageId: null, endpointId: null },
          steps: [navigateStep('acc')],
        },
      ],
    });

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: RunStub }])],
    });
    runner = TestBed.inject(WorkflowRunner);
    router = TestBed.inject(Router);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('should change the address in a running app', async () => {
    TestBed.inject(RuntimeService).start(
      app(),
      EMPTY_RUNTIME_CONFIG,
      '/run/bank',
    );

    runner.runById('go');

    await vi.waitFor(() => expect(router.url).toBe('/run/bank/accounts'));
  });

  it('should not move the builder’s selected page in a running app', async () => {
    TestBed.inject(RuntimeService).start(app(), EMPTY_RUNTIME_CONFIG, '');
    const pages = TestBed.inject(PagesService);
    pages.selectPage('home');

    runner.runById('go');
    await vi.waitFor(() => expect(router.url).toBe('/accounts'));

    expect(pages.activePage()?.id).toBe('home');
  });

  it('should still select the page in the builder (no runtime)', () => {
    const pages = TestBed.inject(PagesService);
    const workflows = TestBed.inject(WorkflowsService);
    const target = pages.addPage({ name: 'Target' });
    const id = workflows.addWorkflow({ name: 'Go' });
    workflows.updateStepById(id, workflows.addStep(id, 'navigate'), {
      pageId: target,
    });

    runner.runById(id);

    expect(pages.activePage()?.id).toBe(target);
  });
});
