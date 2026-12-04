import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { APP_ICON_OPTIONS, APP_ICONS } from '../models/app-icons';
import { FormField } from '../models/field';
import { NotificationsService } from '../services/notifications-service';
import { PagesService } from '../services/pages-service';
import { TablesService } from '../services/tables-service';
import { WorkflowsService } from '../services/workflows-service';
import { AppBadge, BADGE_VARIANTS } from './app-badge/app-badge';
import { AppIcon } from './app-icon/app-icon';
import { BadgeField } from './badge-field/badge-field';
import { CardField } from './card-field/card-field';
import { DescriptionListField } from './description-list-field/description-list-field';
import { EmptyStateField } from './empty-state-field/empty-state-field';
import { IconField } from './icon-field/icon-field';
import { SeparatorField } from './separator-field/separator-field';
import { TableField } from './table-field/table-field';

const field = (over: Partial<FormField> = {}): FormField => ({
  id: 'f',
  type: 'card',
  label: 'Title',
  required: false,
  ...over,
});

describe('display blocks', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function render<T>(
    component: Type<T>,
    f: FormField,
    inputs: Record<string, unknown> = {},
  ) {
    const fixture: ComponentFixture<T> = TestBed.createComponent(component);
    fixture.componentRef.setInput('field', f);
    for (const [name, value] of Object.entries(inputs))
      fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  describe('AppIcon', () => {
    it('should draw a known icon, hidden from assistive technology', async () => {
      const { el } = await render(AppIcon as Type<unknown>, field(), {});
      const fixture = TestBed.createComponent(AppIcon);
      fixture.componentRef.setInput('name', 'lucideStar');
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector('ng-icon')).not.toBeNull();
      expect(
        fixture.nativeElement
          .querySelector('ng-icon')
          .getAttribute('aria-hidden'),
      ).toBe('true');
      void el;
    });

    it.each(['', 'lucideNotAnIcon', 'toString', 'constructor'])(
      'should draw nothing for %j',
      async name => {
        const fixture = TestBed.createComponent(AppIcon);
        fixture.componentRef.setInput('name', name);
        await fixture.whenStable();

        expect(fixture.nativeElement.querySelector('ng-icon')).toBeNull();
      },
    );

    it('should offer exactly the icons it can draw', () => {
      expect(APP_ICON_OPTIONS.map(i => i.name).sort()).toEqual(
        Object.keys(APP_ICONS).sort(),
      );
    });

    it('should give every icon a readable label', () => {
      for (const icon of APP_ICON_OPTIONS)
        expect(icon.label).toMatch(/^[A-Z][A-Za-z0-9 ]*$/);
    });
  });

  describe('AppBadge', () => {
    async function badge(variant: string, icon = '') {
      const fixture = TestBed.createComponent(AppBadge);
      fixture.componentRef.setInput('variant', variant);
      fixture.componentRef.setInput('icon', icon);
      await fixture.whenStable();
      return fixture.nativeElement as HTMLElement;
    }

    it.each(BADGE_VARIANTS)('should style the %s variant', async variant => {
      expect((await badge(variant)).className).toContain('rounded-md');
    });

    it('should colour success, warning and destructive differently', async () => {
      expect((await badge('success')).className).toContain('text-success');
      expect((await badge('warning')).className).toContain('text-warning');
      expect((await badge('destructive')).className).toContain(
        'text-destructive',
      );
    });

    it('should fall back to an outline for an unknown variant', async () => {
      expect((await badge('sparkly')).className).toContain('border-border');
    });

    it('should show its icon only when it has one', async () => {
      expect(
        (await badge('default', 'lucideCircleCheck')).querySelector('ng-icon'),
      ).not.toBeNull();
      expect((await badge('default')).querySelector('ng-icon')).toBeNull();
    });
  });

  describe('badge field', () => {
    it('should show its text with its variant and icon', async () => {
      const { el } = await render(
        BadgeField,
        field({
          type: 'badge',
          content: 'Paid',
          badgeVariant: 'success',
          icon: 'lucideCheck',
        }),
      );

      expect(el.textContent).toContain('Paid');
      expect(el.querySelector('app-badge')!.className).toContain(
        'text-success',
      );
      expect(el.querySelector('ng-icon')).not.toBeNull();
    });

    it('should use the label when it has no text', async () => {
      const { el } = await render(
        BadgeField,
        field({ type: 'badge', label: 'Fallback' }),
      );

      expect(el.textContent).toContain('Fallback');
    });
  });

  describe('separator field', () => {
    it('should draw a line', async () => {
      const { el } = await render(SeparatorField, field({ type: 'separator' }));

      expect(el.querySelector('hr')).not.toBeNull();
    });
  });

  describe('card field', () => {
    it('should show title, subtitle and text', async () => {
      const { el } = await render(
        CardField,
        field({ hint: 'Sub', content: 'Body' }),
      );

      expect(el.querySelector('h3')!.textContent).toContain('Title');
      expect(el.textContent).toContain('Sub');
      expect(el.textContent).toContain('Body');
    });

    it('should leave out an empty subtitle and text', async () => {
      const { el } = await render(CardField, field());

      expect(el.querySelectorAll('p')).toHaveLength(0);
    });

    it('should be a labelled section', async () => {
      const { el } = await render(CardField, field());

      expect(el.querySelector('section')).not.toBeNull();
    });
  });

  describe('description list field', () => {
    const items = [
      { label: 'Account ID', value: 'a1' },
      { label: 'Owner', value: 'Ada' },
    ];

    it('should list names with their values as a description list', async () => {
      const { el } = await render(
        DescriptionListField,
        field({ type: 'description-list', options: items }),
      );

      expect(el.querySelectorAll('dt')).toHaveLength(2);
      expect(
        Array.from(el.querySelectorAll('dd')).map(d => d.textContent?.trim()),
      ).toEqual(['a1', 'Ada']);
      expect(el.querySelector('dt')!.textContent).toContain('Account ID');
    });

    it('should show a title when there is one', async () => {
      const { el } = await render(
        DescriptionListField,
        field({ label: 'Account', options: items }),
      );

      expect(el.querySelector('h3')!.textContent).toContain('Account');
    });

    it('should be empty without items', async () => {
      const { el } = await render(DescriptionListField, field({ label: '' }));

      expect(el.querySelectorAll('dt')).toHaveLength(0);
    });
  });

  describe('icon field', () => {
    it('should draw its icon', async () => {
      const { el } = await render(
        IconField,
        field({ type: 'icon', icon: 'lucideStar' }),
      );

      expect(el.querySelector('ng-icon')).not.toBeNull();
    });
  });

  describe('empty state field', () => {
    let pages: PagesService;
    beforeEach(() => {
      pages = TestBed.inject(PagesService);
    });

    const state = (over: Partial<FormField> = {}) =>
      field({
        type: 'empty-state',
        label: 'No notifications',
        content: 'All caught up.',
        icon: 'lucideBell',
        ...over,
      });

    it('should show an icon, a title and text', async () => {
      const { el } = await render(EmptyStateField, state());

      expect(el.querySelector('h3')!.textContent).toContain('No notifications');
      expect(el.textContent).toContain('All caught up.');
      expect(el.querySelector('ng-icon')).not.toBeNull();
    });

    it('should show a button only when it has a label', async () => {
      expect(
        (await render(EmptyStateField, state())).el.querySelector('button'),
      ).toBeNull();
      expect(
        (
          await render(EmptyStateField, state({ actionLabel: 'Refresh' }))
        ).el.querySelector('button')!.textContent,
      ).toContain('Refresh');
    });

    it('should run its workflow when the button is clicked in a running app', async () => {
      const info = vi.spyOn(toast, 'info');
      const toastId = TestBed.inject(NotificationsService).addNotification({
        name: 'N',
        title: 'Refreshed',
      });
      const workflows = TestBed.inject(WorkflowsService);
      const id = workflows.addWorkflow({ name: 'W' });
      workflows.updateStepById(id, workflows.addStep(id, 'show-toast'), {
        toastId,
      });
      pages.activeTab.set('preview');
      const { el } = await render(
        EmptyStateField,
        state({ actionLabel: 'Refresh', onClickWorkflowId: id }),
      );

      el.querySelector<HTMLElement>('[data-cy=empty-state-action]')!.click();

      expect(info).toHaveBeenCalledWith('Refreshed', expect.anything());
    });

    it('should do nothing in the editor', async () => {
      const info = vi.spyOn(toast, 'info');
      pages.activeTab.set('editor');
      const { el } = await render(
        EmptyStateField,
        state({ actionLabel: 'Refresh', onClickWorkflowId: 'w' }),
      );

      el.querySelector<HTMLElement>('[data-cy=empty-state-action]')!.click();

      expect(info).not.toHaveBeenCalled();
    });
  });

  describe('table field', () => {
    it('should show the chosen table', async () => {
      const tables = TestBed.inject(TablesService);
      const id = tables.addTable({
        name: 'People',
        staticData: [{ name: 'Ada' }],
      });
      tables.addColumn(id);
      tables.updateColumn(id, tables.tables()[0].columns[0].id, {
        key: 'name',
        header: 'Name',
      });
      const { el } = await render(
        TableField,
        field({ type: 'table', tableConfigId: id }),
      );

      expect(el.querySelector('app-table-preview')).not.toBeNull();
      expect(el.textContent).toContain('Ada');
    });

    it('should ask for a table when none is chosen', async () => {
      const { el } = await render(TableField, field({ type: 'table' }));

      expect(
        el.querySelector('[data-cy=table-field-empty]')!.textContent,
      ).toContain('Pick a table');
    });

    it('should ask for a table when the chosen one was deleted', async () => {
      const { el } = await render(
        TableField,
        field({ type: 'table', tableConfigId: 'gone' }),
      );

      expect(el.querySelector('[data-cy=table-field-empty]')).not.toBeNull();
    });
  });
});
