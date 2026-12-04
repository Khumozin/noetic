import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { TableColumn, TableConfig } from '../../models/table.schema';
import { API_FETCH } from '../../services/api-runtime-service';
import { ApisService } from '../../services/apis-service';
import { FormStateService } from '../../services/form-state-service';
import { NotificationsService } from '../../services/notifications-service';
import { WorkflowsService } from '../../services/workflows-service';
import { TablePreview } from './table-preview';

const column = (key: string, over: Partial<TableColumn> = {}): TableColumn => ({
  id: key,
  key,
  header: key.toUpperCase(),
  type: 'text',
  sortable: false,
  filterable: false,
  hidden: false,
  width: '',
  linkTemplate: '',
  ...over,
});

const ROWS = Array.from({ length: 25 }, (_, i) => ({
  id: `id-${i + 1}`,
  status: ['PENDING', 'COMPLETED', 'FAILED'][i % 3],
  type: i % 2 === 0 ? 'DEPOSIT' : 'TRANSFER',
  amount: (i + 1) * 100,
  created: '2026-01-05T10:00:00Z',
}));

const table = (over: Partial<TableConfig> = {}): TableConfig => ({
  id: 't',
  name: 'T',
  dataSourceType: 'static',
  staticData: ROWS,
  endpointId: null,
  rowsPath: '',
  columns: [
    column('id'),
    column('status', {
      type: 'badge',
      badgeMap: { COMPLETED: 'success', FAILED: 'destructive' },
      badgeIcons: { COMPLETED: 'lucideCircleCheck' },
    }),
    column('type'),
    column('amount', {
      type: 'number',
      format: 'currency',
      currency: 'ZAR',
      locale: 'en-ZA',
    }),
  ],
  rowActions: [],
  paginated: true,
  pageSize: 10,
  searchable: false,
  ...over,
});

