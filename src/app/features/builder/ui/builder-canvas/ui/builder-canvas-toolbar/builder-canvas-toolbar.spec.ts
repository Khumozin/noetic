import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PagesService } from '../../../../../../shared/services/pages-service';
import { BuilderCanvasToolbar } from './builder-canvas-toolbar';

describe('BuilderCanvasToolbar', () => {
  let component: BuilderCanvasToolbar;
  let fixture: ComponentFixture<BuilderCanvasToolbar>;
  let pages: PagesService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });

    await TestBed.configureTestingModule({
      imports: [BuilderCanvasToolbar],
    }).compileComponents();

    pages = TestBed.inject(PagesService);
    fixture = TestBed.createComponent(BuilderCanvasToolbar);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const button = (label: string) =>
    el.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;

  async function click(target: HTMLElement) {
    target.click();
    await fixture.whenStable();
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('edit / preview toggle', () => {
    it('should default to editor', () => {
      expect(pages.activeTab()).toBe('editor');
      expect(button('Editor').getAttribute('aria-pressed')).toBe('true');
    });

    it('should switch to preview', async () => {
      await click(button('Preview'));

      expect(pages.activeTab()).toBe('preview');
      expect(button('Preview').getAttribute('aria-pressed')).toBe('true');
      expect(button('Editor').getAttribute('aria-pressed')).toBe('false');
    });

    it('should switch back to editor', async () => {
      await click(button('Preview'));
      await click(button('Editor'));

      expect(pages.activeTab()).toBe('editor');
    });
  });

  describe('viewport toggle', () => {
    it('should default to desktop', () => {
      expect(pages.viewportSize()).toBe('lg');
      expect(button('Desktop').getAttribute('aria-pressed')).toBe('true');
    });

    it('should switch to tablet', async () => {
      await click(button('Tablet'));

      expect(pages.viewportSize()).toBe('md');
    });

    it('should switch to mobile', async () => {
      await click(button('Mobile'));

      expect(pages.viewportSize()).toBe('sm');
    });
  });

  const addRowButton = () =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find(b =>
      b.textContent?.includes('Add Row'),
    );

  describe('Add Row', () => {
    it('should be visible in editor mode and call addRow', async () => {
      const addRow = vi.spyOn(pages, 'addRow');

      expect(addRowButton()).toBeTruthy();
      await click(addRowButton()!);

      expect(addRow).toHaveBeenCalled();
    });

    it('should be hidden in preview mode', async () => {
      await click(button('Preview'));

      expect(addRowButton()).toBeUndefined();
    });
  });

  describe('placeholder actions', () => {
    it('should disable AI assist, Import and Export', () => {
      expect(button('AI assist (coming soon)').disabled).toBe(true);
      expect(button('Import (coming soon)').disabled).toBe(true);
      expect(button('Export (coming soon)').disabled).toBe(true);
    });
  });
});
