import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppService } from './app-service';
import { TablesService } from './tables-service';

describe('TablesService', () => {
  let service: TablesService;
  let apps: AppService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    TestBed.configureTestingModule({});
    apps = TestBed.inject(AppService);
    service = TestBed.inject(TablesService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('tables', () => {
    it('should start empty', () => {
      expect(service.tables()).toEqual([]);
    });

    it('should reflect the active app tables', () => {
      const id = service.addTable({ name: 'A' });
      expect(service.tables().map(t => t.id)).toEqual([id]);

      apps.createApp('Two');
      expect(service.tables()).toEqual([]); // Two's own, unrelated app

      apps.selectApp(apps.apps()[0].id);
      expect(service.tables().map(t => t.id)).toEqual([id]);
    });
  });

  describe('selectTable / activeTable', () => {
    it('should default to null when nothing is selected', () => {
      service.addTable();

      expect(service.activeTable()).toBeNull();
    });

    it('should select the matching table', () => {
      const id = service.addTable({ name: 'A' });

      service.selectTable(id);

      expect(service.activeTable()?.id).toBe(id);
    });

    it('should not fall back to the first table when the selected one is gone', () => {
      const id = service.addTable({ name: 'A' });
      service.selectTable(id);

      service.deleteTable(id);

      expect(service.activeTable()).toBeNull();
      expect(service.tables()).toEqual([]);
    });
  });

  describe('addTable', () => {
    it('should apply sensible defaults', () => {
      const id = service.addTable();

      expect(service.tables()[0]).toEqual({
        id,
        name: 'New Table',
        dataSourceType: 'static',
        staticData: [],
        endpointId: null,
        rowsPath: '',
        columns: [],
        rowActions: [],
        paginated: true,
        pageSize: 10,
        searchable: false,
      });
    });

    it('should accept overrides', () => {
      service.addTable({ name: 'Users', dataSourceType: 'fake' });

      expect(service.tables()[0]).toEqual(
        expect.objectContaining({ name: 'Users', dataSourceType: 'fake' }),
      );
    });
  });

  describe('updateTable', () => {
    it('should merge the given fields', () => {
      const id = service.addTable({ name: 'A' });

      service.updateTable(id, { name: 'B' });

      expect(service.tables()[0]).toEqual(
        expect.objectContaining({ name: 'B' }),
      );
    });
  });

  describe('deleteTable', () => {
    it('should remove the table, even if it is the only one', () => {
      const id = service.addTable();

      service.deleteTable(id);

      expect(service.tables()).toEqual([]);
    });

    it('should leave other tables untouched', () => {
      const first = service.addTable({ name: 'A' });
      service.addTable({ name: 'B' });

      service.deleteTable(first);

      expect(service.tables()).toHaveLength(1);
      expect(service.tables()[0].name).toBe('B');
    });
  });

  describe('column mutators', () => {
    it('should append a text column with sensible defaults', () => {
      const id = service.addTable();

      service.addColumn(id);

      expect(service.tables()[0].columns).toHaveLength(1);
      expect(service.tables()[0].columns[0]).toEqual(
        expect.objectContaining({ type: 'text', sortable: false }),
      );
    });

    it('should patch only the targeted column', () => {
      const id = service.addTable();
      service.addColumn(id);
      service.addColumn(id);
      const [first, second] = service.tables()[0].columns;

      service.updateColumn(id, second.id, { header: 'Renamed' });

      expect(service.tables()[0].columns[0]).toEqual(
        expect.objectContaining({ id: first.id, header: 'New Column' }),
      );
      expect(service.tables()[0].columns[1]).toEqual(
        expect.objectContaining({ id: second.id, header: 'Renamed' }),
      );
    });

    it('should remove only the targeted column', () => {
      const id = service.addTable();
      service.addColumn(id);
      service.addColumn(id);
      const [first, second] = service.tables()[0].columns;

      service.removeColumn(id, first.id);

      expect(service.tables()[0].columns).toEqual([second]);
    });

    it('should move a column up, and no-op when already first', () => {
      const id = service.addTable();
      service.addColumn(id);
      service.addColumn(id);
      const [first, second] = service.tables()[0].columns;

      service.moveColumnUp(id, second.id);
      expect(service.tables()[0].columns.map(c => c.id)).toEqual([
        second.id,
        first.id,
      ]);

      service.moveColumnUp(id, second.id);
      expect(service.tables()[0].columns.map(c => c.id)).toEqual([
        second.id,
        first.id,
      ]);
    });

    it('should move a column down, and no-op when already last', () => {
      const id = service.addTable();
      service.addColumn(id);
      service.addColumn(id);
      const [first, second] = service.tables()[0].columns;

      service.moveColumnDown(id, first.id);
      expect(service.tables()[0].columns.map(c => c.id)).toEqual([
        second.id,
        first.id,
      ]);

      service.moveColumnDown(id, first.id);
      expect(service.tables()[0].columns.map(c => c.id)).toEqual([
        second.id,
        first.id,
      ]);
    });
  });

  describe('row action mutators', () => {
    it('should append an action with no workflow selected', () => {
      const id = service.addTable();

      service.addRowAction(id);

      expect(service.tables()[0].rowActions).toHaveLength(1);
      expect(service.tables()[0].rowActions[0]).toEqual(
        expect.objectContaining({ workflowId: null }),
      );
    });

    it('should patch only the targeted action', () => {
      const id = service.addTable();
      service.addRowAction(id);
      const actionId = service.tables()[0].rowActions[0].id;

      service.updateRowAction(id, actionId, { workflowId: 'w1' });

      expect(service.tables()[0].rowActions[0].workflowId).toBe('w1');
    });

    it('should remove only the targeted action', () => {
      const id = service.addTable();
      service.addRowAction(id);
      service.addRowAction(id);
      const [first, second] = service.tables()[0].rowActions;

      service.removeRowAction(id, first.id);

      expect(service.tables()[0].rowActions).toEqual([second]);
    });
  });

  describe('new column defaults', () => {
    it('should start visible, unfiltered, auto-width and without a link template', () => {
      const id = service.addTable();

      service.addColumn(id);

      expect(service.tables()[0].columns[0]).toMatchObject({
        sortable: false,
        filterable: false,
        hidden: false,
        width: '',
        linkTemplate: '',
      });
    });

    it('should update the new column settings', () => {
      const id = service.addTable();
      service.addColumn(id);
      const columnId = service.tables()[0].columns[0].id;

      service.updateColumn(id, columnId, {
        type: 'link',
        filterable: true,
        hidden: true,
        width: '120px',
        linkTemplate: '/u/{{id}}',
      });

      expect(service.tables()[0].columns[0]).toMatchObject({
        type: 'link',
        filterable: true,
        hidden: true,
        width: '120px',
        linkTemplate: '/u/{{id}}',
      });
    });
  });

  describe('addColumns', () => {
    let id: string;
    beforeEach(() => {
      id = service.addTable({ name: 'T' });
    });
    const columns = () => service.tables()[0].columns;
    const col = (
      key: string,
      type: 'text' | 'number' | 'boolean' = 'text',
    ) => ({
      key,
      header: key.toUpperCase(),
      type,
    });

    it('should add a column for each key', () => {
      const added = service.addColumns(id, [col('a'), col('b', 'number')]);

      expect(added).toBe(2);
      expect(columns().map(c => [c.key, c.header, c.type])).toEqual([
        ['a', 'A', 'text'],
        ['b', 'B', 'number'],
      ]);
    });

    it('should give the new columns the usual defaults', () => {
      service.addColumns(id, [col('a')]);

      expect(columns()[0]).toMatchObject({
        sortable: false,
        filterable: false,
        hidden: false,
        width: '',
        linkTemplate: '',
      });
    });

    it('should skip keys that already have a column', () => {
      service.addColumns(id, [col('a')]);

      const added = service.addColumns(id, [col('a'), col('b')]);

      expect(added).toBe(1);
      expect(columns().map(c => c.key)).toEqual(['a', 'b']);
    });

    it('should return 0 and change nothing when every key exists', () => {
      service.addColumns(id, [col('a')]);

      expect(service.addColumns(id, [col('a')])).toBe(0);
      expect(columns()).toHaveLength(1);
    });

    it('should return 0 for a table that does not exist', () => {
      expect(service.addColumns('gone', [col('a')])).toBe(0);
    });

    it('should be one undo step', () => {
      service.addColumns(id, [col('a'), col('b')]);

      TestBed.inject(AppService).undo();

      expect(columns()).toEqual([]);
    });
  });

  describe('toolbar actions', () => {
    let id: string;
    beforeEach(() => {
      id = service.addTable({ name: 'T' });
    });
    const actions = () => service.tables()[0].toolbarActions ?? [];

    it('should add an empty one', () => {
      service.addToolbarAction(id);

      expect(actions()).toEqual([
        { id: expect.any(String), label: 'Action', workflowId: null },
      ]);
    });

    it('should edit one without touching the others', () => {
      service.addToolbarAction(id);
      service.addToolbarAction(id);
      const [first, second] = actions();

      service.updateToolbarAction(id, second.id, {
        label: 'Add New',
        workflowId: 'w',
        icon: 'lucidePlus',
      });

      expect(actions()[0]).toEqual(first);
      expect(actions()[1]).toMatchObject({
        label: 'Add New',
        workflowId: 'w',
        icon: 'lucidePlus',
      });
    });

    it('should remove one', () => {
      service.addToolbarAction(id);
      service.removeToolbarAction(id, actions()[0].id);

      expect(actions()).toEqual([]);
    });
  });

  describe('filters', () => {
    let id: string;
    beforeEach(() => {
      id = service.addTable({ name: 'T' });
    });
    const filters = () => service.tables()[0].filters ?? [];

    it('should add a client filter with no column yet', () => {
      service.addFilter(id);

      expect(filters()).toEqual([
        {
          id: expect.any(String),
          columnKey: '',
          label: 'Filter',
          mode: 'client',
          param: '',
        },
      ]);
    });

    it('should edit and remove one', () => {
      service.addFilter(id);
      const filterId = filters()[0].id;

      service.updateFilter(id, filterId, {
        columnKey: 'status',
        label: 'Status',
        mode: 'server',
        param: 'status',
      });
      expect(filters()[0]).toMatchObject({
        columnKey: 'status',
        mode: 'server',
        param: 'status',
      });

      service.removeFilter(id, filterId);
      expect(filters()).toEqual([]);
    });
  });

  describe('badges', () => {
    let id: string;
    let columnId: string;
    beforeEach(() => {
      id = service.addTable({ name: 'T' });
      service.addColumn(id);
      columnId = service.tables()[0].columns[0].id;
    });
    const column = () => service.tables()[0].columns[0];

    it('should set how a value looks', () => {
      service.setBadge(id, columnId, 'COMPLETED', {
        variant: 'success',
        icon: 'lucideCircleCheck',
      });

      expect(column().badgeMap).toEqual({ COMPLETED: 'success' });
      expect(column().badgeIcons).toEqual({ COMPLETED: 'lucideCircleCheck' });
    });

    it('should keep the other values when one is set', () => {
      service.setBadge(id, columnId, 'A', { variant: 'success', icon: '' });
      service.setBadge(id, columnId, 'B', {
        variant: 'destructive',
        icon: 'lucideX',
      });

      expect(column().badgeMap).toEqual({ A: 'success', B: 'destructive' });
    });

    it('should change a value that is already there', () => {
      service.setBadge(id, columnId, 'A', { variant: 'success', icon: '' });
      service.setBadge(id, columnId, 'A', {
        variant: 'warning',
        icon: 'lucideClock',
      });

      expect(column().badgeMap).toEqual({ A: 'warning' });
      expect(column().badgeIcons).toEqual({ A: 'lucideClock' });
    });

    it('should remove a value', () => {
      service.setBadge(id, columnId, 'A', {
        variant: 'success',
        icon: 'lucideCheck',
      });
      service.setBadge(id, columnId, 'B', { variant: 'warning', icon: '' });

      service.removeBadge(id, columnId, 'A');

      expect(column().badgeMap).toEqual({ B: 'warning' });
      expect(column().badgeIcons).toEqual({ B: '' });
    });

    it('should do nothing for a column that does not exist', () => {
      service.removeBadge(id, 'gone', 'A');

      expect(column().badgeMap).toBeUndefined();
    });
  });
});
