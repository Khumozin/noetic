import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { AngularApp } from '../shared/models/app.schema';
import { WorkflowStep } from '../shared/models/workflow.schema';
import { AppService } from '../shared/services/app-service';
import { PageArgsService } from '../shared/services/page-args-service';
import { PagesService } from '../shared/services/pages-service';
import { makeApp, page } from './make-test-app';
import { RunPage } from './run-page';
import { EMPTY_RUNTIME_CONFIG } from './runtime-config';
import { RuntimeService } from './runtime-service';

const step = (over: Partial<WorkflowStep>): WorkflowStep => ({
  id: 's',
  type: 'show-toast',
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
  ...over,
});

describe('RunPage', () => {
  let fixture: ComponentFixture<RunPage>;
  let el: HTMLElement;

  const app = (): AngularApp =>
    makeApp({
      pages: [
        page({
          id: 'form',
          rows: [
            {
              id: 'r',
              fields: [
                {
                  id: 'h',
                  type: 'heading',
                  label: 'H',
                  content: 'The form page',
                  required: false,
                },
                { id: 't', type: 'text', label: 'Name', required: false },
              ],
            },
          ],
        }),
        page({ id: 'table', type: 'table', tableConfigId: 't1' }),
        page({ id: 'notable', type: 'table', tableConfigId: null }),
      ],
      tables: [
        {
          id: 't1',
          name: 'T',
          dataSourceType: 'static',
          staticData: [{ a: 'cell value' }],
          endpointId: null,
          rowsPath: '',
          columns: [
            {
              id: 'c',
              key: 'a',
              header: 'A',
              type: 'text',
              sortable: false,
              filterable: false,
              hidden: false,
              width: '',
              linkTemplate: '',
            },
          ],
          rowActions: [],
          paginated: false,
          pageSize: 10,
          searchable: false,
        },
      ],
      notifications: [
        {
          id: 'n',
          name: 'N',
          title: 'Hello',
          description: '',
          variant: 'info',
          duration: 4000,
          closeButton: false,
          dismissible: true,
          invert: false,
          important: false,
          position: 'default',
        },
      ],
      workflows: [
        {
          id: 'w',
          name: 'W',
          variables: {},
          trigger: { type: 'page-enter', pageId: 'form', endpointId: null },
          steps: [step({ toastId: 'n' })],
        },
      ],
    });

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    TestBed.configureTestingModule({ imports: [RunPage] });
    TestBed.inject(RuntimeService).start(app(), EMPTY_RUNTIME_CONFIG, '');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function show(pageId: string) {
    fixture = TestBed.createComponent(RunPage);
    fixture.componentRef.setInput('pageId', pageId);
    el = fixture.nativeElement;
    await fixture.whenStable();
  }

  it('should render a form page’s fields', async () => {
    await show('form');

    expect(el.textContent).toContain('The form page');
    expect(el.querySelector('app-text-field')).not.toBeNull();
  });

  it('should render a table page as a table', async () => {
    await show('table');

    expect(el.querySelector('app-table-preview')).not.toBeNull();
    expect(el.textContent).toContain('cell value');
  });

  it('should say when a table page has no table', async () => {
    await show('notable');

    expect(el.textContent).toContain('This page has no table.');
  });

  it('should render nothing for a page that does not exist', async () => {
    await show('gone');

    expect(el.querySelector('[data-cy=run-page]')).toBeNull();
  });

  it('should make the page the active one', async () => {
    await show('table');

    expect(TestBed.inject(PagesService).activePage()?.id).toBe('table');
  });

  it('should run the page’s enter workflows once', async () => {
    const info = vi.spyOn(toast, 'info');

    await show('form');

    expect(info).toHaveBeenCalledTimes(1);
    expect(info).toHaveBeenCalledWith('Hello', expect.anything());
  });

  it('should not run the enter workflows of other pages', async () => {
    const info = vi.spyOn(toast, 'info');

    await show('table');

    expect(info).not.toHaveBeenCalled();
  });

  it('should run the enter workflows of the new page when the page changes', async () => {
    const info = vi.spyOn(toast, 'info');
    await show('table');

    fixture.componentRef.setInput('pageId', 'form');
    await fixture.whenStable();

    expect(info).toHaveBeenCalledTimes(1);
  });

  it('should not change the app', async () => {
    const before = JSON.stringify(TestBed.inject(AppService).activeApp());

    await show('form');

    expect(JSON.stringify(TestBed.inject(AppService).activeApp())).toBe(before);
  });

  describe('a page opened with the clicked row', () => {
    it('should let its text read what it was opened with', async () => {
      const page = TestBed.inject(PagesService);
      const apps = TestBed.inject(AppService);
      void page;
      apps.runWith({
        ...apps.activeApp(),
        pages: [
          ...apps.activeApp().pages,
          {
            id: 'detail',
            name: 'Detail',
            slug: 'detail',
            type: 'form',
            title: '',
            rows: [
              {
                id: 'r',
                fields: [
                  {
                    id: 'h',
                    type: 'heading',
                    label: 'H',
                    content: 'Account ${row.accountId}',
                    required: false,
                  },
                ],
              },
            ],
            tableConfigId: null,
            dataSources: [],
          },
        ],
      });
      TestBed.inject(PageArgsService).set('detail', { 'row.accountId': 'a1' });

      await show('detail');

      expect(el.textContent).toContain('Account a1');
    });

    it('should show the text as the page without it reads when opened plainly', async () => {
      const apps = TestBed.inject(AppService);
      apps.runWith({
        ...apps.activeApp(),
        pages: [
          ...apps.activeApp().pages,
          {
            id: 'detail',
            name: 'Detail',
            slug: 'detail',
            type: 'form',
            title: '',
            rows: [
              {
                id: 'r',
                fields: [
                  {
                    id: 'h',
                    type: 'heading',
                    label: 'H',
                    content: 'Account [${row.accountId}]',
                    required: false,
                  },
                ],
              },
            ],
            tableConfigId: null,
            dataSources: [],
          },
        ],
      });

      await show('detail');

      expect(el.textContent).toContain('Account []');
    });

    it('should follow a change of what it was opened with', async () => {
      const apps = TestBed.inject(AppService);
      apps.runWith({
        ...apps.activeApp(),
        pages: [
          ...apps.activeApp().pages,
          {
            id: 'detail',
            name: 'Detail',
            slug: 'detail',
            type: 'form',
            title: '',
            rows: [
              {
                id: 'r',
                fields: [
                  {
                    id: 'h',
                    type: 'heading',
                    label: 'H',
                    content: '${row.accountId}',
                    required: false,
                  },
                ],
              },
            ],
            tableConfigId: null,
            dataSources: [],
          },
        ],
      });
      TestBed.inject(PageArgsService).set('detail', { 'row.accountId': 'a1' });
      await show('detail');

      TestBed.inject(PageArgsService).set('detail', { 'row.accountId': 'a2' });
      await fixture.whenStable();

      expect(el.textContent).toContain('a2');
    });
  });
});
