import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ApisService } from '../services/apis-service';
import { AppService } from '../services/app-service';
import { DialogsService } from '../services/dialogs-service';
import { NotificationsService } from '../services/notifications-service';
import { PagesService } from '../services/pages-service';
import { RoutesService } from '../services/routes-service';
import { TablesService } from '../services/tables-service';
import { WorkflowsService } from '../services/workflows-service';
import { validateApp } from './validate-app';

describe('validateApp', () => {
  let apps: AppService;
  let pages: PagesService;
  let notifications: NotificationsService;
  let dialogs: DialogsService;
  let apis: ApisService;
  let tables: TablesService;
  let workflows: WorkflowsService;
  let routes: RoutesService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    apps = TestBed.inject(AppService);
    pages = TestBed.inject(PagesService);
    notifications = TestBed.inject(NotificationsService);
    dialogs = TestBed.inject(DialogsService);
    apis = TestBed.inject(ApisService);
    tables = TestBed.inject(TablesService);
    workflows = TestBed.inject(WorkflowsService);
    routes = TestBed.inject(RoutesService);
  });

  afterEach(() => vi.unstubAllGlobals());

  const issues = () => validateApp(apps.activeApp());
  const messages = () => issues().map(i => i.message);

  it('should report nothing for the default app', () => {
    expect(issues()).toEqual([]);
  });

  it('should report nothing when every reference resolves', () => {
    const toastId = notifications.addNotification({ name: 'Saved' });
    const dialogId = dialogs.addDialog({ name: 'Confirm' });
    const apiId = apis.addApi({ name: 'List' });
    const pageId = pages.addPage({ name: 'Other' });
    const wf = workflows.addWorkflow({ name: 'Flow' });
    const toastStep = workflows.addStep(wf, 'show-toast');
    workflows.updateStepById(wf, toastStep, { toastId });
    workflows.updateStepById(wf, workflows.addStep(wf, 'show-dialog'), {
      dialogId,
    });
    workflows.updateStepById(wf, workflows.addStep(wf, 'call-api'), {
      endpointId: apiId,
    });
    workflows.updateStepById(wf, workflows.addStep(wf, 'navigate'), {
      pageId,
    });
    routes.addRoute(null, { name: 'Other', pageId });

    expect(issues()).toEqual([]);
  });

  it('should not treat an unset reference as dangling', () => {
    const wf = workflows.addWorkflow({ name: 'Flow' });
    workflows.addStep(wf, 'show-toast'); // toastId null: just not configured
    dialogs.addDialog({ name: 'No page yet' }); // contentPageId null

    expect(issues()).toEqual([]);
  });

  it('should report a missing home page', () => {
    apps.updateActiveApp(app => ({ ...app, homePageId: 'gone' }));

    expect(messages()).toEqual([
      'The home page points to a page that no longer exists.',
    ]);
  });

  it('should report a table page whose table was deleted', () => {
    const tableId = tables.addTable({ name: 'Users' });
    const pageId = pages.addPage({ name: 'Users page', type: 'table' });
    pages.updatePage(pageId, { tableConfigId: tableId });
    tables.deleteTable(tableId);

    expect(issues()).toEqual([
      {
        kind: 'table',
        message: 'Page "Users page" points to a table that no longer exists.',
      },
    ]);
  });

  it('should report a dialog whose content page was deleted', () => {
    const pageId = pages.addPage({ name: 'Body' });
    dialogs.addDialog({ name: 'Confirm', contentPageId: pageId });
    pages.deletePage(pageId);

    expect(messages()).toEqual([
      'Dialog "Confirm" points to a page that no longer exists.',
    ]);
  });

  describe('dialog actions', () => {
    it('should accept the built-in close and submit actions', () => {
      const id = dialogs.addDialog({ name: 'D' });
      dialogs.addAction(id);
      dialogs.updateAction(id, apps.activeApp().dialogs[0].actions[0].id, {
        action: 'submit',
      });

      expect(issues()).toEqual([]);
    });

    it('should report an action pointing at a deleted workflow', () => {
      const wf = workflows.addWorkflow({ name: 'Flow' });
      const id = dialogs.addDialog({ name: 'D' });
      dialogs.addAction(id);
      const actionId = apps.activeApp().dialogs[0].actions[0].id;
      dialogs.updateAction(id, actionId, { action: wf, label: 'Go' });
      workflows.deleteWorkflow(wf);

      expect(messages()).toEqual([
        'Action "Go" of dialog "D" points to a workflow that no longer exists.',
      ]);
    });
  });

  it('should report a table row action pointing at a deleted workflow', () => {
    const wf = workflows.addWorkflow({ name: 'Flow' });
    const tableId = tables.addTable({ name: 'T' });
    tables.addRowAction(tableId);
    const actionId = apps.activeApp().tables[0].rowActions[0].id;
    tables.updateRowAction(tableId, actionId, { workflowId: wf });
    workflows.deleteWorkflow(wf);

    expect(messages()).toEqual([
      'Row action "Action" of table "T" points to a workflow that no longer exists.',
    ]);
  });

  describe('workflows', () => {
    let wf: string;

    beforeEach(() => {
      wf = workflows.addWorkflow({ name: 'Flow' });
    });

    it('should report a page-enter trigger on a deleted page', () => {
      const pageId = pages.addPage({ name: 'P' });
      workflows.updateWorkflow(wf, {
        trigger: { type: 'page-enter', pageId, endpointId: null },
      });
      pages.deletePage(pageId);

      expect(messages()).toEqual([
        'The trigger of workflow "Flow" points to a page that no longer exists.',
      ]);
    });

    it('should report an api trigger on a deleted endpoint', () => {
      for (const type of ['api-success', 'api-error'] as const) {
        const endpointId = apis.addApi({ name: 'Users' });
        workflows.updateWorkflow(wf, {
          trigger: { type, pageId: null, endpointId },
        });
        apis.deleteApi(endpointId);

        expect(messages()).toEqual([
          'The trigger of workflow "Flow" points to an API endpoint that no longer exists.',
        ]);
      }
    });

    it('should accept an api trigger on an existing endpoint', () => {
      const endpointId = apis.addApi({ name: 'Users' });
      workflows.updateWorkflow(wf, {
        trigger: { type: 'api-success', pageId: null, endpointId },
      });

      expect(issues()).toEqual([]);
    });

    it('should not treat an api trigger with no endpoint as dangling', () => {
      workflows.updateWorkflow(wf, {
        trigger: { type: 'api-error', pageId: null, endpointId: null },
      });

      expect(issues()).toEqual([]);
    });

    it('should ignore a stale trigger endpoint when the trigger is not an api one', () => {
      workflows.updateWorkflow(wf, {
        trigger: { type: 'manual', pageId: null, endpointId: 'stale' },
      });

      expect(issues()).toEqual([]);
    });

    it('should ignore a stale trigger page when the trigger is not page-enter', () => {
      workflows.updateWorkflow(wf, {
        trigger: { type: 'manual', pageId: 'stale', endpointId: null },
      });

      expect(issues()).toEqual([]);
    });

    it('should report each kind of missing step target, numbering the steps', () => {
      const steps = [
        ['show-toast', { toastId: 'x' }, 'a notification'],
        ['show-dialog', { dialogId: 'x' }, 'a dialog'],
        ['call-api', { endpointId: 'x' }, 'an API endpoint'],
        ['navigate', { pageId: 'x' }, 'a page'],
      ] as const;
      for (const [type, patch] of steps) {
        workflows.updateStepById(wf, workflows.addStep(wf, type), patch);
      }

      expect(messages()).toEqual(
        steps.map(
          ([, , label], i) =>
            `Workflow "Flow", step ${i + 1} points to ${label} that no longer exists.`,
        ),
      );
    });

    it('should ignore stale ids on fields the step type does not use', () => {
      const step = workflows.addStep(wf, 'set-variable');
      workflows.updateStepById(wf, step, { toastId: 'stale', pageId: 'stale' });

      expect(issues()).toEqual([]);
    });

    it('should report missing targets inside conditional branches', () => {
      const cond = workflows.addStep(wf, 'conditional');
      const thenId = workflows.addBranchStep(
        wf,
        cond,
        'thenSteps',
        'show-toast',
      );
      const elseId = workflows.addBranchStep(wf, cond, 'elseSteps', 'navigate');
      workflows.updateStepById(wf, thenId, { toastId: 'x' });
      workflows.updateStepById(wf, elseId, { pageId: 'x' });

      expect(messages()).toEqual([
        'Workflow "Flow", step 1 (then), step 1 points to a notification that no longer exists.',
        'Workflow "Flow", step 1 (else), step 1 points to a page that no longer exists.',
      ]);
    });
  });

  it('should report a button whose workflow was deleted', () => {
    const wf = workflows.addWorkflow({ name: 'Flow' });
    apps.updateActiveApp(app => ({
      ...app,
      pages: app.pages.map((p, i) =>
        i === 0
          ? {
              ...p,
              rows: [
                {
                  id: 'r1',
                  fields: [
                    {
                      id: 'f1',
                      type: 'button',
                      label: 'Submit',
                      onClickWorkflowId: wf,
                    } as never,
                  ],
                },
              ],
            }
          : p,
      ),
    }));
    workflows.deleteWorkflow(wf);

    expect(messages()).toEqual([
      'Button "Submit" on page "Home" points to a workflow that no longer exists.',
    ]);
  });

  it('should report missing pages anywhere in the route tree', () => {
    const parent = routes.addRoute(null, { name: 'Parent', pageId: 'x' });
    routes.addRoute(parent, { name: 'Child', pageId: 'y' });

    expect(messages()).toEqual([
      'Route "Parent" points to a page that no longer exists.',
      'Route "Child" points to a page that no longer exists.',
    ]);
  });

  it('should not modify the app it checks', () => {
    apps.updateActiveApp(app => ({ ...app, homePageId: 'gone' }));
    const before = JSON.stringify(apps.activeApp());

    validateApp(apps.activeApp());

    expect(JSON.stringify(apps.activeApp())).toBe(before);
  });

  describe('data-driven references', () => {
    it('should report an api table whose endpoint was deleted', () => {
      const endpoint = apis.addApi({ name: 'List' });
      tables.addTable({
        name: 'Accounts',
        dataSourceType: 'api',
        endpointId: endpoint,
      });
      apis.deleteApi(endpoint);

      expect(messages()).toEqual([
        'Table "Accounts" points to an API endpoint that no longer exists.',
      ]);
    });

    it('should accept an api table on an existing endpoint', () => {
      const endpoint = apis.addApi({ name: 'List' });
      tables.addTable({
        name: 'Accounts',
        dataSourceType: 'api',
        endpointId: endpoint,
      });

      expect(issues()).toEqual([]);
    });

    it('should not treat an api table with no endpoint as dangling', () => {
      tables.addTable({ name: 'Accounts', dataSourceType: 'api' });

      expect(issues()).toEqual([]);
    });

    it('should ignore a stale endpoint on a table that is not api-backed', () => {
      tables.addTable({
        name: 'T',
        dataSourceType: 'static',
        endpointId: 'stale',
      });

      expect(issues()).toEqual([]);
    });

    it('should report a page data source whose endpoint was deleted', () => {
      const page = pages.addPage({ name: 'Account' });
      const endpoint = apis.addApi({ name: 'Get' });
      const source = pages.addDataSource(page);
      pages.updateDataSource(page, source, {
        name: 'acct',
        endpointId: endpoint,
      });
      apis.deleteApi(endpoint);

      expect(messages()).toEqual([
        'Data "acct" of page "Account" points to an API endpoint that no longer exists.',
      ]);
    });

    it('should report a form-submit trigger on a deleted page', () => {
      const wf = workflows.addWorkflow({ name: 'Flow' });
      const page = pages.addPage({ name: 'P' });
      workflows.updateWorkflow(wf, {
        trigger: { type: 'form-submit', pageId: page, endpointId: null },
      });
      pages.deletePage(page);

      expect(messages()).toEqual([
        'The trigger of workflow "Flow" points to a page that no longer exists.',
      ]);
    });

    it('should report a refresh-data step on a deleted endpoint', () => {
      const wf = workflows.addWorkflow({ name: 'Flow' });
      workflows.updateStepById(wf, workflows.addStep(wf, 'refresh-data'), {
        endpointId: 'gone',
      });

      expect(messages()).toEqual([
        'Workflow "Flow", step 1 points to an API endpoint that no longer exists.',
      ]);
    });

    it('should report a missing target inside a repeat-until', () => {
      const wf = workflows.addWorkflow({ name: 'Flow' });
      const repeat = workflows.addStep(wf, 'repeat-until');
      const inner = workflows.addBranchStep(
        wf,
        repeat,
        'thenSteps',
        'call-api',
      );
      workflows.updateStepById(wf, inner, { endpointId: 'gone' });

      expect(messages()).toEqual([
        'Workflow "Flow", step 1 (repeat), step 1 points to an API endpoint that no longer exists.',
      ]);
    });

    it('should not treat unset refresh-data or delay steps as dangling', () => {
      const wf = workflows.addWorkflow({ name: 'Flow' });
      workflows.addStep(wf, 'refresh-data');
      workflows.addStep(wf, 'delay');

      expect(issues()).toEqual([]);
    });
  });

  describe('blocks and buttons added for apps that run on their own', () => {
    const putField = (field: Record<string, unknown>) => {
      const page = pages.addPage({
        name: 'P',
        rows: [
          {
            id: 'r',
            fields: [
              { id: 'f', type: 'text', label: 'L', required: false, ...field },
            ],
          },
        ],
      });
      return page;
    };

    it('should report a table block whose table was deleted', () => {
      const table = tables.addTable({ name: 'T' });
      putField({ type: 'table', tableConfigId: table });
      tables.deleteTable(table);

      expect(messages()).toEqual([
        'Table block on page "P" points to a table that no longer exists.',
      ]);
    });

    it('should accept a table block on an existing table', () => {
      putField({
        type: 'table',
        tableConfigId: tables.addTable({ name: 'T' }),
      });

      expect(issues()).toEqual([]);
    });

    it('should report select options from an endpoint that was deleted', () => {
      const endpoint = apis.addApi({ name: 'A' });
      putField({ type: 'select', optionsEndpointId: endpoint });
      apis.deleteApi(endpoint);

      expect(messages()).toEqual([
        'Options of "L" on page "P" points to an API endpoint that no longer exists.',
      ]);
    });

    it('should report an empty state whose workflow was deleted', () => {
      const wf = workflows.addWorkflow({ name: 'W' });
      putField({ type: 'empty-state', onClickWorkflowId: wf });
      workflows.deleteWorkflow(wf);

      expect(messages()).toEqual([
        'Empty state "L" on page "P" points to a workflow that no longer exists.',
      ]);
    });

    it('should report a toolbar button whose workflow was deleted', () => {
      const wf = workflows.addWorkflow({ name: 'W' });
      const table = tables.addTable({ name: 'T' });
      tables.addToolbarAction(table);
      tables.updateToolbarAction(
        table,
        tables.tables()[0].toolbarActions![0].id,
        { label: 'Add', workflowId: wf },
      );
      workflows.deleteWorkflow(wf);

      expect(messages()).toEqual([
        'Button "Add" above table "T" points to a workflow that no longer exists.',
      ]);
    });

    it('should not treat unset references as dangling', () => {
      putField({ type: 'table' });
      putField({ type: 'select' });
      tables.addToolbarAction(tables.addTable({ name: 'T' }));

      expect(issues()).toEqual([]);
    });
  });
});
