import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ApiDataService } from '../../../../shared/services/api-data-service';
import { API_FETCH } from '../../../../shared/services/api-runtime-service';
import { ApisService } from '../../../../shared/services/apis-service';
import { TablesService } from '../../../../shared/services/tables-service';
import TableDetail from './table-detail';

describe('TableDetail with an API data source', () => {
  let fixture: ComponentFixture<TableDetail>;
  let el: HTMLElement;
  let tables: TablesService;
  let apis: ApisService;
  let fetchStub: ReturnType<typeof vi.fn>;
  let tableId: string;

  const body = {
    data: {
      items: [
        {
          id: 1,
          ownerName: 'Ada',
          active: true,
          balance: 10.5,
          owner: { a: 1 },
        },
      ],
    },
  };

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
    fetchStub = vi.fn(
      async () =>
        new Response(JSON.stringify(body), { status: 200, statusText: 'OK' }),
    );
    await TestBed.configureTestingModule({
      imports: [TableDetail],
      providers: [{ provide: API_FETCH, useValue: fetchStub }],
    }).compileComponents();

    tables = TestBed.inject(TablesService);
    apis = TestBed.inject(ApisService);
    tableId = tables.addTable({ name: 'Accounts' });
    tables.selectTable(tableId);
    fixture = TestBed.createComponent(TableDetail);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const cy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy=${name}]`);
  const table = () => tables.tables()[0];

  async function settle() {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  async function choose(trigger: HTMLElement, label: string) {
    trigger.click();
    await fixture.whenStable();
    Array.from(document.querySelectorAll<HTMLElement>('hlm-select-item'))
      .find(i => i.textContent?.trim() === label)!
      .click();
    await fixture.whenStable();
  }

  it('should offer API as a data source', async () => {
    el.querySelector<HTMLElement>('#table-data-source')!.click();
    await fixture.whenStable();

    const labels = Array.from(document.querySelectorAll('hlm-select-item')).map(
      i => i.textContent?.trim(),
    );
    expect(labels).toEqual(['Static', 'Fake', 'API']);
  });

  it('should show no endpoint settings for other data sources', () => {
    expect(el.querySelector('#table-endpoint')).toBeNull();
    expect(el.querySelector('#table-rows-path')).toBeNull();
  });

  describe('once API is chosen', () => {
    beforeEach(async () => {
      tables.updateTable(tableId, { dataSourceType: 'api' });
      await fixture.whenStable();
    });

    it('should show the endpoint, rows path and column generator', () => {
      expect(el.querySelector('#table-endpoint')).not.toBeNull();
      expect(el.querySelector('#table-rows-path')).not.toBeNull();
      expect(cy('generate-columns')).not.toBeNull();
    });

    it('should pick the endpoint', async () => {
      const id = apis.addApi({ name: 'Accounts API' });
      await fixture.whenStable();

      await choose(
        el.querySelector<HTMLElement>('#table-endpoint')!,
        'Accounts API',
      );

      expect(table().endpointId).toBe(id);
    });

    it('should clear the endpoint with None', async () => {
      const id = apis.addApi({ name: 'Accounts API' });
      tables.updateTable(tableId, { endpointId: id });
      await fixture.whenStable();

      await choose(el.querySelector<HTMLElement>('#table-endpoint')!, 'None');

      expect(table().endpointId).toBeNull();
    });

    it('should save the rows path as it is typed', async () => {
      const box = el.querySelector<HTMLInputElement>('#table-rows-path')!;
      box.value = 'data.items';
      box.dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(table().rowsPath).toBe('data.items');
    });

    it('should disable column generation until an endpoint is picked', () => {
      expect((cy('generate-columns') as HTMLButtonElement).disabled).toBe(true);
    });

    describe('generating columns', () => {
      beforeEach(async () => {
        const id = apis.addApi({
          name: 'Accounts API',
          url: 'https://x.test/a',
          useMock: false,
        });
        tables.updateTable(tableId, { endpointId: id, rowsPath: 'data.items' });
        await fixture.whenStable();
      });

      it('should add a column per plain field of the first row, typed from the value', async () => {
        const success = vi.spyOn(toast, 'success');

        cy('generate-columns')!.click();
        await settle();

        expect(table().columns.map(c => [c.key, c.header, c.type])).toEqual([
          ['id', 'Id', 'number'],
          ['ownerName', 'Owner Name', 'text'],
          ['active', 'Active', 'boolean'],
          ['balance', 'Balance', 'number'],
        ]);
        expect(success).toHaveBeenCalledWith('Added 4 columns');
      });

      it('should skip nested objects', async () => {
        cy('generate-columns')!.click();
        await settle();

        expect(table().columns.some(c => c.key === 'owner')).toBe(false);
      });

      it('should not duplicate columns that exist', async () => {
        tables.addColumns(tableId, [
          { key: 'id', header: 'Id', type: 'number' },
        ]);
        const success = vi.spyOn(toast, 'success');

        cy('generate-columns')!.click();
        await settle();

        expect(table().columns.filter(c => c.key === 'id')).toHaveLength(1);
        expect(success).toHaveBeenCalledWith('Added 3 columns');
      });

      it('should say so when every field already has a column', async () => {
        cy('generate-columns')!.click();
        await settle();
        const success = vi.spyOn(toast, 'success');

        cy('generate-columns')!.click();
        await settle();

        expect(success).toHaveBeenCalledWith(
          'Every field already has a column',
        );
      });

      it('should explain when the rows path finds no rows', async () => {
        tables.updateTable(tableId, { rowsPath: 'nope' });
        const error = vi.spyOn(toast, 'error');

        cy('generate-columns')!.click();
        await settle();

        expect(error).toHaveBeenCalledWith('No rows found', expect.anything());
        expect(table().columns).toEqual([]);
      });

      it('should explain when the request fails', async () => {
        fetchStub.mockImplementation(
          async () => new Response('', { status: 500 }),
        );
        TestBed.inject(ApiDataService).clear(); // the preview already loaded it
        await settle();
        const error = vi.spyOn(toast, 'error');

        cy('generate-columns')!.click();
        await settle();

        expect(error).toHaveBeenCalledWith(
          'Could not load the response',
          expect.anything(),
        );
      });

      it('should use a mocked endpoint without any request', async () => {
        apis.updateApi(tables.tables()[0].endpointId!, {
          useMock: true,
          mockResponseJson: JSON.stringify(body),
        });
        TestBed.inject(ApiDataService).clear(); // forget the real response
        fetchStub.mockClear();
        await settle();

        cy('generate-columns')!.click();
        await settle();

        expect(fetchStub).not.toHaveBeenCalled();
        expect(table().columns).toHaveLength(4);
      });
    });
  });
});
