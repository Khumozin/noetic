import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HlmDialogService } from '@neotic/helm/dialog';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ApisService } from '../../../shared/services/apis-service';
import { AppExportService } from '../../../shared/services/app-export-service';
import { AngularApp, AppService } from '../../../shared/services/app-service';
import { Breadcrumb } from '../breadcrumb/breadcrumb';
import { ImportDialog } from '../import-dialog/import-dialog';
import { Sidebar } from '../sidebar/sidebar';
import MainLayout from './main-layout';

describe('MainLayout', () => {
  let fixture: ComponentFixture<MainLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MainLayout],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(MainLayout);
    fixture.detectChanges();
  });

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

  it('renders a Preview action', () => {
    const buttons: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    );
    const preview = buttons.find(button =>
      button.textContent?.includes('Preview'),
    );

    expect(preview).toBeTruthy();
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

    it('orders the actions Preview, Export, Import', () => {
      const labels = Array.from<HTMLButtonElement>(
        fixture.nativeElement.querySelectorAll('header button'),
      ).map(b => b.getAttribute('aria-label') ?? b.textContent?.trim());

      expect(labels.slice(-3)).toEqual(['Preview', 'Export app', 'Import app']);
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
        description: '1 credential header value left blank.',
      });
    });

    it('opens the import dialog at the sibling width', () => {
      button('import-app').click();

      expect(open).toHaveBeenCalledExactlyOnceWith(ImportDialog, {
        contentClass: 'sm:min-w-[600px] sm:max-w-[600px] max-h-[80vh]',
      });
    });
  });
});
