import { DIALOG_DATA } from '@angular/cdk/dialog';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { AppExportService } from '../../../shared/services/app-export-service';
import { MAX_IMPORT_BYTES } from '../../../shared/services/app-import-service';
import { AppService } from '../../../shared/services/app-service';
import { ImportDialog } from './import-dialog';

describe('ImportDialog', () => {
  let fixture: ComponentFixture<ImportDialog>;
  let el: HTMLElement;
  let close: ReturnType<typeof vi.fn<(result?: unknown) => void>>;
  let apps: AppService;
  let exporter: AppExportService;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    close = vi.fn<(result?: unknown) => void>();

    await TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: DIALOG_DATA, useValue: { close } },
        {
          provide: BrnDialogRef,
          useValue: {
            dialogId: 1,
            registerDescription: () => undefined,
            unregisterDescription: () => undefined,
          },
        },
      ],
    }).compileComponents();

    apps = TestBed.inject(AppService);
    exporter = TestBed.inject(AppExportService);
    fixture = TestBed.createComponent(ImportDialog);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const byCy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy="${name}"]`);
  const confirmButton = () => byCy('import-confirm') as HTMLButtonElement;

  /** Pastes text into the textarea. */
  async function paste(text: string) {
    const area = byCy('import-json') as HTMLTextAreaElement;
    area.value = text;
    area.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  /** Picks a file and waits for the dialog to show what was read. */
  async function choose(file: File | null) {
    const input = byCy('import-file') as HTMLInputElement;
    Object.defineProperty(input, 'files', {
      value: file ? [file] : [],
      configurable: true,
    });
    input.dispatchEvent(new Event('change'));
    if (!file) {
      await fixture.whenStable();
      return;
    }
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(
        (byCy('import-json') as HTMLTextAreaElement).value !== '' ||
          byCy('import-errors'),
      ).toBeTruthy();
    });
  }

  const jsonFile = (text: string, name = 'app.noetic.json') =>
    new File([text], name, { type: 'application/json' });

  const exportText = (overrides: object = {}) => {
    const file = JSON.parse(exporter.serialize(apps.activeApp()));
    return JSON.stringify({ ...file, app: { ...file.app, ...overrides } });
  };

  describe('initial state', () => {
    it('should have the sibling-style title and description', () => {
      expect(el.querySelector('h2')?.textContent).toContain(
        'Import App Configuration',
      );
      expect(el.textContent).toContain('Paste app JSON or upload a .json file');
    });

    it('should show an empty, labelled JSON textarea with a placeholder', () => {
      const area = byCy('import-json') as HTMLTextAreaElement;

      expect(area.value).toBe('');
      expect(area.placeholder).toBe('Paste your app JSON here...');
      expect(area.getAttribute('aria-label')).toBe('App JSON');
    });

    it('should show an Upload File button that opens the hidden file input', () => {
      const input = byCy('import-file') as HTMLInputElement;
      const click = vi.spyOn(input, 'click');

      expect(byCy('import-upload')!.textContent).toContain('Upload File');
      byCy('import-upload')!.click();

      expect(click).toHaveBeenCalledOnce();
      expect(input.accept).toContain('.json');
      expect(input.classList.contains('hidden')).toBe(true);
    });

    it('should show nothing but a disabled Import button', () => {
      expect(byCy('import-errors')).toBeNull();
      expect(byCy('import-preview')).toBeNull();
      expect(byCy('import-file-name')).toBeNull();
      expect(confirmButton().disabled).toBe(true);
    });

    it('should offer a Cancel button', () => {
      const buttons = Array.from(el.querySelectorAll('button'));

      expect(buttons.some(b => b.textContent?.trim() === 'Cancel')).toBe(true);
    });
  });

  describe('pasting JSON', () => {
    it('should validate as you type and enable Import for a valid app', async () => {
      await paste(exportText({ id: 'brand-new' }));

      expect(byCy('import-preview')).not.toBeNull();
      expect(confirmButton().disabled).toBe(false);
    });

    it('should show a red alert and keep Import disabled for invalid JSON', async () => {
      await paste('{ not json');

      expect(byCy('import-errors')!.getAttribute('role')).toBe('alert');
      expect(byCy('import-errors')!.textContent).toContain('valid JSON');
      expect(confirmButton().disabled).toBe(true);
    });

    it('should list several problems when the shape is wrong', async () => {
      await paste(JSON.stringify({ schemaVersion: 1, app: { id: 5 } }));

      const items = byCy('import-errors')!.querySelectorAll('li');
      expect(items.length).toBeGreaterThan(1);
      expect(byCy('import-errors')!.textContent).toContain('app.id');
    });

    it('should accept a bare app object without the export envelope', async () => {
      const bare = JSON.parse(exportText({ id: 'bare' })).app;

      await paste(JSON.stringify(bare));

      expect(byCy('import-preview')).not.toBeNull();
    });

    it('should clear everything when the text is emptied', async () => {
      await paste(exportText({ id: 'brand-new' }));

      await paste('');

      expect(byCy('import-preview')).toBeNull();
      expect(byCy('import-errors')).toBeNull();
      expect(confirmButton().disabled).toBe(true);
    });

    it('should treat whitespace-only text as empty', async () => {
      await paste('   \n  ');

      expect(byCy('import-errors')).toBeNull();
    });

    it('should swap an error for the preview once the text is fixed', async () => {
      await paste('{ nope');
      expect(byCy('import-errors')).not.toBeNull();

      await paste(exportText({ id: 'brand-new' }));

      expect(byCy('import-errors')).toBeNull();
      expect(byCy('import-preview')).not.toBeNull();
    });
  });

  describe('the ready-to-import alert', () => {
    beforeEach(() => paste(exportText({ id: 'brand-new' })));

    it('should name the app, its version and counts', () => {
      const text = byCy('import-preview')!.textContent!.replace(/\s+/g, ' ');

      expect(text).toContain('Ready to import:');
      expect(text).toContain(apps.activeApp().metadata.name);
      expect(text).toContain('v1.0.0');
      expect(text).toContain('1 page,');
      expect(text).toContain('0 routes');
      expect(text).toContain('0 workflows');
    });

    it('should be a polite status, not an assertive alert', () => {
      expect(byCy('import-preview')!.getAttribute('role')).toBe('status');
    });

    it('should hide the decorative icon from assistive tech', () => {
      expect(
        byCy('import-preview')!
          .querySelector('ng-icon')!
          .getAttribute('aria-hidden'),
      ).toBe('true');
    });
  });

  describe('uploading a file', () => {
    it('should load the file into the textarea and show its name', async () => {
      const text = exportText({ id: 'brand-new' });

      await choose(jsonFile(text, 'my-app.json'));

      expect((byCy('import-json') as HTMLTextAreaElement).value).toBe(text);
      expect(byCy('import-file-name')!.textContent).toContain('my-app.json');
      expect(byCy('import-preview')).not.toBeNull();
    });

    it('should clear the file name once the text is edited by hand', async () => {
      await choose(jsonFile(exportText({ id: 'brand-new' })));
      expect(byCy('import-file-name')).not.toBeNull();

      await paste(exportText({ id: 'edited' }));

      expect(byCy('import-file-name')).toBeNull();
    });

    it('should show the problems for a file that is not valid', async () => {
      await choose(jsonFile('not json'));
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(byCy('import-errors')).not.toBeNull();
      });

      expect(confirmButton().disabled).toBe(true);
    });

    it('should refuse an oversized file without reading it', async () => {
      const big = jsonFile('{}');
      Object.defineProperty(big, 'size', { value: MAX_IMPORT_BYTES + 1 });
      const read = vi.spyOn(big, 'text');

      await choose(big);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(byCy('import-errors')).not.toBeNull();
      });

      expect(byCy('import-errors')!.textContent).toContain('too large');
      expect(read).not.toHaveBeenCalled();
    });

    it('should reset the input so the same file can be chosen again', async () => {
      const input = byCy('import-file') as HTMLInputElement;
      const reset = vi.fn();
      Object.defineProperty(input, 'value', {
        get: () => 'C:\\fakepath\\app.json',
        set: reset,
        configurable: true,
      });

      await choose(jsonFile(exportText({ id: 'brand-new' })));
      await vi.waitFor(() => expect(reset).toHaveBeenCalledWith(''));
    });
  });

  describe('a new app', () => {
    beforeEach(() => paste(exportText({ id: 'brand-new' })));

    it('should show a single Import button and no collision prompt', () => {
      expect(confirmButton()).not.toBeNull();
      expect(byCy('import-collision')).toBeNull();
      expect(byCy('import-replace')).toBeNull();
    });

    it('should not import until confirmed', () => {
      expect(apps.apps()).toHaveLength(1);
    });

    it('should import, toast and close on confirm', () => {
      const success = vi.spyOn(toast, 'success');

      confirmButton().click();

      expect(apps.apps()).toHaveLength(2);
      expect(apps.activeApp().id).toBe('brand-new');
      expect(success).toHaveBeenCalledOnce();
      expect(close).toHaveBeenCalledOnce();
    });

    it('should show no reference warning for a clean app', () => {
      expect(byCy('import-issues')).toBeNull();
    });
  });

  describe('an app that already exists here', () => {
    beforeEach(() => paste(exportText()));

    it('should explain the collision and offer replace or copy', () => {
      expect(byCy('import-collision')).not.toBeNull();
      expect(byCy('import-replace')).not.toBeNull();
      expect(byCy('import-copy')).not.toBeNull();
      expect(byCy('import-confirm')).toBeNull();
    });

    it('should overwrite the existing app on Replace', () => {
      byCy('import-replace')!.click();

      expect(apps.apps()).toHaveLength(1);
      expect(close).toHaveBeenCalledOnce();
    });

    it('should keep both apps on Import as copy', () => {
      const originalId = apps.activeApp().id;

      byCy('import-copy')!.click();

      expect(apps.apps()).toHaveLength(2);
      expect(apps.activeApp().id).not.toBe(originalId);
      expect(close).toHaveBeenCalledOnce();
    });
  });

  describe('an app with broken references', () => {
    beforeEach(() =>
      paste(exportText({ id: 'brand-new', homePageId: 'gone' })),
    );

    it('should warn without blocking the import', () => {
      expect(byCy('import-issues')!.textContent).toContain('1 reference');
      expect(byCy('import-issues')!.textContent).toContain('The home page');
      expect(confirmButton().disabled).toBe(false);
    });

    it('should still import the app as it is', () => {
      confirmButton().click();

      expect(apps.activeApp().homePageId).toBe('gone');
    });
  });
});
