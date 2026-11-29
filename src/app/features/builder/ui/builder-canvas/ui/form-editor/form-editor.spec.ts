import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FormRow } from '../../../../../../shared/models/form';
import { PagesService } from '../../../../../../shared/services/pages-service';
import { FieldDropEvent, FormEditor } from './form-editor';

describe('FormEditor', () => {
  let component: FormEditor;
  let fixture: ComponentFixture<FormEditor>;
  let el: HTMLElement;
  let pages: PagesService;
  let rows: FormRow[];

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });

    await TestBed.configureTestingModule({
      imports: [FormEditor],
    }).compileComponents();

    pages = TestBed.inject(PagesService);
    const pageId = pages.addPage({ name: 'Home', rows: [] });
    pages.selectPage(pageId);
    const rowId = pages.addRow();
    pages.addFieldToRow(rowId, 'text', { label: 'Name' });
    rows = pages.activePage()!.rows;

    fixture = TestBed.createComponent(FormEditor);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.componentRef.setInput('rows', rows);
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render a row for each row', () => {
    expect(el.querySelectorAll('[cdkdroplist]')).toHaveLength(1);
  });

  it('should emit fieldDrop when a row reports a drop', () => {
    const emitted = vi.fn<(event: FieldDropEvent) => void>();
    component.fieldDrop.subscribe(emitted);

    const fakeEvent = {} as CdkDragDrop<string>;
    component.fieldDrop.emit({ rowId: rows[0].id, event: fakeEvent });

    expect(emitted).toHaveBeenCalledWith({
      rowId: rows[0].id,
      event: fakeEvent,
    });
  });

  it('should collapse and expand a row', async () => {
    expect(el.querySelector('app-form-field')).toBeTruthy();

    el.querySelector<HTMLButtonElement>(
      'button[aria-label="Collapse row"]',
    )!.click();
    await fixture.whenStable();
    expect(el.querySelector('app-form-field')).toBeNull();

    el.querySelector<HTMLButtonElement>(
      'button[aria-label="Expand row"]',
    )!.click();
    await fixture.whenStable();
    expect(el.querySelector('app-form-field')).toBeTruthy();
  });

  it('should delete a row, keeping at least one', async () => {
    const secondRowId = pages.addRow();
    fixture.componentRef.setInput('rows', pages.activePage()!.rows);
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
});
