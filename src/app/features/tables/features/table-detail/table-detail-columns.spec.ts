import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { TablesService } from '../../../../shared/services/tables-service';
import TableDetail from './table-detail';

/** The per-column settings added for hidden, width, filter and link columns. */
describe('TableDetail column settings', () => {
  let fixture: ComponentFixture<TableDetail>;
  let service: TablesService;
  let el: HTMLElement;
  let tableId: string;
  let columnId: string;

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
      imports: [TableDetail],
    }).compileComponents();

    service = TestBed.inject(TablesService);
    tableId = service.addTable({ name: 'Users' });
    service.selectTable(tableId);
    service.addColumn(tableId);
    columnId = service.tables()[0].columns[0].id;

    fixture = TestBed.createComponent(TableDetail);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    document
      .querySelectorAll('.cdk-overlay-container *')
      .forEach(n => n.remove());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const column = () => service.tables()[0].columns[0];
  const byCy = (name: string) =>
    el.querySelector<HTMLInputElement>(`[data-cy="${name}"]`);
  const byId = (id: string) => el.querySelector<HTMLElement>(`#${id}`);

  async function type(target: HTMLInputElement, value: string) {
    target.value = value;
    target.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  describe('a new column', () => {
    it('should start visible, unfiltered, auto-width and without a link template', () => {
      expect(column()).toMatchObject({
        hidden: false,
        filterable: false,
        width: '',
        linkTemplate: '',
      });
    });
  });

  describe('width', () => {
    it('should show an input labelled with the column number', () => {
      const input = byCy(`column-width-${columnId}`)!;

      expect(input.getAttribute('aria-label')).toBe('Width of column 1');
      expect(input.placeholder).toContain('120px');
      expect(input.value).toBe('');
    });

    it('should store what is typed straight away', async () => {
      await type(byCy(`column-width-${columnId}`)!, '120px');

      expect(column().width).toBe('120px');
    });

    it('should show a saved width', async () => {
      service.updateColumn(tableId, columnId, { width: '30%' });
      await fixture.whenStable();

      expect(byCy(`column-width-${columnId}`)!.value).toBe('30%');
    });
  });

  describe('hidden and filterable', () => {
    it('should offer labelled checkboxes for both', () => {
      expect(byId(`column-hidden-${columnId}`)).not.toBeNull();
      expect(byId(`column-filterable-${columnId}`)).not.toBeNull();
      expect(
        el.querySelector(`label[for="column-hidden-${columnId}"]`)?.textContent,
      ).toContain('Hidden');
      expect(
        el.querySelector(`label[for="column-filterable-${columnId}"]`)
          ?.textContent,
      ).toContain('Filterable');
    });

    it('should reflect saved values', async () => {
      service.updateColumn(tableId, columnId, {
        hidden: true,
        filterable: true,
      });
      await fixture.whenStable();

      const state = (id: string) =>
        el
          .querySelector(`#${id}`)
          ?.closest('hlm-checkbox')
          ?.getAttribute('data-state') ??
        el.querySelector(`#${id}`)?.getAttribute('aria-checked');
      expect([
        state(`column-hidden-${columnId}`),
        state(`column-filterable-${columnId}`),
      ]).toEqual(
        expect.arrayContaining([expect.stringMatching(/checked|true/)]),
      );
    });

    it('should toggle hidden', async () => {
      byId(`column-hidden-${columnId}`)!.click();
      await fixture.whenStable();

      expect(column().hidden).toBe(true);

      byId(`column-hidden-${columnId}`)!.click();
      await fixture.whenStable();

      expect(column().hidden).toBe(false);
    });

    it('should toggle filterable', async () => {
      byId(`column-filterable-${columnId}`)!.click();
      await fixture.whenStable();

      expect(column().filterable).toBe(true);
    });

    it('should leave the other settings alone when toggling one', async () => {
      service.updateColumn(tableId, columnId, { sortable: true, width: '90' });
      await fixture.whenStable();

      byId(`column-hidden-${columnId}`)!.click();
      await fixture.whenStable();

      expect(column()).toMatchObject({
        sortable: true,
        width: '90',
        hidden: true,
      });
    });
  });

  describe('link template', () => {
    it('should be absent for a column that is not a link', () => {
      expect(byCy(`column-link-template-${columnId}`)).toBeNull();
    });

    it('should appear once the column is a link column', async () => {
      service.updateColumn(tableId, columnId, { type: 'link' });
      await fixture.whenStable();

      expect(byCy(`column-link-template-${columnId}`)).not.toBeNull();
    });

    it('should go away again when the type changes back', async () => {
      service.updateColumn(tableId, columnId, { type: 'link' });
      await fixture.whenStable();

      service.updateColumn(tableId, columnId, { type: 'text' });
      await fixture.whenStable();

      expect(byCy(`column-link-template-${columnId}`)).toBeNull();
    });

    it('should keep a typed template when the type is switched away and back', async () => {
      service.updateColumn(tableId, columnId, {
        type: 'link',
        linkTemplate: '/u/{{id}}',
      });
      await fixture.whenStable();
      service.updateColumn(tableId, columnId, { type: 'text' });
      service.updateColumn(tableId, columnId, { type: 'link' });
      await fixture.whenStable();

      expect(byCy(`column-link-template-${columnId}`)!.value).toBe('/u/{{id}}');
    });

    it('should store what is typed straight away', async () => {
      service.updateColumn(tableId, columnId, { type: 'link' });
      await fixture.whenStable();

      await type(
        byCy(`column-link-template-${columnId}`)!,
        'https://e.com/{{id}}',
      );

      expect(column().linkTemplate).toBe('https://e.com/{{id}}');
    });

    it('should be labelled and described by a hint explaining the syntax', async () => {
      service.updateColumn(tableId, columnId, { type: 'link' });
      await fixture.whenStable();

      const input = byCy(`column-link-template-${columnId}`)!;
      const hint = el.querySelector(
        `#${input.getAttribute('aria-describedby')}`,
      );

      expect(input.getAttribute('aria-label')).toBe(
        'Link template of column 1',
      );
      expect(hint?.textContent).toContain('{{key}}');
      expect(hint?.textContent).toContain("cell's own value");
    });

    it('should offer Link in the column type menu', async () => {
      byId(`column-type-${columnId}`)!.click();
      await fixture.whenStable();

      const labels = Array.from(
        document.querySelectorAll('hlm-select-item'),
      ).map(i => i.textContent?.trim());
      expect(labels).toContain('Link');
    });

    it('should switch the column to link from that menu', async () => {
      byId(`column-type-${columnId}`)!.click();
      await fixture.whenStable();

      Array.from(document.querySelectorAll<HTMLElement>('hlm-select-item'))
        .find(i => i.textContent?.trim() === 'Link')!
        .click();
      await fixture.whenStable();

      expect(column().type).toBe('link');
      expect(byCy(`column-link-template-${columnId}`)).not.toBeNull();
    });
  });

  describe('the live preview', () => {
    it('should drop a hidden column from the preview', async () => {
      service.updateColumn(tableId, columnId, {
        key: 'name',
        header: 'Visible Header',
      });
      await fixture.whenStable();
      expect(el.querySelector('app-table-preview')?.textContent).toContain(
        'Visible Header',
      );

      service.updateColumn(tableId, columnId, { hidden: true });
      await fixture.whenStable();

      expect(el.querySelector('app-table-preview')?.textContent).not.toContain(
        'Visible Header',
      );
    });
  });
});
