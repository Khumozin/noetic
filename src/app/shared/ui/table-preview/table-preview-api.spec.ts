import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { TableColumn, TableConfig } from '../../models/table.schema';
import { ApiDataService } from '../../services/api-data-service';
import { API_FETCH } from '../../services/api-runtime-service';
import { ApisService } from '../../services/apis-service';
import { NotificationsService } from '../../services/notifications-service';
import { WorkflowsService } from '../../services/workflows-service';
import { TablePreview } from './table-preview';

const column = (key: string, over: Partial<TableColumn> = {}): TableColumn => ({
  id: key,
  key,
  header: key,
  type: 'text',
  sortable: false,
  filterable: false,
  hidden: false,
  width: '',
  linkTemplate: '',
  ...over,
});

const table = (over: Partial<TableConfig> = {}): TableConfig => ({
  id: 't',
  name: 'T',
  dataSourceType: 'api',
  staticData: [],
  endpointId: null,
  rowsPath: '',
  columns: [column('id'), column('owner.name')],
  rowActions: [],
  paginated: false,
  pageSize: 10,
  searchable: false,
  ...over,
});

describe('TablePreview with an API source', () => {
  let fixture: ComponentFixture<TablePreview>;
  let el: HTMLElement;
  let apis: ApisService;
  let data: ApiDataService;
  let fetchStub: ReturnType<typeof vi.fn>;
  let endpointId: string;

  const rowsBody = {
    data: {
      items: [
        { id: 1, owner: { name: 'Ada' } },
        { id: 2, owner: { name: 'Bob' } },
      ],
    },
  };
  const ok = (body: unknown) =>
    new Response(JSON.stringify(body), { status: 200, statusText: 'OK' });

  async function settle() {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  async function render(over: Partial<TableConfig> = {}) {
    fixture = TestBed.createComponent(TablePreview);
    el = fixture.nativeElement;
    fixture.componentRef.setInput(
      'table',
      table({ endpointId, rowsPath: 'data.items', ...over }),
    );
    await settle();
  }

  const cy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy=${name}]`);
  const cells = () =>
    Array.from(el.querySelectorAll('tbody tr')).map(tr =>
      Array.from(tr.querySelectorAll('td')).map(td => td.textContent?.trim()),
    );

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    fetchStub = vi.fn(async () => ok(rowsBody));
    await TestBed.configureTestingModule({
      imports: [TablePreview],
      providers: [{ provide: API_FETCH, useValue: fetchStub }],
    }).compileComponents();
    apis = TestBed.inject(ApisService);
    data = TestBed.inject(ApiDataService);
    endpointId = apis.addApi({
      name: 'Items',
      url: 'https://x.test/items',
      useMock: false,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('should load the endpoint and show its rows, reading nested keys', async () => {
    await render();

    expect(fetchStub).toHaveBeenCalledOnce();
    expect(cells()).toEqual([
      ['1', 'Ada'],
      ['2', 'Bob'],
    ]);
  });

  it('should show a loading note while waiting', async () => {
    fetchStub.mockImplementation(() => new Promise(() => undefined));
    await render();

    expect(cy('table-loading')).not.toBeNull();
  });

  it('should show an error when the request fails', async () => {
    fetchStub.mockImplementation(async () => new Response('', { status: 500 }));
    await render();

    expect(cy('table-error')?.textContent).toContain('Could not load rows');
  });

  it('should say which path has no list', async () => {
    await render({ rowsPath: 'data.nope' });

    expect(cy('table-error')?.textContent).toContain('no list at "data.nope"');
  });

  it('should ask for a rows path when the response is not a list', async () => {
    await render({ rowsPath: '' });

    expect(cy('table-error')?.textContent).toContain('Set the rows path');
  });

  it('should ask for an endpoint when none is picked', async () => {
    await render({ endpointId: null });

    expect(cy('table-error')?.textContent).toContain('Pick an endpoint');
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('should show an empty table, not an error, for an empty list', async () => {
    fetchStub.mockImplementation(async () => ok({ data: { items: [] } }));
    await render();

    expect(cy('table-error')).toBeNull();
    expect(el.textContent).toContain('No rows.');
  });

  it('should ignore list items that are not objects', async () => {
    fetchStub.mockImplementation(async () =>
      ok({ data: { items: [1, 'x', null, { id: 9 }] } }),
    );
    await render();

    expect(cells()).toEqual([['9', '']]);
  });

  it('should refresh on request', async () => {
    await render();
    fetchStub.mockImplementation(async () =>
      ok({ data: { items: [{ id: 3, owner: { name: 'Cy' } }] } }),
    );

    cy('table-refresh')!.click();
    await settle();

    expect(fetchStub).toHaveBeenCalledTimes(2);
    expect(cells()).toEqual([['3', 'Cy']]);
  });

  it('should not offer Refresh for other data sources', async () => {
    await render({ dataSourceType: 'static' });

    expect(cy('table-refresh')).toBeNull();
  });

  it('should keep showing the old rows while refreshing fails', async () => {
    await render();
    fetchStub.mockImplementation(async () => new Response('', { status: 500 }));

    cy('table-refresh')!.click();
    await settle();

    expect(cells()).toHaveLength(2);
    expect(cy('table-error')).not.toBeNull();
  });

  it('should use a mocked endpoint without any request', async () => {
    apis.updateApi(endpointId, {
      useMock: true,
      mockResponseJson: JSON.stringify(rowsBody),
    });
    await render();

    expect(fetchStub).not.toHaveBeenCalled();
    expect(cells()).toHaveLength(2);
  });

  it('should load again after the data was cleared', async () => {
    await render();

    data.clear();
    await settle();

    expect(fetchStub).toHaveBeenCalledTimes(2);
  });

  it('should search, sort and page the loaded rows like any others', async () => {
    await render({
      searchable: true,
      columns: [column('id', { sortable: true }), column('owner.name')],
    });

    const search = el.querySelector<HTMLInputElement>(
      '[data-cy=table-search]',
    )!;
    search.value = 'bob';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(cells()).toEqual([['2', 'Bob']]);
  });

  describe('row actions', () => {
    it('should give the workflow the clicked row as ${row.<key>}', async () => {
      const info = vi.spyOn(toast, 'info');
      const workflows = TestBed.inject(WorkflowsService);
      const toastId = TestBed.inject(NotificationsService).addNotification({
        name: 'N',
        title: 'Row ${row.id} of ${row.owner.name}',
      });
      const wf = workflows.addWorkflow({ name: 'W' });
      workflows.updateStepById(wf, workflows.addStep(wf, 'show-toast'), {
        toastId,
      });

      await render({ rowActions: [{ id: 'a1', label: 'Go', workflowId: wf }] });
      el.querySelectorAll<HTMLElement>('[data-cy=row-action-a1]')[1].click();
      await fixture.whenStable();

      expect(info).toHaveBeenCalledWith('Row 2 of Bob', expect.anything());
    });
  });
});
