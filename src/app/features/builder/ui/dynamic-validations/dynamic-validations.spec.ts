import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ValidationRule } from '../../../../shared/models/field';
import { DynamicValidations } from './dynamic-validations';

describe('DynamicValidations', () => {
  let component: DynamicValidations;
  let fixture: ComponentFixture<DynamicValidations>;
  let el: HTMLElement;

  async function setValidations(rules: ValidationRule[]) {
    fixture = TestBed.createComponent(DynamicValidations);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('validations', rules);
    el = fixture.nativeElement;
    await fixture.whenStable();
  }

  beforeEach(async () => {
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
      imports: [DynamicValidations],
    }).compileComponents();
    await setValidations([]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const toggleButton = () =>
    el.querySelector<HTMLButtonElement>(
      'button[aria-label="Add validation rule"], button[aria-label="Cancel"]',
    )!;
  const addButton = () =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find(
      b => b.textContent?.trim() === 'Add',
    )!;
  const onChange = () => {
    const spy = vi.fn();
    fixture.componentInstance.validationsChange.subscribe(spy);
    return spy;
  };

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show an empty state with no rules and the form closed', () => {
    expect(el.textContent).toContain('No validation rules added.');
  });

  it('should list each rule with its preset label', async () => {
    await setValidations([
      { id: '1', type: 'email', message: 'Bad email', enabled: true },
      { id: '2', type: 'saIdNumber', message: 'Bad id', enabled: false },
    ]);

    expect(el.textContent).toContain('Email');
    expect(el.textContent).toContain('SA ID Number');
  });

  it('should label a custom rule as Custom Pattern', async () => {
    await setValidations([
      {
        id: '1',
        type: 'custom',
        pattern: '^x+$',
        message: 'Bad',
        enabled: true,
      },
    ]);

    expect(el.textContent).toContain('Custom Pattern');
    expect(el.textContent).toContain('Pattern: ^x+$');
  });

  describe('add form', () => {
    it('should open and close on toggle', async () => {
      expect(el.querySelector('hlm-select')).toBeNull();

      toggleButton().click();
      await fixture.whenStable();
      expect(el.querySelector('hlm-select')).toBeTruthy();

      toggleButton().click();
      await fixture.whenStable();
      expect(el.querySelector('hlm-select')).toBeNull();
    });

    it('should default the message to the preset default when opened', async () => {
      toggleButton().click();
      await fixture.whenStable();

      const messageInput = el.querySelector<HTMLInputElement>(
        '#new-validation-message',
      )!;
      expect(messageInput.value).toBe('Please enter a valid email address');
    });

    it('should disable Add until a custom rule has a pattern', async () => {
      toggleButton().click();
      await fixture.whenStable();

      el.querySelector<HTMLButtonElement>('#new-validation-type')!.click();
      await fixture.whenStable();
      const customItem = Array.from(
        document.querySelectorAll<HTMLElement>('hlm-select-item'),
      ).find(i => i.textContent?.trim() === 'Custom Pattern')!;
      customItem.click();
      await fixture.whenStable();

      // custom clears the auto-filled message too; set one so only the
      // pattern requirement is under test
      const messageInput = el.querySelector<HTMLInputElement>(
        '#new-validation-message',
      )!;
      messageInput.value = 'Invalid value';
      messageInput.dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(addButton().disabled).toBe(true);

      const patternInput = el.querySelector<HTMLInputElement>(
        '#new-validation-pattern',
      )!;
      patternInput.value = '^abc$';
      patternInput.dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(addButton().disabled).toBe(false);
    });

    it('should add a preset rule with its pattern and default message', async () => {
      const spy = onChange();

      toggleButton().click();
      await fixture.whenStable();
      addButton().click();
      await fixture.whenStable();

      expect(spy).toHaveBeenCalledWith([
        expect.objectContaining({
          type: 'email',
          message: 'Please enter a valid email address',
          pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$',
          enabled: true,
        }),
      ]);
    });

    it('should close the form after adding', async () => {
      toggleButton().click();
      await fixture.whenStable();
      addButton().click();
      await fixture.whenStable();

      expect(el.querySelector('hlm-select')).toBeNull();
    });

    it('should reset to the first preset each time it reopens', async () => {
      toggleButton().click();
      await fixture.whenStable();
      el.querySelector<HTMLButtonElement>('#new-validation-type')!.click();
      await fixture.whenStable();
      const customItem = Array.from(
        document.querySelectorAll<HTMLElement>('hlm-select-item'),
      ).find(i => i.textContent?.trim() === 'Custom Pattern')!;
      customItem.click();
      await fixture.whenStable();
      toggleButton().click(); // cancel
      await fixture.whenStable();

      toggleButton().click(); // reopen
      await fixture.whenStable();

      const messageInput = el.querySelector<HTMLInputElement>(
        '#new-validation-message',
      )!;
      expect(messageInput.value).toBe('Please enter a valid email address');
    });
  });

  describe('existing rules', () => {
    it('should toggle a rule enabled/disabled', async () => {
      await setValidations([
        { id: '1', type: 'email', message: 'Bad', enabled: true },
      ]);
      const spy = onChange();

      el.querySelector<HTMLElement>('[aria-label="Enable Email"]')!.click();
      await fixture.whenStable();

      expect(spy).toHaveBeenCalledWith([
        expect.objectContaining({ id: '1', enabled: false }),
      ]);
    });

    it('should update a rule message', async () => {
      await setValidations([
        { id: '1', type: 'email', message: 'Old', enabled: true },
      ]);
      const spy = onChange();

      const input = el.querySelector<HTMLInputElement>(
        'input[aria-label="Email message"]',
      )!;
      input.value = 'New message';
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(spy).toHaveBeenCalledWith([
        expect.objectContaining({ id: '1', message: 'New message' }),
      ]);
    });

    it('should remove a rule', async () => {
      await setValidations([
        { id: '1', type: 'email', message: 'A', enabled: true },
        { id: '2', type: 'saIdNumber', message: 'B', enabled: true },
      ]);
      const spy = onChange();

      el.querySelector<HTMLButtonElement>(
        'button[aria-label="Remove Email"]',
      )!.click();
      await fixture.whenStable();

      expect(spy).toHaveBeenCalledWith([expect.objectContaining({ id: '2' })]);
    });

    it('should leave other rules untouched when one changes', async () => {
      await setValidations([
        { id: '1', type: 'email', message: 'A', enabled: true },
        { id: '2', type: 'saIdNumber', message: 'B', enabled: true },
      ]);
      const spy = onChange();

      el.querySelector<HTMLElement>('[aria-label="Enable Email"]')!.click();
      await fixture.whenStable();

      const [emitted] = spy.mock.calls[0] as [ValidationRule[]];
      expect(emitted.find(r => r.id === '2')).toEqual(
        expect.objectContaining({ id: '2', message: 'B', enabled: true }),
      );
    });
  });
});
