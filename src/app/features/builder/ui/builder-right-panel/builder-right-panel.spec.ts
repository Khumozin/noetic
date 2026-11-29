import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FieldTypesService } from '../../../../shared/services/field-types-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { BuilderRightPanel } from './builder-right-panel';

describe('BuilderRightPanel', () => {
  let component: BuilderRightPanel;
  let fixture: ComponentFixture<BuilderRightPanel>;
  let pages: PagesService;
  let fieldTypes: FieldTypesService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    // the select's overlay panel needs these, which jsdom doesn't implement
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
      imports: [BuilderRightPanel],
    }).compileComponents();

    pages = TestBed.inject(PagesService);
    fieldTypes = TestBed.inject(FieldTypesService);
    fixture = TestBed.createComponent(BuilderRightPanel);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function selectTextField(overrides: Record<string, unknown> = {}): string {
    const pageId = pages.addPage({});
    pages.selectPage(pageId);
    const rowId = pages.addRow();
    const fieldId = pages.addFieldToRow(rowId, 'text', {
      ...(fieldTypes.getFieldType('text')!.defaultConfig as object),
      ...overrides,
    })!;
    pages.selectField(fieldId);
    return fieldId;
  }

  const input = (key: string) =>
    el.querySelector<HTMLInputElement>(`#setting-${key}`)!;

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show an empty state when no field is selected', () => {
    expect(el.textContent).toContain(
      'Select a field on the canvas to edit its settings.',
    );
  });

  describe('with a field selected', () => {
    beforeEach(async () => {
      selectTextField({ label: 'Name', placeholder: '' });
      await fixture.whenStable();
    });

    it('should render a heading per settings group', () => {
      const groups = fieldTypes.getFieldType('text')!.settingsConfig;
      const headings = Array.from(el.querySelectorAll('h3')).map(h =>
        h.textContent?.trim(),
      );

      expect(headings).toEqual(groups.map(g => g.label));
    });

    it('should populate a text setting with the field value', () => {
      expect(input('placeholder').value).toBe('');
    });

    it('should update the field when a text setting changes', async () => {
      input('placeholder').value = 'Jane Doe';
      input('placeholder').dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(pages.activeField()?.placeholder).toBe('Jane Doe');
    });

    it('should update the field when a select setting changes', async () => {
      const trigger =
        el.querySelector<HTMLButtonElement>('#setting-inputType')!;
      trigger.click();
      await fixture.whenStable();

      const item = Array.from(
        document.querySelectorAll<HTMLElement>('hlm-select-item'),
      ).find(i => i.textContent?.trim() === 'Email')!;
      item.click();
      await fixture.whenStable();

      expect(pages.activeField()?.inputType).toBe('email');
    });

    it('should update the field when a toggle setting changes', async () => {
      const yesButton = Array.from(
        el.querySelectorAll<HTMLButtonElement>(
          '#setting-required [hlmToggleGroupItem]',
        ),
      ).find(b => b.getAttribute('aria-label') === 'yes')!;

      yesButton.click();
      await fixture.whenStable();

      expect(pages.activeField()?.required).toBe(true);
    });

    it('should embed the validation rules editor', () => {
      expect(el.querySelector('app-dynamic-validations')).toBeTruthy();
      expect(el.textContent).toContain('No validation rules added.');
    });

    it('should update the field when a validation rule is added', async () => {
      el.querySelector<HTMLButtonElement>(
        'button[aria-label="Add validation rule"]',
      )!.click();
      await fixture.whenStable();

      Array.from(el.querySelectorAll<HTMLButtonElement>('button'))
        .find(b => b.textContent?.trim() === 'Add')!
        .click();
      await fixture.whenStable();

      expect(pages.activeField()?.validations).toHaveLength(1);
    });

    it('should clear when the field is removed', async () => {
      pages.selectField(null);
      await fixture.whenStable();

      expect(el.textContent).toContain(
        'Select a field on the canvas to edit its settings.',
      );
    });
  });

  describe('dynamic-options', () => {
    let fieldId: string;

    function optionRows(): HTMLElement[] {
      return Array.from(
        el.querySelectorAll<HTMLInputElement>('input[placeholder=Label]'),
      ).map(input => input.parentElement!);
    }

    const labelInput = (row: HTMLElement) =>
      row.querySelector<HTMLInputElement>('input[placeholder=Label]')!;
    const valueInput = (row: HTMLElement) =>
      row.querySelector<HTMLInputElement>('input[placeholder=Value]')!;

    beforeEach(async () => {
      const pageId = pages.addPage({});
      pages.selectPage(pageId);
      fieldId = pages.addFieldToRow(
        pages.addRow(),
        'select',
        fieldTypes.getFieldType('select')!.defaultConfig as object,
      )!;
      pages.selectField(fieldId);
      await fixture.whenStable();
    });

    it("should list the field's current options", () => {
      const rows = optionRows();

      expect(rows).toHaveLength(3);
      expect(labelInput(rows[0]).value).toBe('Option 1');
      expect(valueInput(rows[0]).value).toBe('option1');
    });

    it("should update an option's label", async () => {
      const row = optionRows()[0];
      labelInput(row).value = 'Red';
      labelInput(row).dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(pages.activeField()?.options?.[0]).toEqual({
        label: 'Red',
        value: 'option1',
      });
    });

    it("should update an option's value", async () => {
      const row = optionRows()[0];
      valueInput(row).value = 'red';
      valueInput(row).dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(pages.activeField()?.options?.[0]).toEqual({
        label: 'Option 1',
        value: 'red',
      });
    });

    it('should leave other options untouched', async () => {
      const row = optionRows()[0];
      labelInput(row).value = 'Red';
      labelInput(row).dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(pages.activeField()?.options?.[1]).toEqual({
        label: 'Option 2',
        value: 'option2',
      });
    });

    it('should add a new option', async () => {
      const addButton = Array.from(
        el.querySelectorAll<HTMLButtonElement>('button'),
      ).find(b => b.textContent?.includes('Add option'))!;

      addButton.click();
      await fixture.whenStable();

      expect(pages.activeField()?.options).toHaveLength(4);
      expect(pages.activeField()?.options?.[3]).toEqual({
        label: 'Option 4',
        value: 'option4',
      });
    });

    it('should remove an option', async () => {
      const row = optionRows()[0];
      row
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Remove option 1"]',
        )!
        .click();
      await fixture.whenStable();

      expect(pages.activeField()?.options).toEqual([
        { value: 'option2', label: 'Option 2' },
        { value: 'option3', label: 'Option 3' },
      ]);
    });
  });

  describe("the field's id setting", () => {
    // HTML_ATTRIBUTES_SETTINGS offers an 'id' setting for button fields;
    // writing it must never touch the field's own canvas identity
    it('should be ignored rather than overwriting the canvas field id', async () => {
      const pageId = pages.addPage({});
      pages.selectPage(pageId);
      const fieldId = pages.addFieldToRow(
        pages.addRow(),
        'button',
        fieldTypes.getFieldType('button')!.defaultConfig as object,
      )!;
      pages.selectField(fieldId);
      await fixture.whenStable();

      const idInput = input('id');
      idInput.value = 'my-custom-id';
      idInput.dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(pages.activeField()?.id).toBe(fieldId);
    });
  });
});
