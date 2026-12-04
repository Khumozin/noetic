import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HlmDialogService } from '@neotic/helm/dialog';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ApisService } from '../../../shared/services/apis-service';
import { AppExportService } from '../../../shared/services/app-export-service';
import { AngularApp, AppService } from '../../../shared/services/app-service';
import { HistoryService } from '../../../shared/services/history-service';
import { NotificationsService } from '../../../shared/services/notifications-service';
import { PagesService } from '../../../shared/services/pages-service';
import { Breadcrumb } from '../breadcrumb/breadcrumb';
import { ImportDialog } from '../import-dialog/import-dialog';
import { Sidebar } from '../sidebar/sidebar';
import MainLayout from './main-layout';

@Component({ template: '' })
class PageStub {}

describe('MainLayout', () => {
  let fixture: ComponentFixture<MainLayout>;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [MainLayout],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(MainLayout);
    fixture.detectChanges();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('renders the sidebar', () => {
    const sidebar = fixture.debugElement.query(
      el => el.componentInstance instanceof Sidebar,
    );

    expect(sidebar).not.toBeNull();
  });

  it('renders the breadcrumb in the header', () => {
    const breadcrumb = fixture.debugElement.query(
      el => el.componentInstance instanceof Breadcrumb,
    );

    expect(breadcrumb).not.toBeNull();
  });

  it('renders a sidebar trigger button', () => {
    const trigger = fixture.nativeElement.querySelector('[hlmSidebarTrigger]');

    expect(trigger).not.toBeNull();
  });

  it('renders a Run action', () => {
    const buttons: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    );
    const run = buttons.find(button => button.textContent?.includes('Run'));

    expect(run).toBeTruthy();
  });

  describe('export and import', () => {
    let open: ReturnType<typeof vi.fn>;
    let download: ReturnType<typeof vi.fn<(app: AngularApp) => void>>;

    beforeEach(() => {
      open = vi.fn();
      download = vi.fn<(app: AngularApp) => void>();
      vi.spyOn(TestBed.inject(HlmDialogService), 'open').mockImplementation(
        open as never,
      );
      vi.spyOn(TestBed.inject(AppExportService), 'download').mockImplementation(
        download,
      );
    });

    afterEach(() => vi.restoreAllMocks());

    const button = (cy: string): HTMLButtonElement =>
      fixture.nativeElement.querySelector(`[data-cy="${cy}"]`);

    it('renders Export and Import as icon buttons with accessible names', () => {
      expect(button('export-app').getAttribute('aria-label')).toBe(
        'Export app',
      );
      expect(button('import-app').getAttribute('aria-label')).toBe(
        'Import app',
      );
      expect(button('export-app').textContent?.trim()).toBe('');
      expect(button('import-app').textContent?.trim()).toBe('');
    });

    it('hides the decorative icons from assistive tech', () => {
      for (const cy of ['export-app', 'import-app']) {
        expect(
          button(cy).querySelector('ng-icon')?.getAttribute('aria-hidden'),
        ).toBe('true');
      }
    });

    it('orders the actions Run, Export, Export for runtime, Import', () => {
      const labels = Array.from<HTMLButtonElement>(
        fixture.nativeElement.querySelectorAll('header button'),
      ).map(b => b.getAttribute('aria-label') ?? b.textContent?.trim());

      expect(labels.slice(-5, -1)).toEqual([
        'Run',
        'Export app',
        'Export for runtime',
        'Import app',
      ]);
    });

    describe('for the runtime', () => {
      let downloadForRuntime: ReturnType<
        typeof vi.fn<(app: AngularApp) => void>
      >;

      beforeEach(() => {
        downloadForRuntime = vi.fn<(app: AngularApp) => void>();
        vi.spyOn(
          TestBed.inject(AppExportService),
          'downloadForRuntime',
        ).mockImplementation(downloadForRuntime);
      });

      it('renders Export for runtime as an icon button with an accessible name', () => {
        expect(button('export-runtime').getAttribute('aria-label')).toBe(
          'Export for runtime',
        );
        expect(button('export-runtime').textContent?.trim()).toBe('');
      });

      it('downloads the app and its config straight away', () => {
        button('export-runtime').click();

        expect(downloadForRuntime).toHaveBeenCalledOnce();
        expect(downloadForRuntime.mock.calls[0][0].id).toBe(
          TestBed.inject(AppService).activeApp().id,
        );
      });

      it('confirms with a toast', () => {
        const success = vi.spyOn(toast, 'success');

        button('export-runtime').click();

        expect(success).toHaveBeenCalledWith(
          'Exported for the runtime',
          expect.objectContaining({
            description: expect.stringContaining('config.json'),
          }),
        );
      });

      it('says how many credentials to fill in', () => {
        const apis = TestBed.inject(ApisService);
        apis.addApi({ name: 'Secure', authScheme: 'bearer' });
        apis.addApi({ name: 'Keyed', authScheme: 'api-key' });
        const success = vi.spyOn(toast, 'success');

        button('export-runtime').click();

        expect(success).toHaveBeenCalledWith(
          'Exported for the runtime',
          expect.objectContaining({
            description: 'Fill in 2 credentials in config.json.',
          }),
        );
      });
    });

    describe('Run', () => {
      it('opens the app, running, in a new tab', () => {
        const opened = vi.fn();
        const win = fixture.nativeElement.ownerDocument.defaultView!;
        vi.spyOn(win, 'open').mockImplementation(opened);
        TestBed.inject(AppService).updateActiveAppMetadata({ slug: 'bank' });

        button('run-app').click();

        expect(opened).toHaveBeenCalledWith('/run/bank', '_blank', 'noopener');
      });
    });

    it('downloads the active app straight away, with no dialog', () => {
      button('export-app').click();

      expect(download).toHaveBeenCalledExactlyOnceWith(
        TestBed.inject(AppService).activeApp(),
      );
      expect(open).not.toHaveBeenCalled();
    });

    it('confirms the export with a toast', () => {
      const success = vi.spyOn(toast, 'success');

      button('export-app').click();

      expect(success).toHaveBeenCalledWith(
        `Exported "${TestBed.inject(AppService).activeApp().metadata.name}"`,
        { description: undefined },
      );
    });

    it('mentions blanked credentials in the toast when there were any', () => {
      TestBed.inject(ApisService).addApi({
        name: 'Secure',
        headers: [{ id: 'h', key: 'Authorization', value: 'Bearer x' }],
      });
      const success = vi.spyOn(toast, 'success');

      button('export-app').click();

      expect(success).toHaveBeenCalledWith(expect.any(String), {
        description: '1 credential left blank.',
      });
    });

    it('opens the import dialog at the sibling width', () => {
      button('import-app').click();

      expect(open).toHaveBeenCalledExactlyOnceWith(ImportDialog, {
        contentClass: 'sm:min-w-[600px] sm:max-w-[600px] max-h-[80vh]',
      });
    });
  });

  describe('landmarks and headings', () => {
    it('has exactly one main landmark (no nested <main>)', () => {
      expect(fixture.nativeElement.querySelectorAll('main')).toHaveLength(1);
    });

    it('has a level-one heading naming the page, hidden visually', () => {
      const h1: HTMLElement = fixture.nativeElement.querySelector('h1');

      expect(fixture.nativeElement.querySelectorAll('h1')).toHaveLength(1);
      expect(h1.classList.contains('sr-only')).toBe(true);
      expect(h1.textContent?.trim()).toBe('Noetic');
    });

    it('names the heading after the current page', async () => {
      TestBed.inject(Router).resetConfig([
        { path: 'things', data: { breadcrumb: 'Things' }, component: PageStub },
      ]);
      await TestBed.inject(Router).navigateByUrl('/things');
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('h1').textContent.trim()).toBe(
        'Things',
      );
    });
  });

  describe('theme', () => {
    it('renders the theme toggle in the header, after Import', () => {
      const labels = Array.from<HTMLButtonElement>(
        fixture.nativeElement.querySelectorAll('header button'),
      ).map(b => b.getAttribute('aria-label') ?? b.textContent?.trim());

      expect(labels.at(-2)).toBe('Import app');
      expect(labels.at(-1)).toBe('Theme: System');
    });
  });

  describe('undo and redo', () => {
    let app: AppService;
    let history: HistoryService;

    beforeEach(() => {
      app = TestBed.inject(AppService);
      history = TestBed.inject(HistoryService);
    });

    afterEach(() => {
      document.body
        .querySelectorAll('[data-test-extra]')
        .forEach(n => n.remove());
    });

    const button = (cy: string): HTMLButtonElement =>
      fixture.nativeElement.querySelector(`[data-cy="${cy}"]`);

    const edit = async () => {
      TestBed.inject(NotificationsService).addNotification({ name: 'N' });
      await fixture.whenStable();
    };

    const press = (
      init: KeyboardEventInit,
      target: EventTarget = document.body,
    ) => {
      const event = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        ...init,
      });
      target.dispatchEvent(event);
      return event;
    };

    describe('buttons', () => {
      it('renders Undo and Redo as labelled icon buttons', () => {
        expect(button('undo-app').getAttribute('aria-label')).toBe('Undo');
        expect(button('redo-app').getAttribute('aria-label')).toBe('Redo');
        expect(button('undo-app').textContent?.trim()).toBe('');
        expect(
          button('undo-app')
            .querySelector('ng-icon')
            ?.getAttribute('aria-hidden'),
        ).toBe('true');
      });

      it('announces the keyboard shortcuts', () => {
        expect(button('undo-app').getAttribute('aria-keyshortcuts')).toContain(
          'Control+Z',
        );
        expect(button('redo-app').getAttribute('aria-keyshortcuts')).toContain(
          'Control+Shift+Z',
        );
      });

      it('sits before Run, Export and Import', () => {
        const labels = Array.from<HTMLButtonElement>(
          fixture.nativeElement.querySelectorAll('header button'),
        ).map(b => b.getAttribute('aria-label') ?? b.textContent?.trim());

        expect(labels.slice(-7, -1)).toEqual([
          'Undo',
          'Redo',
          'Run',
          'Export app',
          'Export for runtime',
          'Import app',
        ]);
      });

      it('starts with both disabled', () => {
        expect(button('undo-app').disabled).toBe(true);
        expect(button('redo-app').disabled).toBe(true);
      });

      it('enables Undo after a change, leaving Redo disabled', async () => {
        await edit();
        fixture.detectChanges();

        expect(button('undo-app').disabled).toBe(false);
        expect(button('redo-app').disabled).toBe(true);
      });

      it('undoes on click and then enables Redo', async () => {
        await edit();
        fixture.detectChanges();

        button('undo-app').click();
        fixture.detectChanges();

        expect(app.activeApp().notifications).toHaveLength(0);
        expect(button('undo-app').disabled).toBe(true);
        expect(button('redo-app').disabled).toBe(false);
      });

      it('redoes on click', async () => {
        await edit();
        button('undo-app').click();
        fixture.detectChanges();

        button('redo-app').click();
        fixture.detectChanges();

        expect(app.activeApp().notifications).toHaveLength(1);
        expect(button('redo-app').disabled).toBe(true);
      });
    });

    describe('keyboard shortcuts', () => {
      beforeEach(edit);

      it('undoes with Ctrl+Z and stops the browser default', () => {
        const event = press({ key: 'z', ctrlKey: true });

        expect(app.activeApp().notifications).toHaveLength(0);
        expect(event.defaultPrevented).toBe(true);
      });

      it('undoes with Cmd+Z', () => {
        press({ key: 'z', metaKey: true });

        expect(app.activeApp().notifications).toHaveLength(0);
      });

      it('treats an upper-case Z the same (Caps Lock)', () => {
        press({ key: 'Z', ctrlKey: true });

        expect(app.activeApp().notifications).toHaveLength(0);
      });

      it('redoes with Ctrl+Shift+Z', () => {
        press({ key: 'z', ctrlKey: true });

        press({ key: 'Z', ctrlKey: true, shiftKey: true });

        expect(app.activeApp().notifications).toHaveLength(1);
      });

      it('redoes with Cmd+Shift+Z', () => {
        press({ key: 'z', metaKey: true });

        press({ key: 'z', metaKey: true, shiftKey: true });

        expect(app.activeApp().notifications).toHaveLength(1);
      });

      it('redoes with Ctrl+Y', () => {
        press({ key: 'z', ctrlKey: true });

        press({ key: 'y', ctrlKey: true });

        expect(app.activeApp().notifications).toHaveLength(1);
      });

      it('ignores Z without Ctrl or Cmd', () => {
        press({ key: 'z' });

        expect(app.activeApp().notifications).toHaveLength(1);
      });

      it('ignores Ctrl+Alt+Z', () => {
        press({ key: 'z', ctrlKey: true, altKey: true });

        expect(app.activeApp().notifications).toHaveLength(1);
      });

      it('ignores Ctrl+Shift+Y', () => {
        press({ key: 'z', ctrlKey: true });

        press({ key: 'y', ctrlKey: true, shiftKey: true });

        expect(app.activeApp().notifications).toHaveLength(0);
      });

      it('ignores unrelated shortcuts', () => {
        const event = press({ key: 's', ctrlKey: true });

        expect(event.defaultPrevented).toBe(false);
        expect(app.activeApp().notifications).toHaveLength(1);
      });

      it('leaves the browser alone when there is nothing to undo', () => {
        press({ key: 'z', ctrlKey: true });

        const event = press({ key: 'z', ctrlKey: true });

        expect(event.defaultPrevented).toBe(false);
      });

      it('leaves the browser alone when there is nothing to redo', () => {
        const event = press({ key: 'y', ctrlKey: true });

        expect(event.defaultPrevented).toBe(false);
        expect(app.activeApp().notifications).toHaveLength(1);
      });

      it.each([
        ['input', () => document.createElement('input')],
        ['textarea', () => document.createElement('textarea')],
        ['select', () => document.createElement('select')],
        [
          'contenteditable',
          () => {
            const div = document.createElement('div');
            div.setAttribute('contenteditable', 'true');
            return div;
          },
        ],
      ])('leaves text undo alone inside a %s', (_name, create) => {
        const field = create();
        field.setAttribute('data-test-extra', '');
        document.body.appendChild(field);

        const event = press({ key: 'z', ctrlKey: true }, field);

        expect(event.defaultPrevented).toBe(false);
        expect(app.activeApp().notifications).toHaveLength(1);
      });

      it('leaves text undo alone inside an element nested in an editable one', () => {
        const wrapper = document.createElement('div');
        wrapper.setAttribute('contenteditable', 'true');
        wrapper.setAttribute('data-test-extra', '');
        const inner = document.createElement('span');
        wrapper.appendChild(inner);
        document.body.appendChild(wrapper);

        press({ key: 'z', ctrlKey: true }, inner);

        expect(app.activeApp().notifications).toHaveLength(1);
      });

      it('does nothing while a dialog is open', () => {
        const dialog = document.createElement('div');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('data-test-extra', '');
        document.body.appendChild(dialog);

        const event = press({ key: 'z', ctrlKey: true });

        expect(event.defaultPrevented).toBe(false);
        expect(app.activeApp().notifications).toHaveLength(1);
      });

      it('respects a handler that already claimed the key', () => {
        const claim = (e: Event) => e.preventDefault();
        window.addEventListener('keydown', claim, { capture: true });

        press({ key: 'z', ctrlKey: true });
        window.removeEventListener('keydown', claim, { capture: true });

        expect(app.activeApp().notifications).toHaveLength(1);
      });

      it('works on a different resource too', async () => {
        TestBed.inject(PagesService).addPage({ name: 'Extra' });
        await fixture.whenStable();

        press({ key: 'z', ctrlKey: true });

        expect(app.activeApp().pages).toHaveLength(1);
        expect(app.activeApp().notifications).toHaveLength(1);
        expect(history.canUndo()).toBe(true);
      });
    });
  });
});
