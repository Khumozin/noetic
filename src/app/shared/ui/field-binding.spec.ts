import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FormField } from '../models/field';
import { FormStateService } from '../services/form-state-service';
import { CheckboxField } from './checkbox-field/checkbox-field';
import { DatePickerField } from './date-picker-field/date-picker-field';
import { OtpField } from './otp-field/otp-field';
import { RadioGroupField } from './radio-group-field/radio-group-field';
import { SwitchField } from './switch-field/switch-field';
import { TextAreaField } from './text-area-field/text-area-field';
import { TextField } from './text-field/text-field';

const field = (overrides: Partial<FormField> = {}): FormField => ({
  id: 'f1',
  type: 'text',
  required: false,
  label: 'Owner name',
  options: [
    { label: 'One', value: 'one' },
    { label: 'Two', value: 'two' },
  ],
  ...overrides,
});

/** Fields write what the user enters into the form state, and show what is there. */
describe('fields bound to the form state', () => {
  let forms: FormStateService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    TestBed.configureTestingModule({
      imports: [
        CheckboxField,
        DatePickerField,
        OtpField,
        RadioGroupField,
        SwitchField,
        TextAreaField,
        TextField,
      ],
    });
    forms = TestBed.inject(FormStateService);
  });

  afterEach(() => vi.unstubAllGlobals());

  async function render<T>(component: Type<T>, f: FormField) {
    const fixture: ComponentFixture<T> = TestBed.createComponent(component);
    fixture.componentRef.setInput('field', f);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  describe.each([
    ['text', TextField, 'input'],
    ['textarea', TextAreaField, 'textarea'],
  ] as const)('%s', (_name, component, selector) => {
    const control = (el: HTMLElement) =>
      el.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;

    it('should store what is typed under the label-derived name', async () => {
      const { fixture, el } = await render(component as Type<unknown>, field());

      control(el).value = 'Ada';
      control(el).dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(forms.values()).toEqual({ ownerName: 'Ada' });
    });

    it('should prefer the Field Name', async () => {
      const { fixture, el } = await render(
        component as Type<unknown>,
        field({ fieldName: 'owner' }),
      );

      control(el).value = 'Ada';
      control(el).dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(forms.values()).toEqual({ owner: 'Ada' });
    });

    it('should show a value that is already there', async () => {
      forms.set('ownerName', 'Bob');
      const { el } = await render(component as Type<unknown>, field());

      expect(control(el).value).toBe('Bob');
    });

    it('should follow later changes', async () => {
      const { fixture, el } = await render(component as Type<unknown>, field());

      forms.set('ownerName', 'Cy');
      await fixture.whenStable();

      expect(control(el).value).toBe('Cy');
    });

    it('should show an empty box when nothing was entered', async () => {
      const { el } = await render(component as Type<unknown>, field());

      expect(control(el).value).toBe('');
    });

    it('should store nothing for a field with no usable name', async () => {
      const { fixture, el } = await render(
        component as Type<unknown>,
        field({ label: '' }),
      );

      control(el).value = 'x';
      control(el).dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(forms.values()).toEqual({});
    });
  });

  describe.each([
    ['checkbox', CheckboxField, 'agree'],
    ['switch', SwitchField, 'on'],
  ] as const)('%s', (_name, component, name) => {
    const input = (el: HTMLElement) => el.querySelector<HTMLElement>('#f1')!;
    const isOn = (el: HTMLElement) =>
      input(el).getAttribute('aria-checked') === 'true';
    const f = () => field({ label: name });

    it('should store true when switched on, false when off', async () => {
      const { fixture, el } = await render(component as Type<unknown>, f());

      input(el).click();
      await fixture.whenStable();
      expect(forms.values()[name]).toBe('true');

      input(el).click();
      await fixture.whenStable();
      expect(forms.values()[name]).toBe('false');
    });

    it('should show a value that is already there', async () => {
      forms.set(name, 'true');
      const { el } = await render(component as Type<unknown>, f());

      expect(isOn(el)).toBe(true);
    });

    it('should be off when nothing was entered', async () => {
      const { el } = await render(component as Type<unknown>, f());

      expect(isOn(el)).toBe(false);
    });
  });

  describe('radio group', () => {
    it('should store the chosen option', async () => {
      const { fixture, el } = await render(
        RadioGroupField,
        field({ type: 'radio' }),
      );

      el.querySelectorAll<HTMLInputElement>('input[type=radio]')[1].click();
      await fixture.whenStable();

      expect(forms.values()).toEqual({ ownerName: 'two' });
    });

    it('should show the chosen option that is already there', async () => {
      forms.set('ownerName', 'one');
      const { el } = await render(RadioGroupField, field({ type: 'radio' }));

      const radios = el.querySelectorAll<HTMLInputElement>('input[type=radio]');
      expect(radios[0].checked).toBe(true);
      expect(radios[1].checked).toBe(false);
    });
  });

  describe('date picker', () => {
    const date = (label = 'Birthday') => field({ type: 'date', label });

    it('should store the pick as a local yyyy-mm-dd date', async () => {
      const { fixture } = await render(DatePickerField, date());
      const component = fixture.componentInstance as unknown as {
        onDate(d: Date | null): void;
      };

      component.onDate(new Date(2026, 0, 5)); // 5 January, local time

      expect(forms.values()).toEqual({ birthday: '2026-01-05' });
    });

    it('should store an empty value when cleared', async () => {
      const { fixture } = await render(DatePickerField, date());
      const component = fixture.componentInstance as unknown as {
        onDate(d: Date | null): void;
      };
      forms.set('birthday', '2026-01-05');

      component.onDate(null);

      expect(forms.values()).toEqual({ birthday: '' });
    });

    it('should pad single-digit months and days', async () => {
      const { fixture } = await render(DatePickerField, date());
      (
        fixture.componentInstance as unknown as { onDate(d: Date): void }
      ).onDate(new Date(2026, 8, 3));

      expect(forms.values()['birthday']).toBe('2026-09-03');
    });
  });

  describe('OTP', () => {
    it('should store the code as it is typed', async () => {
      const { fixture, el } = await render(
        OtpField,
        field({ type: 'otp', label: 'Code', otpLength: 4 }),
      );

      const input = el.querySelector<HTMLInputElement>('input')!;
      input.value = '1234';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await fixture.whenStable();

      expect(forms.values()).toEqual({ code: '1234' });
    });
  });
});
