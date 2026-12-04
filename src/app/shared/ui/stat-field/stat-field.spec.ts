import { TestBed } from '@angular/core/testing';
import { FormField } from '../../models/field';
import { StatField } from './stat-field';

describe('StatField', () => {
  const field = (over: Partial<FormField> = {}): FormField => ({
    id: 's',
    type: 'stat',
    label: 'Current Balance',
    content: '1250.5',
    numberFormat: 'currency',
    currency: 'ZAR',
    locale: 'en-ZA',
    required: false,
    ...over,
  });

  function render(f: FormField) {
    const fixture = TestBed.createComponent(StatField);
    fixture.componentRef.setInput('field', f);
    TestBed.tick();
    return fixture.nativeElement as HTMLElement;
  }

  it('should show its name and the figure in the chosen currency', () => {
    const el = render(field());

    expect(el.textContent).toContain('Current Balance');
    expect(el.querySelector('[data-cy=number-final]')!.textContent).toBe(
      new Intl.NumberFormat('en-ZA', {
        style: 'currency',
        currency: 'ZAR',
      }).format(1250.5),
    );
  });

  it('should write a plain number as it is', () => {
    expect(
      render(
        field({ numberFormat: 'none', locale: 'en-US', content: '1234' }),
      ).querySelector('[data-cy=number-final]')!.textContent,
    ).toBe('1,234');
  });

  it('should write a percentage', () => {
    expect(
      render(
        field({ numberFormat: 'percent', locale: 'en-US', content: '0.5' }),
      ).querySelector('[data-cy=number-final]')!.textContent,
    ).toBe('50%');
  });

  it('should show text that is not a number (data still loading) as it is', () => {
    const el = render(field({ content: '${account.balance}' }));

    expect(el.textContent).toContain('${account.balance}');
    expect(el.querySelector('app-animated-number')).toBeNull();
  });

  it('should show nothing special for empty text', () => {
    expect(
      render(field({ content: '' })).querySelector('app-animated-number'),
    ).toBeNull();
  });

  it('should animate unless switched off', () => {
    const el = render(field());

    expect(el.querySelector('[data-cy=number-shown]')).not.toBeNull();
  });
});
