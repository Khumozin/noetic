import { Component, inject } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { TablesService } from '../../../../shared/services/tables-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import { TableAdvancedSettings } from './table-advanced-settings';

@Component({
  imports: [TableAdvancedSettings],
  template: `
    @if (_tables.activeTable(); as t) {
      <app-table-advanced-settings [table]="t" />
    }
  `,
})
class Host {
  protected readonly _tables = inject(TablesService);
}

describe('TableAdvancedSettings', () => {
  let fixture: ComponentFixture<Host>;
  let el: HTMLElement;
  let tables: TablesService;
  let id: string;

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
      imports: [Host],
    }).compileComponents();
    tables = TestBed.inject(TablesService);
    id = tables.addTable({ name: 'T' });
    tables.selectTable(id);
    fixture = TestBed.createComponent(Host);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  const table = () => tables.tables()[0];
  const cy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy="${name}"]`);
  const byId = (domId: string) => el.querySelector<HTMLElement>(`#${domId}`);
  async function click(target: HTMLElement | null) {
    target!.click();
    await fixture.whenStable();
  }
  async function type(target: HTMLElement | null, value: string) {
    (target as HTMLInputElement).value = value;
    target!.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }
  async function choose(trigger: HTMLElement | null, label: string) {
    await click(trigger);
    await click(
      Array.from(
        document.querySelectorAll<HTMLElement>('hlm-select-item'),
      ).find(i => i.textContent?.trim() === label)!,
    );
  }

  describe('toolbar and footer', () => {
    it.each([
      'columnMenu',
      'pageSizeSelector',
      'rowCount',
      'edgePageButtons',
    ] as const)('should switch %s on and off', async key => {
      await click(
        cy(`setting-${key}`)!.querySelector('input, button') ??
          cy(`setting-${key}`),
      );
      expect(table()[key]).toBe(true);

      await click(
        cy(`setting-${key}`)!.querySelector('input, button') ??
          cy(`setting-${key}`),
      );
      expect(table()[key]).toBe(false);
    });

    it('should offer a row action style and icons only once there are row actions', async () => {
      expect(cy('setting-rowActionStyle')).toBeNull();

      tables.addRowAction(id);
      await fixture.whenStable();

      expect(cy('setting-rowActionStyle')).not.toBeNull();
    });

    it('should switch row actions to a menu', async () => {
      tables.addRowAction(id);
      await fixture.whenStable();

      await choose(byId('table-row-action-style'), 'A ⋯ menu');

      expect(table().rowActionStyle).toBe('menu');
    });

    it('should pick an icon for a row action', async () => {
      tables.addRowAction(id);
      const actionId = table().rowActions[0].id;
      await fixture.whenStable();

      await choose(byId(`row-action-icon-${actionId}`), 'Eye');

      expect(table().rowActions[0].icon).toBe('lucideEye');
    });

    it('should clear a row action icon', async () => {
      tables.addRowAction(id);
      const actionId = table().rowActions[0].id;
      tables.updateRowAction(id, actionId, { icon: 'lucideEye' });
      await fixture.whenStable();

      await choose(byId(`row-action-icon-${actionId}`), 'None');

      expect(table().rowActions[0].icon).toBeUndefined();
    });
  });

  describe('refreshing by itself', () => {
    it('should only be offered for an api table', async () => {
      expect(cy('table-refresh-settings')).toBeNull();

      tables.updateTable(id, { dataSourceType: 'api' });
      await fixture.whenStable();

      expect(cy('table-refresh-settings')).not.toBeNull();
    });

    describe('for an api table', () => {
      beforeEach(async () => {
        tables.updateTable(id, { dataSourceType: 'api' });
        await fixture.whenStable();
      });

      it('should switch refreshing on focus on', async () => {
        await click(
          cy('setting-refreshOnFocus')!.querySelector('input, button') ??
            cy('setting-refreshOnFocus'),
        );

        expect(table().refreshOnFocus).toBe(true);
      });

      it('should save the interval', async () => {
        await type(cy('setting-refreshSeconds'), '30');

        expect(table().refreshSeconds).toBe(30);
      });

      it('should raise an interval below the minimum to it', async () => {
        await type(cy('setting-refreshSeconds'), '1');

        expect(table().refreshSeconds).toBe(5);
      });

      it('should switch refreshing off when the box is emptied', async () => {
        await type(cy('setting-refreshSeconds'), '30');

        await type(cy('setting-refreshSeconds'), '');

        expect(table().refreshSeconds).toBe(0);
      });

      it('should say the minimum', () => {
        expect(cy('table-refresh-settings')!.textContent).toContain(
          'at least 5',
        );
      });
    });
  });

  describe('buttons above the table', () => {
    it('should add, label, link and remove one', async () => {
      const workflows = TestBed.inject(WorkflowsService);
      const wf = workflows.addWorkflow({ name: 'Open dialog' });
      await click(cy('add-toolbar-action'));
      const actionId = table().toolbarActions![0].id;

      await type(cy(`toolbar-action-label-${actionId}`), 'Add New');
      await choose(
        cy(`toolbar-action-workflow-${actionId}`)!.querySelector('button') ??
          cy(`toolbar-action-workflow-${actionId}`),
        'Open dialog',
      );
      await choose(
        cy(`toolbar-action-icon-${actionId}`)!.querySelector('button') ??
          cy(`toolbar-action-icon-${actionId}`),
        'Plus',
      );

      expect(table().toolbarActions![0]).toMatchObject({
        label: 'Add New',
        workflowId: wf,
        icon: 'lucidePlus',
      });

      await click(cy(`remove-toolbar-action-${actionId}`));
      expect(table().toolbarActions).toEqual([]);
    });
  });

  describe('filters', () => {
    beforeEach(async () => {
      tables.addColumn(id);
      tables.updateColumn(id, table().columns[0].id, {
        key: 'status',
        header: 'Status',
      });
      await click(cy('add-filter'));
    });

    it('should add a client filter and name it', async () => {
      const filterId = table().filters![0].id;

      await type(cy(`filter-label-${filterId}`), 'By status');

      expect(table().filters![0]).toMatchObject({
        label: 'By status',
        mode: 'client',
      });
    });

    it('should pick the column it filters', async () => {
      const filterId = table().filters![0].id;

      await choose(
        cy(`filter-column-${filterId}`)!.querySelector('button') ??
          cy(`filter-column-${filterId}`),
        'Status',
      );

      expect(table().filters![0].columnKey).toBe('status');
    });

    it('should switch to the server and ask for the variable', async () => {
      const filterId = table().filters![0].id;
      expect(cy(`filter-param-${filterId}`)).toBeNull();

      await choose(
        cy(`filter-mode-${filterId}`)!.querySelector('button') ??
          cy(`filter-mode-${filterId}`),
        'On the server',
      );
      await type(cy(`filter-param-${filterId}`), 'status');

      expect(table().filters![0]).toMatchObject({
        mode: 'server',
        param: 'status',
      });
      expect(cy('table-filters')!.textContent).toContain('query parameter');
    });

    it('should remove it', async () => {
      await click(cy(`remove-filter-${table().filters![0].id}`));

      expect(table().filters).toEqual([]);
    });
  });

  describe('how values are written', () => {
    let columnId: string;
    beforeEach(async () => {
      tables.addColumn(id);
      columnId = table().columns[0].id;
      await fixture.whenStable();
    });
    const column = () => table().columns[0];

    it('should be hidden until there are columns', async () => {
      expect(cy('column-formats')).not.toBeNull();
      tables.removeColumn(id, columnId);
      await fixture.whenStable();

      expect(cy('column-formats')).toBeNull();
    });

    it('should pick a format and ask for details that fit it', async () => {
      expect(cy(`column-currency-${columnId}`)).toBeNull();

      await choose(
        cy(`column-format-${columnId}`)!.querySelector('button') ??
          cy(`column-format-${columnId}`),
        'Currency',
      );
      await type(cy(`column-currency-${columnId}`), 'zar');
      await type(cy(`column-locale-${columnId}`), 'en-ZA');

      expect(column()).toMatchObject({
        format: 'currency',
        currency: 'ZAR',
        locale: 'en-ZA',
      });
    });

    it('should ask for a date style for dates', async () => {
      await choose(
        cy(`column-format-${columnId}`)!.querySelector('button') ??
          cy(`column-format-${columnId}`),
        'Date',
      );

      await choose(
        cy(`column-date-style-${columnId}`)!.querySelector('button') ??
          cy(`column-date-style-${columnId}`),
        'long',
      );

      expect(column()).toMatchObject({ format: 'date', dateStyle: 'long' });
    });

    it('should switch the copy button on', async () => {
      await click(
        cy(`column-copyable-${columnId}`)!.querySelector('input, button') ??
          cy(`column-copyable-${columnId}`),
      );

      expect(column().copyable).toBe(true);
    });

    describe('badges', () => {
      beforeEach(async () => {
        tables.updateColumn(id, columnId, { type: 'badge' });
        await fixture.whenStable();
      });

      it('should add a value', async () => {
        await type(cy(`badge-new-${columnId}`), 'COMPLETED');
        await click(cy(`add-badge-${columnId}`));

        expect(column().badgeMap).toEqual({ COMPLETED: 'outline' });
      });

      it('should add a value with Enter and clear the box', async () => {
        const box = cy(`badge-new-${columnId}`) as HTMLInputElement;
        box.value = 'FAILED';
        box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        await fixture.whenStable();

        expect(column().badgeMap).toEqual({ FAILED: 'outline' });
        expect(box.value).toBe('');
      });

      it('should not add an empty or repeated value', async () => {
        await click(cy(`add-badge-${columnId}`));
        await type(cy(`badge-new-${columnId}`), 'A');
        await click(cy(`add-badge-${columnId}`));
        await type(cy(`badge-new-${columnId}`), 'A');
        await click(cy(`add-badge-${columnId}`));

        expect(Object.keys(column().badgeMap!)).toEqual(['A']);
      });

      it('should pick a colour and an icon for a value', async () => {
        tables.setBadge(id, columnId, 'COMPLETED', {
          variant: 'outline',
          icon: '',
        });
        await fixture.whenStable();

        await choose(
          cy(`badge-variant-${columnId}-COMPLETED`)!.querySelector('button') ??
            cy(`badge-variant-${columnId}-COMPLETED`),
          'success',
        );
        await choose(
          cy(`badge-icon-${columnId}-COMPLETED`)!.querySelector('button') ??
            cy(`badge-icon-${columnId}-COMPLETED`),
          'Circle Check',
        );

        expect(column().badgeMap).toEqual({ COMPLETED: 'success' });
        expect(column().badgeIcons).toEqual({ COMPLETED: 'lucideCircleCheck' });
      });

      it('should remove a value', async () => {
        tables.setBadge(id, columnId, 'A', { variant: 'success', icon: '' });
        await fixture.whenStable();

        await click(cy(`remove-badge-${columnId}-A`));

        expect(column().badgeMap).toEqual({});
      });

      it('should only show the badge editor for badge columns', async () => {
        tables.updateColumn(id, columnId, { type: 'text' });
        await fixture.whenStable();

        expect(cy('badge-editor')).toBeNull();
      });
    });
  });
});
