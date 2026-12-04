import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { TableConfig } from '../../models/table.schema';
import { NotificationsService } from '../../services/notifications-service';
import { WorkflowsService } from '../../services/workflows-service';
import { TablePreview } from './table-preview';

function makeTable(overrides: Partial<TableConfig> = {}): TableConfig {
  return {
    id: 't1',
    name: 'Users',
    dataSourceType: 'static',
    staticData: [],
    endpointId: null,
    rowsPath: '',
    columns: [],
    rowActions: [],
    paginated: false,
    pageSize: 10,
    searchable: false,
    ...overrides,
  };
}

describe('TablePreview', () => {
  let component: TablePreview;
  let fixture: ComponentFixture<TablePreview>;
  let el: HTMLElement;
  let workflows: WorkflowsService;
  let notifications: NotificationsService;

  async function setTable(table: TableConfig) {
    fixture = TestBed.createComponent(TablePreview);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('table', table);
    el = fixture.nativeElement;
    await fixture.whenStable();
  }

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [TablePreview],
    }).compileComponents();

    workflows = TestBed.inject(WorkflowsService);
    notifications = TestBed.inject(NotificationsService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('should create', async () => {
    await setTable(makeTable());
    expect(component).toBeTruthy();
  });

  it('should render a header per column', async () => {
    await setTable(
      makeTable({
        columns: [
          {
            id: 'c1',
            key: 'name',
            header: 'Name',
            type: 'text',
            sortable: false,
            filterable: false,
            hidden: false,
            width: '',
            linkTemplate: '',
          },
          {
            id: 'c2',
            key: 'age',
            header: 'Age',
            type: 'number',
            sortable: false,
            filterable: false,
            hidden: false,
            width: '',
            linkTemplate: '',
          },
        ],
      }),
    );

    const headers = Array.from(el.querySelectorAll('th')).map(h =>
      h.textContent?.trim(),
    );
    expect(headers).toEqual(['Name', 'Age']);
  });

  it('should render static rows', async () => {
    await setTable(
      makeTable({
        columns: [
          {
            id: 'c1',
            key: 'name',
            header: 'Name',
            type: 'text',
            sortable: false,
            filterable: false,
            hidden: false,
            width: '',
            linkTemplate: '',
          },
        ],
        staticData: [{ name: 'Ada' }, { name: 'Linus' }],
      }),
    );

    const cells = Array.from(el.querySelectorAll('tbody td')).map(c =>
      c.textContent?.trim(),
    );
    expect(cells).toEqual(['Ada', 'Linus']);
  });

  it('should generate fake rows when dataSourceType is "fake"', async () => {
    await setTable(
      makeTable({
        dataSourceType: 'fake',
        columns: [
          {
            id: 'c1',
            key: 'name',
            header: 'Name',
            type: 'text',
            sortable: false,
            filterable: false,
            hidden: false,
            width: '',
            linkTemplate: '',
          },
        ],
      }),
    );

    expect(el.querySelectorAll('tbody tr')).toHaveLength(5);
  });

  it('should show "No rows." when there is no data', async () => {
    await setTable(
      makeTable({
        columns: [
          {
            id: 'c1',
            key: 'name',
            header: 'Name',
            type: 'text',
            sortable: false,
            filterable: false,
            hidden: false,
            width: '',
            linkTemplate: '',
          },
        ],
      }),
    );

    expect(el.textContent).toContain('No rows.');
  });

  it('should render boolean values as Yes/No', async () => {
    await setTable(
      makeTable({
        columns: [
          {
            id: 'c1',
            key: 'active',
            header: 'Active',
            type: 'boolean',
            sortable: false,
            filterable: false,
            hidden: false,
            width: '',
            linkTemplate: '',
          },
        ],
        staticData: [{ active: true }, { active: false }],
      }),
    );

    const cells = Array.from(el.querySelectorAll('tbody td')).map(c =>
      c.textContent?.trim(),
    );
    expect(cells).toEqual(['Yes', 'No']);
  });

  describe('sorting', () => {
    beforeEach(async () => {
      await setTable(
        makeTable({
          columns: [
            {
              id: 'c1',
              key: 'name',
              header: 'Name',
              type: 'text',
              sortable: true,
              filterable: false,
              hidden: false,
              width: '',
              linkTemplate: '',
            },
          ],
          staticData: [
            { name: 'Bravo' },
            { name: 'Alpha' },
            { name: 'Charlie' },
          ],
        }),
      );
    });

    function rowValues(): (string | undefined)[] {
      return Array.from(el.querySelectorAll('tbody td')).map(c =>
        c.textContent?.trim(),
      );
    }

    it('should sort ascending on first click', async () => {
      el.querySelector<HTMLButtonElement>('[data-cy=table-sort-c1]')!.click();
      await fixture.whenStable();

      expect(rowValues()).toEqual(['Alpha', 'Bravo', 'Charlie']);
    });

    it('should sort descending on second click, then clear on third', async () => {
      const button = el.querySelector<HTMLButtonElement>(
        '[data-cy=table-sort-c1]',
      )!;

      button.click();
      await fixture.whenStable();
      button.click();
      await fixture.whenStable();
      expect(rowValues()).toEqual(['Charlie', 'Bravo', 'Alpha']);

      button.click();
      await fixture.whenStable();
      expect(rowValues()).toEqual(['Bravo', 'Alpha', 'Charlie']); // back to unsorted order
    });
  });

  describe('search', () => {
    it('should filter rows containing the search term', async () => {
      await setTable(
        makeTable({
          searchable: true,
          columns: [
            {
              id: 'c1',
              key: 'name',
              header: 'Name',
              type: 'text',
              sortable: false,
              filterable: false,
              hidden: false,
              width: '',
              linkTemplate: '',
            },
          ],
          staticData: [{ name: 'Ada' }, { name: 'Linus' }],
        }),
      );

      const input = el.querySelector<HTMLInputElement>(
        '[data-cy=table-search]',
      )!;
      input.value = 'lin';
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();

      const cells = Array.from(el.querySelectorAll('tbody td')).map(c =>
        c.textContent?.trim(),
      );
      expect(cells).toEqual(['Linus']);
    });

    it('should not render a search input when the table is not searchable', async () => {
      await setTable(makeTable({ searchable: false }));

      expect(el.querySelector('[data-cy=table-search]')).toBeNull();
    });
  });

  describe('pagination', () => {
    it('should page rows and disable prev/next at the boundaries', async () => {
      await setTable(
        makeTable({
          paginated: true,
          pageSize: 2,
          columns: [
            {
              id: 'c1',
              key: 'name',
              header: 'Name',
              type: 'text',
              sortable: false,
              filterable: false,
              hidden: false,
              width: '',
              linkTemplate: '',
            },
          ],
          staticData: [{ name: 'A' }, { name: 'B' }, { name: 'C' }],
        }),
      );

      expect(el.querySelectorAll('tbody tr')).toHaveLength(2);
      expect(
        el.querySelector<HTMLButtonElement>('[data-cy=table-prev-page]')!
          .disabled,
      ).toBe(true);

      el.querySelector<HTMLButtonElement>('[data-cy=table-next-page]')!.click();
      await fixture.whenStable();

      expect(el.querySelectorAll('tbody tr')).toHaveLength(1);
      expect(
        el.querySelector<HTMLButtonElement>('[data-cy=table-next-page]')!
          .disabled,
      ).toBe(true);
    });

    it('should not render pagination controls for a single page', async () => {
      await setTable(
        makeTable({
          paginated: true,
          pageSize: 10,
          columns: [
            {
              id: 'c1',
              key: 'name',
              header: 'Name',
              type: 'text',
              sortable: false,
              filterable: false,
              hidden: false,
              width: '',
              linkTemplate: '',
            },
          ],
          staticData: [{ name: 'A' }],
        }),
      );

      expect(el.querySelector('[data-cy=table-prev-page]')).toBeNull();
    });
  });

  describe('row actions', () => {
    it('should run the linked workflow when a row action is clicked', async () => {
      const notificationId = notifications.addNotification({ name: 'Saved' });
      const workflowId = workflows.addWorkflow({ name: 'Greet' });
      workflows.addStep(workflowId);
      workflows.updateStep(workflowId, workflows.workflows()[0].steps[0].id, {
        toastId: notificationId,
      });
      const info = vi.spyOn(toast, 'info'); // default notification variant

      await setTable(
        makeTable({
          columns: [
            {
              id: 'c1',
              key: 'name',
              header: 'Name',
              type: 'text',
              sortable: false,
              filterable: false,
              hidden: false,
              width: '',
              linkTemplate: '',
            },
          ],
          staticData: [{ name: 'A' }],
          rowActions: [{ id: 'a1', label: 'Greet', workflowId }],
        }),
      );

      el.querySelector<HTMLButtonElement>('[data-cy=row-action-a1]')!.click();

      expect(info).toHaveBeenCalledOnce();
    });

    it('should not throw clicking an action with no workflow selected', async () => {
      await setTable(
        makeTable({
          columns: [
            {
              id: 'c1',
              key: 'name',
              header: 'Name',
              type: 'text',
              sortable: false,
              filterable: false,
              hidden: false,
              width: '',
              linkTemplate: '',
            },
          ],
          staticData: [{ name: 'A' }],
          rowActions: [{ id: 'a1', label: 'Greet', workflowId: null }],
        }),
      );

      expect(() =>
        el.querySelector<HTMLButtonElement>('[data-cy=row-action-a1]')!.click(),
      ).not.toThrow();
    });
  });
});