describe('TablePreview features', () => {
  let fixture: ComponentFixture<TablePreview>;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
    await TestBed.configureTestingModule({
      imports: [TablePreview],
    }).compileComponents();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  async function render(config: TableConfig) {
    fixture = TestBed.createComponent(TablePreview);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('table', config);
    await fixture.whenStable();
  }
  async function set(config: TableConfig) {
    fixture.componentRef.setInput('table', config);
    await fixture.whenStable();
  }
  async function click(target: HTMLElement | null) {
    target!.click();
    await fixture.whenStable();
  }

  const cy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy="${name}"]`);
  const all = (selector: string) =>
    Array.from(el.querySelectorAll<HTMLElement>(selector));
  const rows = () => el.querySelectorAll('tbody tr').length;
  const headers = () => all('thead th').map(th => th.textContent?.trim());
  /** Items of an open dropdown menu (they render in an overlay). */
  const menuItem = (cyName: string) =>
    document.querySelector<HTMLElement>(`[data-cy="${cyName}"]`);

  describe('toolbar', () => {
    it('should show nothing above a plain table', async () => {
      await render(table());

      expect(cy('table-toolbar')).toBeNull();
    });

    it('should show the toolbar for search, a column menu, buttons or filters', async () => {
      for (const over of [
        { searchable: true },
        { columnMenu: true },
        { toolbarActions: [{ id: 'a', label: 'Add', workflowId: null }] },
        {
          filters: [
            {
              id: 'f',
              columnKey: 'status',
              label: 'Status',
              mode: 'client' as const,
              param: '',
            },
          ],
        },
      ]) {
        await render(table(over));
        expect(cy('table-toolbar')).not.toBeNull();
      }
    });
  });

  describe('columns menu', () => {
    beforeEach(() => render(table({ columnMenu: true })));

    it('should list the columns with their visibility', async () => {
      await click(cy('table-columns'));

      expect(menuItem('table-column-toggle-id')).not.toBeNull();
      expect(
        menuItem('table-column-toggle-status')!.getAttribute('aria-checked'),
      ).toBe('true');
    });

    it('should hide and show a column', async () => {
      await click(cy('table-columns'));

      await click(menuItem('table-column-toggle-type'));
      expect(headers()).not.toContain('TYPE');

      await click(menuItem('table-column-toggle-type'));
      expect(headers()).toContain('TYPE');
    });

    it('should not offer a column the app itself hides', async () => {
      await set(
        table({
          columnMenu: true,
          columns: [column('id'), column('secret', { hidden: true })],
        }),
      );
      await click(cy('table-columns'));

      expect(menuItem('table-column-toggle-secret')).toBeNull();
    });

    it('should keep the data of a hidden column (rows still count)', async () => {
      await click(cy('table-columns'));
      await click(menuItem('table-column-toggle-type'));

      expect(rows()).toBe(10);
    });

    it('should not show the menu unless the table asks for it', async () => {
      await render(table({ searchable: true }));

      expect(cy('table-columns')).toBeNull();
    });
  });

  describe('paging', () => {
    it('should show Page 1 of 3 with ten rows at a time', async () => {
      await render(table());

      expect(rows()).toBe(10);
      expect(el.textContent).toContain('Page 1 of 3');
    });

    it('should offer first and last page buttons when asked', async () => {
      await render(table({ edgePageButtons: true }));

      expect((cy('table-first-page') as HTMLButtonElement).disabled).toBe(true);
      await click(cy('table-last-page'));
      expect(el.textContent).toContain('Page 3 of 3');
      expect(rows()).toBe(5);
      expect((cy('table-last-page') as HTMLButtonElement).disabled).toBe(true);

      await click(cy('table-first-page'));
      expect(el.textContent).toContain('Page 1 of 3');
    });

    it('should not offer them by default', async () => {
      await render(table());

      expect(cy('table-first-page')).toBeNull();
      expect(cy('table-last-page')).toBeNull();
    });

    it('should label the paging buttons', async () => {
      await render(table({ edgePageButtons: true }));

      for (const label of [
        'First page',
        'Previous page',
        'Next page',
        'Last page',
      ]) {
        expect(el.querySelector(`[aria-label="${label}"]`)).not.toBeNull();
      }
    });

    describe('rows per page', () => {
      beforeEach(() => render(table({ pageSizeSelector: true })));

      it('should show the table’s own size first', () => {
        expect(cy('table-page-size')!.textContent).toContain('10');
      });

      it('should offer 10, 20, 50 and All', async () => {
        await click(
          cy('table-page-size')!.querySelector('button') ??
            cy('table-page-size'),
        );

        expect(
          Array.from(document.querySelectorAll('hlm-select-item')).map(i =>
            i.textContent?.trim(),
          ),
        ).toEqual(['10', '20', '50', 'All']);
      });

      async function pick(label: string) {
        await click(
          cy('table-page-size')!.querySelector('button') ??
            cy('table-page-size'),
        );
        await click(
          Array.from(
            document.querySelectorAll<HTMLElement>('hlm-select-item'),
          ).find(i => i.textContent?.trim() === label)!,
        );
      }

      it('should show more rows at a time', async () => {
        await pick('20');

        expect(rows()).toBe(20);
        expect(el.textContent).toContain('Page 1 of 2');
      });

      it('should show every row on All, with no paging', async () => {
        await pick('All');

        expect(rows()).toBe(25);
        expect(el.textContent).not.toContain('Page 1 of');
      });

      it('should go back to the first page', async () => {
        await click(cy('table-next-page'));
        await pick('20');

        expect(el.textContent).toContain('Page 1 of 2');
      });
    });

    it('should show the footer for a single page when it has something to offer', async () => {
      await render(
        table({ staticData: ROWS.slice(0, 3), pageSizeSelector: true }),
      );

      expect(cy('table-page-size')).not.toBeNull();
    });

    it('should show no footer for a single page by default', async () => {
      await render(table({ staticData: ROWS.slice(0, 3) }));

      expect(cy('table-row-count')).toBeNull();
      expect(el.textContent).not.toContain('Page 1');
    });
  });

  describe('row count', () => {
    it('should say how many rows there are', async () => {
      await render(table({ rowCount: true }));

      expect(cy('table-row-count')!.textContent).toContain('25 of 25 rows');
    });

    it('should count the rows left after searching', async () => {
      await render(table({ rowCount: true, searchable: true }));
      const search = cy('table-search') as HTMLInputElement;
      search.value = 'id-2';
      search.dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(cy('table-row-count')!.textContent).toMatch(/\b\d+ of 25 rows/);
      expect(cy('table-row-count')!.textContent).not.toContain('25 of 25');
    });

    it('should say “row” for one', async () => {
      await render(table({ rowCount: true, staticData: ROWS.slice(0, 1) }));

      expect(cy('table-row-count')!.textContent).toContain('1 of 1 row');
      expect(cy('table-row-count')!.textContent).not.toContain('rows');
    });

    it('should say nothing unless asked', async () => {
      await render(table());

      expect(cy('table-row-count')!.textContent?.trim()).toBe('');
    });
  });

  describe('cells', () => {
    it('should write money the way the column says', async () => {
      await render(table());

      expect(el.querySelector('tbody tr')!.textContent).toContain(
        new Intl.NumberFormat('en-ZA', {
          style: 'currency',
          currency: 'ZAR',
        }).format(100),
      );
    });

    it('should show a badge column as a coloured badge with its icon', async () => {
      await render(table({ staticData: [ROWS[1]] }));

      const badge = cy('table-badge')!;
      expect(badge.textContent).toContain('COMPLETED');
      expect(badge.className).toContain('text-success');
      expect(badge.querySelector('ng-icon')).not.toBeNull();
    });

    it('should draw a value with no entry in the badge map as a plain outline badge', async () => {
      await render(table({ staticData: [ROWS[0]] }));

      expect(cy('table-badge')!.textContent).toContain('PENDING');
      expect(cy('table-badge')!.className).toContain('border-border');
      expect(cy('table-badge')!.querySelector('ng-icon')).toBeNull();
    });

    describe('copy button', () => {
      const copyable = () =>
        table({
          staticData: [ROWS[0]],
          columns: [column('id', { copyable: true })],
        });

      it('should copy the value and confirm', async () => {
        const writeText = vi.fn(async () => undefined);
        vi.stubGlobal('navigator', { clipboard: { writeText } });
        const success = vi.spyOn(toast, 'success');
        await render(copyable());

        await click(cy('table-copy'));
        await new Promise(resolve => setTimeout(resolve));

        expect(writeText).toHaveBeenCalledWith('id-1');
        expect(success).toHaveBeenCalledWith('Copied to clipboard');
      });

      it('should copy the raw value, not the formatted one', async () => {
        const writeText = vi.fn(async () => undefined);
        vi.stubGlobal('navigator', { clipboard: { writeText } });
        await render(
          table({
            staticData: [ROWS[0]],
            columns: [
              column('amount', {
                format: 'currency',
                currency: 'ZAR',
                copyable: true,
              }),
            ],
          }),
        );

        await click(cy('table-copy'));

        expect(writeText).toHaveBeenCalledWith('100');
      });

      it('should say so when the browser refuses', async () => {
        vi.stubGlobal('navigator', {
          clipboard: {
            writeText: vi.fn(async () => Promise.reject(new Error('no'))),
          },
        });
        const error = vi.spyOn(toast, 'error');
        await render(copyable());

        await click(cy('table-copy'));
        await new Promise(resolve => setTimeout(resolve));

        expect(error).toHaveBeenCalledWith('Could not copy');
      });

      it('should name the button for assistive technology', async () => {
        await render(copyable());

        expect(cy('table-copy')!.getAttribute('aria-label')).toBe('Copy ID');
      });

      it('should show no button for an empty value', async () => {
        await render(
          table({
            staticData: [{ id: '' }],
            columns: [column('id', { copyable: true })],
          }),
        );

        expect(cy('table-copy')).toBeNull();
      });

      it('should show no button unless the column asks', async () => {
        await render(table());

        expect(cy('table-copy')).toBeNull();
      });
    });
  });

  describe('facet filters', () => {
    const filters = [
      {
        id: 'fs',
        columnKey: 'status',
        label: 'Status',
        mode: 'client' as const,
        param: '',
      },
      {
        id: 'ft',
        columnKey: 'type',
        label: 'Type',
        mode: 'client' as const,
        param: '',
      },
    ];
    beforeEach(() => render(table({ filters, paginated: false })));

    it('should show a button per filter', () => {
      expect(cy('table-facet-fs')!.textContent).toContain('Status');
      expect(cy('table-facet-ft')!.textContent).toContain('Type');
    });

    it('should offer the values in the data and in the badge map', async () => {
      await click(cy('table-facet-fs'));

      for (const value of ['PENDING', 'COMPLETED', 'FAILED']) {
        expect(menuItem(`table-facet-option-${value}`)).not.toBeNull();
      }
    });

    it('should keep only rows with a chosen value, and count the choice', async () => {
      await click(cy('table-facet-fs'));
      await click(menuItem('table-facet-option-COMPLETED'));

      expect(rows()).toBe(ROWS.filter(r => r.status === 'COMPLETED').length);
      expect(cy('table-facet-count-fs')!.textContent?.trim()).toBe('1');
    });

    it('should keep rows with any of several chosen values', async () => {
      await click(cy('table-facet-fs'));
      await click(menuItem('table-facet-option-COMPLETED'));
      await click(menuItem('table-facet-option-FAILED'));

      expect(rows()).toBe(ROWS.filter(r => r.status !== 'PENDING').length);
    });

    it('should combine two filters', async () => {
      await click(cy('table-facet-fs'));
      await click(menuItem('table-facet-option-COMPLETED'));
      document.body.click();
      await fixture.whenStable();
      await click(cy('table-facet-ft'));
      await click(menuItem('table-facet-option-DEPOSIT'));

      expect(rows()).toBe(
        ROWS.filter(r => r.status === 'COMPLETED' && r.type === 'DEPOSIT')
          .length,
      );
    });

    it('should untick a value', async () => {
      await click(cy('table-facet-fs'));
      await click(menuItem('table-facet-option-COMPLETED'));
      await click(menuItem('table-facet-option-COMPLETED'));

      expect(rows()).toBe(25);
      expect(cy('table-facet-count-fs')).toBeNull();
    });

    it('should offer Reset filters once something is chosen, and clear everything', async () => {
      expect(cy('table-reset-filters')).toBeNull();
      await click(cy('table-facet-fs'));
      await click(menuItem('table-facet-option-FAILED'));

      await click(cy('table-reset-filters'));

      expect(rows()).toBe(25);
      expect(cy('table-reset-filters')).toBeNull();
    });

    it('should go back to the first page when a choice is made', async () => {
      await set(table({ filters, paginated: true }));
      await click(cy('table-next-page'));

      await click(cy('table-facet-fs'));
      await click(menuItem('table-facet-option-FAILED'));

      expect(el.textContent).not.toContain('Page 2');
    });

    it('should ignore a filter whose column does not exist', async () => {
      await set(
        table({
          filters: [
            {
              id: 'x',
              columnKey: 'nope',
              label: 'Nope',
              mode: 'client',
              param: '',
            },
          ],
        }),
      );

      expect(cy('table-facet-x')).toBeNull();
    });
  });

  describe('server filters', () => {
    let fetchStub: ReturnType<typeof vi.fn>;
    let endpointId: string;

    beforeEach(async () => {
      fetchStub = vi.fn(
        async () =>
          new Response(JSON.stringify(ROWS), { status: 200, statusText: 'OK' }),
      );
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [TablePreview],
        providers: [{ provide: API_FETCH, useValue: fetchStub }],
      }).compileComponents();
      endpointId = TestBed.inject(ApisService).addApi({
        name: 'Tx',
        url: 'https://api.test/transactions',
        useMock: false,
        queryParams: [{ id: 'q', key: 'status', value: '${statusFilter}' }],
      });
      await render(
        table({
          dataSourceType: 'api',
          endpointId,
          staticData: [],
          filters: [
            {
              id: 'fs',
              columnKey: 'status',
              label: 'Status',
              mode: 'server',
              param: 'statusFilter',
            },
          ],
        }),
      );
      await new Promise(resolve => setTimeout(resolve));
      await fixture.whenStable();
    });

    it('should load without the parameter at first', () => {
      expect(fetchStub.mock.calls[0][0]).toBe('https://api.test/transactions');
    });

    it('should send the choice as the endpoint’s parameter and load again', async () => {
      await click(cy('table-facet-fs'));
      await click(menuItem('table-facet-option-COMPLETED'));
      await new Promise(resolve => setTimeout(resolve));

      expect(fetchStub.mock.calls.at(-1)![0]).toBe(
        'https://api.test/transactions?status=COMPLETED',
      );
      expect(TestBed.inject(FormStateService).values()['statusFilter']).toBe(
        'COMPLETED',
      );
    });

    it('should join several choices', async () => {
      await click(cy('table-facet-fs'));
      await click(menuItem('table-facet-option-COMPLETED'));
      await click(menuItem('table-facet-option-FAILED'));

      expect(TestBed.inject(FormStateService).values()['statusFilter']).toBe(
        'COMPLETED,FAILED',
      );
    });

    it('should not hide rows itself (the server does that)', async () => {
      await click(cy('table-facet-fs'));
      await click(menuItem('table-facet-option-COMPLETED'));
      await new Promise(resolve => setTimeout(resolve));

      expect(rows()).toBe(10);
    });

    it('should clear the parameter on Reset and load again', async () => {
      await click(cy('table-facet-fs'));
      await click(menuItem('table-facet-option-COMPLETED'));
      await new Promise(resolve => setTimeout(resolve));

      await click(cy('table-reset-filters'));
      await new Promise(resolve => setTimeout(resolve));

      expect(TestBed.inject(FormStateService).values()['statusFilter']).toBe(
        '',
      );
      expect(fetchStub.mock.calls.at(-1)![0]).toBe(
        'https://api.test/transactions',
      );
    });
  });

  describe('actions', () => {
    let workflows: WorkflowsService;
    let info: ReturnType<typeof vi.spyOn>;
    let workflowId: string;

    beforeEach(() => {
      workflows = TestBed.inject(WorkflowsService);
      info = vi.spyOn(toast, 'info');
      const toastId = TestBed.inject(NotificationsService).addNotification({
        name: 'N',
        title: 'Ran ${row.id}',
      });
      workflowId = workflows.addWorkflow({ name: 'W' });
      workflows.updateStepById(
        workflowId,
        workflows.addStep(workflowId, 'show-toast'),
        { toastId },
      );
    });

    it('should run a toolbar button’s workflow', async () => {
      await render(
        table({
          toolbarActions: [
            { id: 'a', label: 'Add New', workflowId, icon: 'lucidePlus' },
          ],
        }),
      );

      await click(cy('toolbar-action-a'));

      expect(cy('toolbar-action-a')!.textContent).toContain('Add New');
      expect(info).toHaveBeenCalledWith('Ran ', expect.anything());
    });

    it('should do nothing for a toolbar button with no workflow', async () => {
      await render(
        table({
          toolbarActions: [{ id: 'a', label: 'Add', workflowId: null }],
        }),
      );

      await click(cy('toolbar-action-a'));

      expect(info).not.toHaveBeenCalled();
    });

    it('should show row actions as buttons by default', async () => {
      await render(
        table({
          rowActions: [
            { id: 'v', label: 'View', workflowId, icon: 'lucideEye' },
          ],
        }),
      );

      expect(cy('row-actions-menu')).toBeNull();
      expect(all('[data-cy="row-action-v"]')).toHaveLength(10);
    });

    it('should tuck row actions into a menu when asked', async () => {
      await render(
        table({
          rowActionStyle: 'menu',
          rowActions: [
            { id: 'v', label: 'View', workflowId, icon: 'lucideEye' },
          ],
        }),
      );

      expect(all('[data-cy="row-actions-menu"]')).toHaveLength(10);
      expect(cy('row-action-v')).toBeNull();
    });

    it('should run the clicked row’s action from the menu with that row', async () => {
      await render(
        table({
          rowActionStyle: 'menu',
          rowActions: [
            { id: 'v', label: 'View', workflowId, icon: 'lucideEye' },
          ],
        }),
      );

      await click(all('[data-cy="row-actions-menu"]')[2]);
      expect(menuItem('row-action-v')!.querySelector('ng-icon')).not.toBeNull();
      await click(menuItem('row-action-v'));

      expect(info).toHaveBeenCalledWith('Ran id-3', expect.anything());
    });

    it('should name the menu button for assistive technology', async () => {
      await render(
        table({
          rowActionStyle: 'menu',
          rowActions: [{ id: 'v', label: 'View', workflowId }],
        }),
      );

      expect(cy('row-actions-menu')!.getAttribute('aria-label')).toBe(
        'Row actions',
      );
    });
  });

  describe('refreshing by itself', () => {
    let fetchStub: ReturnType<typeof vi.fn>;
    let endpointId: string;

    async function setup(over: Partial<TableConfig>) {
      fetchStub = vi.fn(
        async () =>
          new Response(JSON.stringify(ROWS), { status: 200, statusText: 'OK' }),
      );
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [TablePreview],
        providers: [{ provide: API_FETCH, useValue: fetchStub }],
      }).compileComponents();
      endpointId = TestBed.inject(ApisService).addApi({
        name: 'Tx',
        url: 'https://api.test/t',
        useMock: false,
      });
      await render(
        table({ dataSourceType: 'api', endpointId, staticData: [], ...over }),
      );
      await new Promise(resolve => setTimeout(resolve));
      fetchStub.mockClear();
    }

    it('should load again when the window is focused, if asked', async () => {
      await setup({ refreshOnFocus: true });

      window.dispatchEvent(new Event('focus'));
      await new Promise(resolve => setTimeout(resolve));

      expect(fetchStub).toHaveBeenCalledOnce();
    });

    it('should ignore focus unless asked', async () => {
      await setup({});

      window.dispatchEvent(new Event('focus'));
      await new Promise(resolve => setTimeout(resolve));

      expect(fetchStub).not.toHaveBeenCalled();
    });

    /** Starts the table under fake timers, loaded once and the request count reset. */
    async function runFake(over: Partial<TableConfig>) {
      await setup({});
      vi.useFakeTimers();
      fixture = TestBed.createComponent(TablePreview);
      fixture.componentRef.setInput(
        'table',
        table({ dataSourceType: 'api', endpointId, staticData: [], ...over }),
      );
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(0);
      fetchStub.mockClear();
    }

    it('should load again every N seconds', async () => {
      await runFake({ refreshSeconds: 10 });

      await vi.advanceTimersByTimeAsync(10_000);
      await vi.advanceTimersByTimeAsync(10_000);

      expect(fetchStub).toHaveBeenCalledTimes(2);
    });

    it('should never refresh faster than every five seconds', async () => {
      await runFake({ refreshSeconds: 1 });

      await vi.advanceTimersByTimeAsync(4_000);
      expect(fetchStub).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(1_000);
      expect(fetchStub).toHaveBeenCalledOnce();
    });

    it('should not refresh while the page is hidden', async () => {
      Object.defineProperty(document, 'hidden', {
        value: true,
        configurable: true,
      });
      await runFake({ refreshSeconds: 5 });

      await vi.advanceTimersByTimeAsync(20_000);

      expect(fetchStub).not.toHaveBeenCalled();
      Object.defineProperty(document, 'hidden', {
        value: false,
        configurable: true,
      });
    });

    it('should stop when the table goes away', async () => {
      await runFake({ refreshSeconds: 5 });

      fixture.destroy();
      await vi.advanceTimersByTimeAsync(20_000);

      expect(fetchStub).not.toHaveBeenCalled();
    });

    it('should not refresh for a table that is not api-backed', async () => {
      await runFake({
        dataSourceType: 'static',
        staticData: ROWS,
        refreshSeconds: 5,
      });

      await vi.advanceTimersByTimeAsync(20_000);

      expect(fetchStub).not.toHaveBeenCalled();
    });
  });

  describe('counts in the filter menus', () => {
    const filters = [
      {
        id: 'fs',
        columnKey: 'status',
        label: 'Status',
        mode: 'client' as const,
        param: '',
      },
    ];

    it('should show how many rows each value has', async () => {
      await render(table({ filters, facetCounts: true, paginated: false }));
      await click(cy('table-facet-fs'));

      const count = (value: string) =>
        Number(menuItem(`table-facet-option-count-${value}`)!.textContent);
      expect(count('PENDING')).toBe(
        ROWS.filter(r => r.status === 'PENDING').length,
      );
      expect(count('COMPLETED')).toBe(
        ROWS.filter(r => r.status === 'COMPLETED').length,
      );
      expect(count('FAILED')).toBe(
        ROWS.filter(r => r.status === 'FAILED').length,
      );
    });

    it('should keep counting all the rows once a value is chosen', async () => {
      await render(table({ filters, facetCounts: true, paginated: false }));
      await click(cy('table-facet-fs'));
      await click(menuItem('table-facet-option-COMPLETED'));

      expect(
        Number(menuItem('table-facet-option-count-PENDING')!.textContent),
      ).toBe(ROWS.filter(r => r.status === 'PENDING').length);
    });

    it('should show no counts unless asked', async () => {
      await render(table({ filters, paginated: false }));
      await click(cy('table-facet-fs'));

      expect(menuItem('table-facet-option-count-PENDING')).toBeNull();
    });

    it('should count a value from the badge map that no row has as 0', async () => {
      await render(
        table({
          filters,
          facetCounts: true,
          staticData: ROWS.filter(r => r.status === 'PENDING'),
        }),
      );
      await click(cy('table-facet-fs'));

      expect(
        menuItem('table-facet-option-count-FAILED')!.textContent?.trim(),
      ).toBe('0');
    });
  });

  describe('row selection', () => {
    const select = (over: Partial<TableConfig> = {}) =>
      render(table({ selectable: true, ...over }));
    const boxes = () => all('[data-cy="table-select-row"]');
    const box = (el: HTMLElement) =>
      (el.querySelector('input, button') ?? el) as HTMLElement;
    const selected = () =>
      cy('table-selected-count')!.textContent!.replace(/\s+/g, ' ').trim();

    it('should show a checkbox column, with a labelled box in every row and the header', async () => {
      await select();

      expect(boxes()).toHaveLength(10);
      expect(cy('table-select-all')).not.toBeNull();
      expect(el.querySelector('[aria-label="Select row"]')).not.toBeNull();
      expect(
        el.querySelector('[aria-label="Select all rows on this page"]'),
      ).not.toBeNull();
    });

    it('should show none unless asked', async () => {
      await render(table());

      expect(boxes()).toHaveLength(0);
      expect(cy('table-select-all')).toBeNull();
    });

    it('should count what is ticked', async () => {
      await select();
      expect(selected()).toBe('0 of 25 rows selected');

      await click(box(boxes()[0]));
      await click(box(boxes()[1]));

      expect(selected()).toBe('2 of 25 rows selected');
    });

    it('should mark ticked rows', async () => {
      await select();

      await click(box(boxes()[0]));

      expect(el.querySelector('tbody tr')!.getAttribute('data-state')).toBe(
        'selected',
      );
    });

    it('should untick a row', async () => {
      await select();
      await click(box(boxes()[0]));

      await click(box(boxes()[0]));

      expect(selected()).toBe('0 of 25 rows selected');
    });

    it('should tick every row on the page from the header, and untick them', async () => {
      await select();

      await click(box(cy('table-select-all')!));
      expect(selected()).toBe('10 of 25 rows selected');

      await click(box(cy('table-select-all')!));
      expect(selected()).toBe('0 of 25 rows selected');
    });

    it('should tick the header when every row on the page is ticked', async () => {
      await select({ staticData: ROWS.slice(0, 2) });

      await click(box(boxes()[0]));
      await click(box(boxes()[1]));

      expect(
        cy('table-select-all')!
          .querySelector('[aria-checked]')!
          .getAttribute('aria-checked'),
      ).toBe('true');
    });

    it('should keep the ticks on one page when moving to another', async () => {
      await select();
      await click(box(cy('table-select-all')!));

      await click(cy('table-next-page'));
      expect(selected()).toBe('10 of 25 rows selected');
      await click(box(cy('table-select-all')!));
      expect(selected()).toBe('20 of 25 rows selected');
    });

    it('should not count ticked rows that a filter hides', async () => {
      await select({ searchable: true, paginated: false });
      await click(box(boxes()[0])); // id-1
      await click(box(boxes()[1])); // id-2

      const search = cy('table-search') as HTMLInputElement;
      search.value = 'id-1';
      search.dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(selected()).toContain('of');
      expect(Number(selected().split(' ')[0])).toBeLessThan(2);
    });

    it('should forget the ticks when the table gets new rows', async () => {
      await select();
      await click(box(boxes()[0]));

      await set(
        table({ selectable: true, staticData: ROWS.map(r => ({ ...r })) }),
      );

      expect(selected()).toBe('0 of 25 rows selected');
    });

    it('should tell a toolbar button’s workflow how many rows are ticked', async () => {
      const info = vi.spyOn(toast, 'info');
      const toastId = TestBed.inject(NotificationsService).addNotification({
        name: 'N',
        title: '${selection.count} chosen',
      });
      const workflows = TestBed.inject(WorkflowsService);
      const wf = workflows.addWorkflow({ name: 'W' });
      workflows.updateStepById(wf, workflows.addStep(wf, 'show-toast'), {
        toastId,
      });
      await select({
        toolbarActions: [{ id: 'a', label: 'Go', workflowId: wf }],
      });
      await click(box(boxes()[0]));
      await click(box(boxes()[1]));

      await click(cy('toolbar-action-a'));

      expect(info).toHaveBeenCalledWith('2 chosen', expect.anything());
    });

    it('should show the footer for a single page', async () => {
      await select({ staticData: ROWS.slice(0, 2) });

      expect(cy('table-selected-count')).not.toBeNull();
    });
  });
});
