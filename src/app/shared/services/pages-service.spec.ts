import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppService } from './app-service';
import { PagesService } from './pages-service';

describe('PagesService', () => {
  let service: PagesService;
  let apps: AppService;

  const pages = () => apps.activeApp().pages;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    TestBed.configureTestingModule({});
    apps = TestBed.inject(AppService);
    service = TestBed.inject(PagesService);
    // start from a page-less app; these tests build up their own pages/rows
    apps.updateActiveApp(app => ({ ...app, pages: [] }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('builder view state', () => {
    it('should default activeTab to editor', () => {
      expect(service.activeTab()).toBe('editor');
    });

    it('should default viewportSize to lg', () => {
      expect(service.viewportSize()).toBe('lg');
    });
  });

  describe('pages', () => {
    it('should start empty', () => {
      expect(service.pages()).toEqual([]);
    });

    it('should reflect the active app pages', () => {
      const id = service.addPage({ name: 'A' });
      expect(service.pages().map(p => p.id)).toEqual([id]);

      apps.createApp('Two');
      expect(service.pages()).toHaveLength(1); // Two's own seeded Home page

      apps.selectApp(apps.apps()[0].id);
      expect(service.pages().map(p => p.id)).toEqual([id]);
    });
  });

  describe('selectPage / activePage', () => {
    it('should default to the first page initially', () => {
      const id = service.addPage({});

      expect(service.activePage()?.id).toBe(id);
    });

    it('should return null when the app has no pages at all', () => {
      apps.updateActiveApp(app => ({ ...app, pages: [] }));

      expect(service.activePage()).toBeNull();
    });

    it('should return the selected page', () => {
      const id = service.addPage({ name: 'A' });
      service.addPage({ name: 'B' });

      service.selectPage(id);

      expect(service.activePage()?.name).toBe('A');
    });

    it('should fall back to the first page for an unknown id', () => {
      const id = service.addPage({});

      service.selectPage('missing');

      expect(service.activePage()?.id).toBe(id);
    });

    it('should follow updates to the selected page', () => {
      const id = service.addPage({ name: 'Old' });
      service.selectPage(id);

      service.updatePage(id, { name: 'New' });

      expect(service.activePage()?.name).toBe('New');
    });

    it('should fall back to the first remaining page when the selected one is deleted', () => {
      const first = service.addPage({}); // keeps a second page so deletion isn't blocked
      const id = service.addPage({});
      service.selectPage(id);

      service.deletePage(id);

      expect(service.activePage()?.id).toBe(first);
    });

    it("should fall back to the new app's own first page after switching", () => {
      const id = service.addPage({});
      service.selectPage(id);

      apps.createApp('Two');

      expect(service.activePage()?.id).not.toBe(id);
      expect(service.activePage()?.name).toBe('Home');
    });

    it('should be selectable again after switching back', () => {
      const first = apps.apps()[0].id;
      const id = service.addPage({});
      service.selectPage(id);
      apps.createApp('Two');

      apps.selectApp(first);

      expect(service.activePage()?.id).toBe(id);
    });
  });

  describe('addPage', () => {
    it('should add a page with defaults and return its id', () => {
      const id = service.addPage({});

      expect(pages()).toEqual([
        {
          id,
          name: 'New Page',
          slug: 'new-page',
          type: 'form',
          title: '',
          rows: [{ id: expect.any(String), fields: [] }],
          tableConfigId: null,
          dataSources: [],
        },
      ]);
    });

    it('should let given values override defaults', () => {
      const id = service.addPage({
        name: 'Users',
        slug: 'users',
        type: 'table',
      });

      expect(pages()[0]).toEqual({
        id,
        name: 'Users',
        slug: 'users',
        type: 'table',
        title: '',
        rows: [{ id: expect.any(String), fields: [] }],
        tableConfigId: null,
        dataSources: [],
      });
    });

    it('should always generate the id', () => {
      const id = service.addPage({ id: 'forced' });

      expect(id).not.toBe('forced');
      expect(pages()[0].id).toBe(id);
    });

    it('should append and generate unique ids', () => {
      const a = service.addPage({});
      const b = service.addPage({});

      expect(a).not.toBe(b);
      expect(pages().map(p => p.id)).toEqual([a, b]);
    });

    it('should only touch the active app', () => {
      const first = apps.apps()[0].id;
      service.addPage({});
      apps.createApp('Two');

      service.addPage({ name: 'Other' });

      expect(apps.activeApp().pages.map(p => p.name)).toEqual([
        'Home',
        'Other',
      ]);
      expect(apps.apps().find(a => a.id === first)!.pages).toHaveLength(1);
    });
  });

  describe('updatePage', () => {
    it('should merge changes into the page', () => {
      const id = service.addPage({ name: 'Old' });

      service.updatePage(id, { name: 'New', title: 'Heading' });

      expect(pages()[0]).toEqual(
        expect.objectContaining({ id, name: 'New', title: 'Heading' }),
      );
    });

    it('should leave other pages untouched', () => {
      const a = service.addPage({ name: 'A' });
      service.addPage({ name: 'B' });

      service.updatePage(a, { name: 'A2' });

      expect(pages().map(p => p.name)).toEqual(['A2', 'B']);
    });

    it('should ignore an unknown id', () => {
      service.addPage({ name: 'A' });
      const before = pages();

      service.updatePage('missing', { name: 'X' });

      expect(pages()).toEqual(before);
    });
  });

  describe('addRow', () => {
    it("should return '' when there is no active page", () => {
      apps.updateActiveApp(app => ({ ...app, pages: [] }));

      expect(service.addRow()).toBe('');
    });

    it('should append an empty row to the active page', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);

      const rowId = service.addRow();

      expect(service.activePage()!.rows).toEqual([{ id: rowId, fields: [] }]);
    });

    it('should generate unique row ids', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);

      const a = service.addRow();
      const b = service.addRow();

      expect(a).not.toBe(b);
    });
  });

  describe('removeRow', () => {
    it('should do nothing when there is no active page', () => {
      service.addPage({});

      expect(() => service.removeRow('missing')).not.toThrow();
    });

    it('should remove the matching row', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      const rowA = service.addRow();
      const rowB = service.addRow();

      service.removeRow(rowA);

      expect(service.activePage()!.rows.map(r => r.id)).toEqual([rowB]);
    });

    it('should ignore an unknown row id', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      service.addRow();

      service.removeRow('missing');

      expect(service.activePage()!.rows).toHaveLength(1);
    });
  });

  describe('moveRow', () => {
    function threeRows() {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      return [service.addRow(), service.addRow(), service.addRow()];
    }

    it('should do nothing when there is no active page', () => {
      service.addPage({});

      expect(() => service.moveRow(0, 1)).not.toThrow();
    });

    it('should reorder rows', () => {
      const [a, b, c] = threeRows();

      service.moveRow(0, 2);

      expect(service.activePage()!.rows.map(r => r.id)).toEqual([b, c, a]);
    });

    it('should do nothing when the index is unchanged', () => {
      threeRows();
      const before = service.activePage()!.rows;

      service.moveRow(1, 1);

      expect(service.activePage()!.rows).toBe(before);
    });
  });

  describe('moveRowUp / moveRowDown', () => {
    function threeRows() {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      return [service.addRow(), service.addRow(), service.addRow()];
    }

    it('should move a row earlier', () => {
      const [a, b, c] = threeRows();

      service.moveRowUp(b);

      expect(service.activePage()!.rows.map(r => r.id)).toEqual([b, a, c]);
    });

    it('should do nothing when the row is already first', () => {
      const [a, , c] = threeRows();
      const before = service.activePage()!.rows;

      service.moveRowUp(a);

      expect(service.activePage()!.rows).toBe(before);
      expect(c).toBeTruthy(); // keep c referenced for symmetry with the other cases
    });

    it('should move a row later', () => {
      const [a, b, c] = threeRows();

      service.moveRowDown(b);

      expect(service.activePage()!.rows.map(r => r.id)).toEqual([a, c, b]);
    });

    it('should do nothing when the row is already last', () => {
      const [, , c] = threeRows();
      const before = service.activePage()!.rows;

      service.moveRowDown(c);

      expect(service.activePage()!.rows).toBe(before);
    });

    it('should ignore an unknown row id for either direction', () => {
      threeRows();
      const before = service.activePage()!.rows;

      service.moveRowUp('missing');
      service.moveRowDown('missing');

      expect(service.activePage()!.rows).toBe(before);
    });
  });

  describe('addFieldToRow', () => {
    it('should return null when there is no active page', () => {
      service.addPage({});

      expect(service.addFieldToRow('missing', 'text', {})).toBeNull();
    });

    it('should return null for an unknown row id', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);

      expect(service.addFieldToRow('missing', 'text', {})).toBeNull();
    });

    it('should append a field to the given row', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      const rowId = service.addRow();

      const fieldId = service.addFieldToRow(rowId, 'text', { label: 'Name' });

      expect(service.activePage()!.rows[0].fields).toEqual([
        expect.objectContaining({
          id: fieldId,
          type: 'text',
          label: 'Name',
          required: false,
        }),
      ]);
    });

    it('should default required to false when not given', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      const rowId = service.addRow();

      service.addFieldToRow(rowId, 'text', { label: 'Name' });

      expect(service.activePage()!.rows[0].fields[0].required).toBe(false);
    });

    it('should respect an explicit required in defaultConfig', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      const rowId = service.addRow();

      service.addFieldToRow(rowId, 'text', { label: 'Name', required: true });

      expect(service.activePage()!.rows[0].fields[0].required).toBe(true);
    });

    it('should append fields in order and generate unique field ids', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      const rowId = service.addRow();

      const a = service.addFieldToRow(rowId, 'text', { label: 'A' });
      const b = service.addFieldToRow(rowId, 'text', { label: 'B' });

      expect(a).not.toBe(b);
      expect(service.activePage()!.rows[0].fields.map(f => f.label)).toEqual([
        'A',
        'B',
      ]);
    });
  });

  describe('removeField', () => {
    it('should do nothing when there is no active page', () => {
      service.addPage({});

      expect(() => service.removeField('r', 'f')).not.toThrow();
    });

    it('should remove the matching field, keeping the row', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      const rowId = service.addRow();
      const a = service.addFieldToRow(rowId, 'text', { label: 'A' })!;
      service.addFieldToRow(rowId, 'text', { label: 'B' });

      service.removeField(rowId, a);

      const [row] = service.activePage()!.rows;
      expect(row.id).toBe(rowId);
      expect(row.fields.map(f => f.label)).toEqual(['B']);
    });

    it('should ignore an unknown field id', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      const rowId = service.addRow();
      service.addFieldToRow(rowId, 'text', { label: 'A' });

      service.removeField(rowId, 'missing');

      expect(service.activePage()!.rows[0].fields).toHaveLength(1);
    });

    it('should ignore an unknown row id', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      const rowId = service.addRow();
      const fieldId = service.addFieldToRow(rowId, 'text', { label: 'A' })!;

      service.removeField('missing', fieldId);

      expect(service.activePage()!.rows[0].fields).toHaveLength(1);
    });
  });

  describe('moveField', () => {
    it('should do nothing when there is no active page', () => {
      service.addPage({});

      expect(() => service.moveField('f', 'r1', 'r2')).not.toThrow();
    });

    it('should do nothing when the field is not found', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);
      const rowId = service.addRow();
      const before = service.activePage()!.rows;

      service.moveField('missing', rowId, rowId);

      expect(service.activePage()!.rows).toBe(before);
    });

    it('should do nothing when the target row is not found', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);
      const rowId = service.addRow();
      const fieldId = service.addFieldToRow(rowId, 'text', { label: 'A' })!;
      const before = service.activePage()!.rows;

      service.moveField(fieldId, rowId, 'missing');

      expect(service.activePage()!.rows).toBe(before);
    });

    it('should move a field to a different row, appended by default', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);
      const sourceRow = service.addRow();
      const targetRow = service.addRow();
      const fieldId = service.addFieldToRow(sourceRow, 'text', {
        label: 'A',
      })!;
      service.addFieldToRow(targetRow, 'text', { label: 'B' });

      service.moveField(fieldId, sourceRow, targetRow);

      const rows = service.activePage()!.rows;
      expect(rows.find(r => r.id === sourceRow)!.fields).toEqual([]);
      expect(
        rows.find(r => r.id === targetRow)!.fields.map(f => f.label),
      ).toEqual(['B', 'A']);
    });

    it('should move a field to a specific index in the target row', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);
      const sourceRow = service.addRow();
      const targetRow = service.addRow();
      const fieldId = service.addFieldToRow(sourceRow, 'text', {
        label: 'Moved',
      })!;
      service.addFieldToRow(targetRow, 'text', { label: 'B' });
      service.addFieldToRow(targetRow, 'text', { label: 'C' });

      service.moveField(fieldId, sourceRow, targetRow, 0);

      expect(
        service
          .activePage()!
          .rows.find(r => r.id === targetRow)!
          .fields.map(f => f.label),
      ).toEqual(['Moved', 'B', 'C']);
    });

    it('should reorder a field within the same row', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      const rowId = service.addRow();
      const a = service.addFieldToRow(rowId, 'text', { label: 'A' })!;
      service.addFieldToRow(rowId, 'text', { label: 'B' });
      service.addFieldToRow(rowId, 'text', { label: 'C' });

      service.moveField(a, rowId, rowId, 2);

      expect(service.activePage()!.rows[0].fields.map(f => f.label)).toEqual([
        'B',
        'C',
        'A',
      ]);
    });

    it('should leave other rows untouched', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);
      const sourceRow = service.addRow();
      const targetRow = service.addRow();
      const otherRow = service.addRow();
      service.addFieldToRow(otherRow, 'text', { label: 'Untouched' });
      const fieldId = service.addFieldToRow(sourceRow, 'text', {
        label: 'A',
      })!;

      service.moveField(fieldId, sourceRow, targetRow);

      expect(
        service
          .activePage()!
          .rows.find(r => r.id === otherRow)!
          .fields.map(f => f.label),
      ).toEqual(['Untouched']);
    });
  });

  describe('selectField / activeField', () => {
    it('should have no active field initially', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);
      const rowId = service.addRow();
      service.addFieldToRow(rowId, 'text', { label: 'A' });

      expect(service.activeField()).toBeNull();
    });

    it('should return the selected field', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);
      const rowId = service.addRow();
      const fieldId = service.addFieldToRow(rowId, 'text', { label: 'A' })!;

      service.selectField(fieldId);

      expect(service.activeField()?.label).toBe('A');
    });

    it('should return null for an unknown id', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);
      const rowId = service.addRow();
      service.addFieldToRow(rowId, 'text', { label: 'A' });

      service.selectField('missing');

      expect(service.activeField()).toBeNull();
    });

    it('should clear the selection when passed null', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);
      const rowId = service.addRow();
      const fieldId = service.addFieldToRow(rowId, 'text', { label: 'A' })!;
      service.selectField(fieldId);

      service.selectField(null);

      expect(service.activeField()).toBeNull();
    });

    it('should become null once the field is removed', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);
      const rowId = service.addRow();
      const fieldId = service.addFieldToRow(rowId, 'text', { label: 'A' })!;
      service.selectField(fieldId);

      service.removeField(rowId, fieldId);

      expect(service.activeField()).toBeNull();
    });

    it('should follow updates to the selected field', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);
      const rowId = service.addRow();
      const fieldId = service.addFieldToRow(rowId, 'text', {
        label: 'Old',
      })!;
      service.selectField(fieldId);

      service.updateField(fieldId, { label: 'New' });

      expect(service.activeField()?.label).toBe('New');
    });
  });

  describe('updateField', () => {
    it('should do nothing when there is no active page', () => {
      service.addPage({});

      expect(() =>
        service.updateField('missing', { label: 'X' }),
      ).not.toThrow();
    });

    it('should merge changes into the matching field', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      const rowId = service.addRow();
      const fieldId = service.addFieldToRow(rowId, 'text', {
        label: 'Old',
        placeholder: 'kept',
      })!;

      service.updateField(fieldId, { label: 'New' });

      expect(service.activePage()!.rows[0].fields[0]).toEqual(
        expect.objectContaining({ label: 'New', placeholder: 'kept' }),
      );
    });

    it('should leave other fields untouched', () => {
      const pageId = service.addPage({ rows: [] });
      service.selectPage(pageId);
      const rowId = service.addRow();
      const a = service.addFieldToRow(rowId, 'text', { label: 'A' })!;
      service.addFieldToRow(rowId, 'text', { label: 'B' });

      service.updateField(a, { label: 'A2' });

      expect(service.activePage()!.rows[0].fields.map(f => f.label)).toEqual([
        'A2',
        'B',
      ]);
    });

    it('should ignore an unknown field id', () => {
      const pageId = service.addPage({});
      service.selectPage(pageId);
      const rowId = service.addRow();
      service.addFieldToRow(rowId, 'text', { label: 'A' });
      const before = service.activePage()!.rows;

      service.updateField('missing', { label: 'X' });

      expect(service.activePage()!.rows).toEqual(before);
    });
  });

  describe('deletePage', () => {
    it('should remove the page', () => {
      const a = service.addPage({ name: 'A' });
      const b = service.addPage({ name: 'B' });

      service.deletePage(a);

      expect(pages().map(p => p.id)).toEqual([b]);
    });

    it('should ignore an unknown id', () => {
      service.addPage({});

      service.deletePage('missing');

      expect(pages()).toHaveLength(1);
    });
  });

  describe('data sources', () => {
    let pageId: string;
    beforeEach(() => {
      pageId = service.addPage({ name: 'P' });
    });
    const sources = () =>
      service.pages().find(p => p.id === pageId)!.dataSources;

    it('should start with none', () => {
      expect(sources()).toEqual([]);
    });

    it('should add an empty one and return its id', () => {
      const id = service.addDataSource(pageId);

      expect(sources()).toEqual([{ id, name: '', endpointId: null }]);
    });

    it('should edit one', () => {
      const id = service.addDataSource(pageId);

      service.updateDataSource(pageId, id, { name: 'acct', endpointId: 'e1' });

      expect(sources()[0]).toEqual({ id, name: 'acct', endpointId: 'e1' });
    });

    it('should remove one', () => {
      const id = service.addDataSource(pageId);
      service.removeDataSource(pageId, id);

      expect(sources()).toEqual([]);
    });

    it('should only change the page it was given', () => {
      const other = service.addPage({ name: 'Other' });

      service.addDataSource(pageId);

      expect(service.pages().find(p => p.id === other)?.dataSources).toEqual(
        [],
      );
    });
  });
});
