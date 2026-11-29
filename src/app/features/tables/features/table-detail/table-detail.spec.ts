import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { TablesService } from '../../../../shared/services/tables-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import TableDetail from './table-detail';

describe('TableDetail', () => {
  let component: TableDetail;
  let fixture: ComponentFixture<TableDetail>;
  let service: TablesService;
  let workflows: WorkflowsService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    // the select's overlay panel needs these, which jsdom doesn't implement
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
      imports: [TableDetail],
    }).compileComponents();

    service = TestBed.inject(TablesService);
    workflows = TestBed.inject(WorkflowsService);
    fixture = TestBed.createComponent(TableDetail);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const input = (id: string) => el.querySelector<HTMLInputElement>(`#${id}`)!;
  const formButton = (label: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('form button')).find(
      b => b.textContent?.trim() === label,
    )!;
  const dataCy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy=${name}]`)!;

  async function type(id: string, value: string) {
    const control = input(id);
    control.value = value;
    control.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function click(target: HTMLElement) {
    target.click();
    await fixture.whenStable();
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show an empty state when no table is selected', () => {
    expect(el.textContent).toContain('Select a table to edit its settings.');
    expect(el.querySelector('form')).toBeNull();
  });

  describe('with a selected table', () => {
    let id: string;

    beforeEach(async () => {
      id = service.addTable({ name: 'Users' });
      service.selectTable(id);
      await fixture.whenStable();
    });

    it('should show the form with the table name', () => {
      expect(input('table-name').value).toBe('Users');
    });

    it('should save a valid name edit', async () => {
      const success = vi.spyOn(toast, 'success');

      await type('table-name', 'Customers');
      await click(formButton('Save'));

      expect(service.tables()[0].name).toBe('Customers');
      expect(success).toHaveBeenCalledOnce();
    });

    it('should reject an empty name', async () => {
      await type('table-name', '');
      await click(formButton('Save'));

      expect(el.textContent).toContain('Enter a table name.');
      expect(service.tables()[0].name).toBe('Users');
    });

    it('should add a column from the Add column button', async () => {
      await click(dataCy('add-column'));

      expect(service.tables()[0].columns).toHaveLength(1);
      expect(service.tables()[0].columns[0]).toEqual(
        expect.objectContaining({ type: 'text', sortable: false }),
      );
    });

    it('should edit a column key/header via its inputs', async () => {
      service.addColumn(id);
      await fixture.whenStable();

      const keyInput = el.querySelector<HTMLInputElement>(
        'input[placeholder=Key]',
      )!;
      keyInput.value = 'email';
      keyInput.dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(service.tables()[0].columns[0].key).toBe('email');
    });

    it('should remove a column', async () => {
      service.addColumn(id);
      await fixture.whenStable();

      await click(dataCy('remove-column'));

      expect(service.tables()[0].columns).toEqual([]);
    });

    it('should add and remove a row action', async () => {
      await click(dataCy('add-row-action'));
      expect(service.tables()[0].rowActions).toHaveLength(1);

      await click(dataCy('remove-row-action'));
      expect(service.tables()[0].rowActions).toEqual([]);
    });

    it('should link a row action to a workflow', async () => {
      const workflowId = workflows.addWorkflow({ name: 'Greet' });
      service.addRowAction(id);
      await fixture.whenStable();
      const actionId = service.tables()[0].rowActions[0].id;

      const trigger = el.querySelector<HTMLButtonElement>(
        `#row-action-workflow-${actionId}`,
      )!;
      await click(trigger);
      const item = Array.from(
        document.querySelectorAll<HTMLElement>('hlm-select-item'),
      ).find(i => i.textContent?.trim() === 'Greet')!;
      await click(item);

      expect(service.tables()[0].rowActions[0].workflowId).toBe(workflowId);
    });

    it('should render the live preview with the configured columns', async () => {
      service.addColumn(id);
      service.updateColumn(id, service.tables()[0].columns[0].id, {
        key: 'name',
        header: 'Name',
      });
      await fixture.whenStable();

      const previewHeaders = Array.from(
        el.querySelectorAll('app-table-preview th'),
      ).map(h => h.textContent?.trim());
      expect(previewHeaders).toEqual(['Name']);
    });

    it('should switch to a different table when selection changes', async () => {
      const other = service.addTable({ name: 'Other' });
      await type('table-name', 'Unsaved edit');

      service.selectTable(other);
      await fixture.whenStable();

      expect(input('table-name').value).toBe('Other');
      expect(service.tables()[0].name).toBe('Users');
    });
  });
});
