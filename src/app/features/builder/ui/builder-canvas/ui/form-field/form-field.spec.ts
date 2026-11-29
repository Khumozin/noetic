import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PagesService } from '../../../../../../shared/services/pages-service';
import { FormFieldItem } from './form-field';

describe('FormFieldItem', () => {
  let component: FormFieldItem;
  let fixture: ComponentFixture<FormFieldItem>;
  let pages: PagesService;
  let el: HTMLElement;
  let pageId: string;
  let rowId: string;
  let fieldId: string;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });

    await TestBed.configureTestingModule({
      imports: [FormFieldItem],
    }).compileComponents();

    pages = TestBed.inject(PagesService);
    pageId = pages.addPage({ name: 'Home', rows: [] });
    pages.selectPage(pageId);
    rowId = pages.addRow();
    fieldId = pages.addFieldToRow(rowId, 'text', { label: 'Name' })!;

    fixture = TestBed.createComponent(FormFieldItem);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.componentRef.setInput('rowId', rowId);
    fixture.componentRef.setInput(
      'field',
      pages.activePage()!.rows[0].fields[0],
    );
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should be focusable and selectable', async () => {
    expect(el.getAttribute('tabindex')).toBe('0');

    el.click();
    await fixture.whenStable();

    expect(pages.activeField()?.id).toBe(fieldId);
    expect(el.getAttribute('aria-current')).toBe('true');
  });

  it('should remove the field without selecting it', async () => {
    const remove = el.querySelector<HTMLButtonElement>(
      'button[aria-label^="Remove"]',
    )!;
    remove.click();
    await fixture.whenStable();

    expect(pages.activePage()?.rows[0].fields).toHaveLength(0);
    expect(pages.activeField()).toBeNull();
  });
});
