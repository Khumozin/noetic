import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { AppService } from '../../../../shared/services/app-service';
import { FieldTypesService } from '../../../../shared/services/field-types-service';
import { NotificationsService } from '../../../../shared/services/notifications-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { TablesService } from '../../../../shared/services/tables-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import { BuilderCanvas } from './builder-canvas';

interface FakeDropEvent {
  previousContainer: unknown;
  container: unknown;
  previousIndex: number;
  currentIndex: number;
  item: { data: string };
}

interface DroppableCanvas {
  onRowDrop(event: FakeDropEvent): void;
  onFieldDrop(rowId: string, event: FakeDropEvent): void;
}

describe('BuilderCanvas', () => {
  let component: BuilderCanvas;
  let fixture: ComponentFixture<BuilderCanvas>;
  let pages: PagesService;
  let fieldTypes: FieldTypesService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });

    await TestBed.configureTestingModule({
      imports: [BuilderCanvas],
    }).compileComponents();

    pages = TestBed.inject(PagesService);
    fieldTypes = TestBed.inject(FieldTypesService);
    fixture = TestBed.createComponent(BuilderCanvas);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const addRowButton = () =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find(b =>
      b.textContent?.includes('Add Row'),
    )!;

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should prompt to select or create a page when none is active', async () => {
    TestBed.inject(AppService).updateActiveApp(app => ({ ...app, pages: [] }));
    await fixture.whenStable();

    expect(el.textContent).toContain('Select or create a page');
  });

  describe('with an active page', () => {
    let pageId: string;

    beforeEach(async () => {
      pageId = pages.addPage({ name: 'Home', rows: [] });
      pages.selectPage(pageId);
      await fixture.whenStable();
    });

    it('should prompt to add a row when the page has none', () => {
      expect(el.textContent).toContain('Click "Add Row" to start building');
    });

    it('should add an empty row from the toolbar button', async () => {
      addRowButton().click();
      await fixture.whenStable();

      expect(pages.activePage()?.rows).toHaveLength(1);
      expect(pages.activePage()?.rows[0].fields).toEqual([]);
    });

    describe('with a row', () => {
      let rowId: string;

      beforeEach(async () => {
        rowId = pages.addRow();
        await fixture.whenStable();
      });

      it('should prompt to drag fields into an empty row', () => {
        expect(el.textContent).toContain('Drag and drop form elements here');
      });

      it('should render a field using its own component', async () => {
        pages.addFieldToRow(
          rowId,
          'text',
          fieldTypes.getFieldType('text')!.defaultConfig as object,
        );
        await fixture.whenStable();

        expect(el.querySelector('app-text-field')).toBeTruthy();
        expect(el.textContent).not.toContain(
          'Drag and drop form elements here',
        );
      });

      it('should render two fields in the same row side by side', async () => {
        pages.addFieldToRow(
          rowId,
          'text',
          fieldTypes.getFieldType('text')!.defaultConfig as object,
        );
        pages.addFieldToRow(
          rowId,
          'checkbox',
          fieldTypes.getFieldType('checkbox')!.defaultConfig as object,
        );
        await fixture.whenStable();

        expect(el.querySelectorAll('app-text-field')).toHaveLength(1);
        expect(el.querySelectorAll('app-checkbox-field')).toHaveLength(1);
      });

      it('should remove the field when its delete button is clicked', async () => {
        pages.addFieldToRow(
          rowId,
          'text',
          fieldTypes.getFieldType('text')!.defaultConfig as object,
        );
        await fixture.whenStable();

        el.querySelector<HTMLButtonElement>(
          'button[aria-label^="Remove"]',
        )!.click();
        await fixture.whenStable();

        expect(pages.activePage()?.rows[0].fields).toHaveLength(0);
        expect(el.textContent).toContain('Drag and drop form elements here');
      });

      it('should collapse and expand the row', async () => {
        pages.addFieldToRow(
          rowId,
          'text',
          fieldTypes.getFieldType('text')!.defaultConfig as object,
        );
        await fixture.whenStable();

        el.querySelector<HTMLButtonElement>(
          'button[aria-label="Collapse row"]',
        )!.click();
        await fixture.whenStable();
        expect(el.querySelector('app-text-field')).toBeNull();

        el.querySelector<HTMLButtonElement>(
          'button[aria-label="Expand row"]',
        )!.click();
        await fixture.whenStable();
        expect(el.querySelector('app-text-field')).toBeTruthy();
      });

      it('should delete a row, keeping at least one', async () => {
        const secondRowId = pages.addRow();
        pages.addFieldToRow(
          rowId,
          'text',
          fieldTypes.getFieldType('text')!.defaultConfig as object,
        );
        await fixture.whenStable();

        el.querySelectorAll<HTMLButtonElement>(
          'button[aria-label="Delete row"]',
        )[0]!.click();
        await fixture.whenStable();

        expect(pages.activePage()?.rows.map(r => r.id)).toEqual([secondRowId]);
      });

      it('should hide the delete-row button when it is the last remaining row', () => {
        expect(el.querySelector('button[aria-label="Delete row"]')).toBeNull();
      });

      it('should select a field on click', async () => {
        const fieldId = pages.addFieldToRow(
          rowId,
          'text',
          fieldTypes.getFieldType('text')!.defaultConfig as object,
        )!;
        await fixture.whenStable();

        el.querySelector<HTMLElement>('app-text-field')!
          .closest<HTMLElement>('[tabindex="0"]')!
          .click();
        await fixture.whenStable();

        expect(pages.activeField()?.id).toBe(fieldId);
      });

      it('should mark the selected field with aria-current', async () => {
        const fieldId = pages.addFieldToRow(
          rowId,
          'text',
          fieldTypes.getFieldType('text')!.defaultConfig as object,
        )!;
        await fixture.whenStable();
        pages.selectField(fieldId);
        await fixture.whenStable();

        const wrapper = el
          .querySelector<HTMLElement>('app-text-field')!
          .closest<HTMLElement>('[tabindex="0"]')!;
        expect(wrapper.getAttribute('aria-current')).toBe('true');
      });

      it('should reorder rows when dropped within the row list', () => {
        const moveRow = vi.spyOn(pages, 'moveRow');
        const sameContainer = {};

        (component as unknown as DroppableCanvas).onRowDrop({
          previousContainer: sameContainer,
          container: sameContainer,
          previousIndex: 0,
          currentIndex: 2,
          item: { data: rowId },
        });

        expect(moveRow).toHaveBeenCalledWith(0, 2);
      });

      it('should add a field when dropped on the row from the palette', () => {
        const addFieldToRow = vi.spyOn(pages, 'addFieldToRow');
        const definition = fieldTypes.getFieldType('checkbox')!;

        (component as unknown as DroppableCanvas).onFieldDrop(rowId, {
          previousContainer: {},
          container: {},
          previousIndex: 0,
          currentIndex: 0,
          item: { data: 'checkbox' },
        });

        expect(addFieldToRow).toHaveBeenCalledWith(
          rowId,
          'checkbox',
          definition.defaultConfig,
        );
      });

      it('should do nothing when dropping an unknown field type', () => {
        const addFieldToRow = vi.spyOn(pages, 'addFieldToRow');

        (component as unknown as DroppableCanvas).onFieldDrop(rowId, {
          previousContainer: {},
          container: {},
          previousIndex: 0,
          currentIndex: 0,
          item: { data: 'not-a-real-type' },
        });

        expect(addFieldToRow).not.toHaveBeenCalled();
      });
    });
  });

  describe('with a table-type active page', () => {
    beforeEach(async () => {
      const pageId = pages.addPage({ name: 'Users', type: 'table' });
      pages.selectPage(pageId);
      await fixture.whenStable();
    });

    it('should prompt to pick a table when none is linked', () => {
      expect(el.textContent).toContain(
        'Pick a table in Page Settings to render it here.',
      );
      expect(el.querySelector('app-table-preview')).toBeNull();
    });

    it('should render the linked table once one is picked', async () => {
      const tables = TestBed.inject(TablesService);
      const tableId = tables.addTable({ name: 'Users' });
      pages.updatePage(pages.activePage()!.id, { tableConfigId: tableId });
      await fixture.whenStable();

      expect(el.querySelector('app-table-preview')).toBeTruthy();
      expect(el.textContent).not.toContain('Pick a table in Page Settings');
    });

    it('should not render the row/field editor for a table page', () => {
      expect(el.textContent).not.toContain('Click "Add Row" to start building');
    });
  });

  describe('page-enter trigger', () => {
    let notifications: NotificationsService;
    let workflows: WorkflowsService;
    let pageAId: string;
    let pageBId: string;

    beforeEach(async () => {
      notifications = TestBed.inject(NotificationsService);
      workflows = TestBed.inject(WorkflowsService);
      pageAId = pages.addPage({ name: 'A' });
      pageBId = pages.addPage({ name: 'B' });
      notifications.addNotification({ name: 'Entered A', title: 'Entered A' });
      const workflowId = workflows.addWorkflow({ name: 'On A' });
      workflows.addStep(workflowId);
      const stepId = workflows.workflows()[0].steps[0].id;
      workflows.updateStep(workflowId, stepId, {
        toastId: notifications.notifications()[0].id,
      });
      workflows.updateWorkflow(workflowId, {
        trigger: { type: 'page-enter', pageId: pageAId, endpointId: null },
      });
      await fixture.whenStable();
    });

    it('should fire a page-enter workflow when its page becomes active in Preview', async () => {
      pages.activeTab.set('preview');
      pages.selectPage(pageBId); // land on an unrelated page first
      await fixture.whenStable();
      const info = vi.spyOn(toast, 'info');

      pages.selectPage(pageAId);
      await fixture.whenStable();

      expect(info).toHaveBeenCalledOnce();
    });

    it('should not fire for a different page', async () => {
      pages.activeTab.set('preview');
      const info = vi.spyOn(toast, 'info');

      pages.selectPage(pageBId);
      await fixture.whenStable();

      expect(info).not.toHaveBeenCalled();
    });

    it('should not fire while in Editor mode', async () => {
      const info = vi.spyOn(toast, 'info');

      pages.selectPage(pageAId);
      await fixture.whenStable();

      expect(info).not.toHaveBeenCalled();
    });

    it('should not re-fire when the same page is selected again while already in Preview', async () => {
      pages.activeTab.set('preview');
      pages.selectPage(pageAId);
      await fixture.whenStable();
      const info = vi.spyOn(toast, 'info');

      pages.selectPage(pageAId);
      await fixture.whenStable();

      expect(info).not.toHaveBeenCalled();
    });

    it('should re-fire when re-entering Preview after leaving and returning', async () => {
      pages.activeTab.set('preview');
      pages.selectPage(pageAId);
      await fixture.whenStable();
      const info = vi.spyOn(toast, 'info');

      pages.activeTab.set('editor');
      await fixture.whenStable();
      pages.activeTab.set('preview');
      await fixture.whenStable();

      expect(info).toHaveBeenCalledOnce();
    });
  });
});
