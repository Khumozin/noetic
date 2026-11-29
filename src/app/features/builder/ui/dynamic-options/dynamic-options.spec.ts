import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { OptionItem } from '../../../../shared/models/field';
import { DynamicOptions } from './dynamic-options';

describe('DynamicOptions', () => {
  let component: DynamicOptions;
  let fixture: ComponentFixture<DynamicOptions>;
  let el: HTMLElement;

  const options: OptionItem[] = [
    { label: 'Option 1', value: 'option1' },
    { label: 'Option 2', value: 'option2' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DynamicOptions],
    }).compileComponents();

    fixture = TestBed.createComponent(DynamicOptions);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.componentRef.setInput('options', options);
    await fixture.whenStable();
  });

  const labelInputs = () =>
    Array.from(
      el.querySelectorAll<HTMLInputElement>('input[placeholder=Label]'),
    );
  const valueInputs = () =>
    Array.from(
      el.querySelectorAll<HTMLInputElement>('input[placeholder=Value]'),
    );

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render a row per option', () => {
    expect(labelInputs()).toHaveLength(2);
    expect(labelInputs()[0].value).toBe('Option 1');
    expect(valueInputs()[1].value).toBe('option2');
  });

  it('should emit updated options when a label changes', async () => {
    const emitted = vi.fn();
    component.optionsChange.subscribe(emitted);

    labelInputs()[0].value = 'Red';
    labelInputs()[0].dispatchEvent(new Event('input'));

    expect(emitted).toHaveBeenCalledWith([
      { label: 'Red', value: 'option1' },
      { label: 'Option 2', value: 'option2' },
    ]);
  });

  it('should emit updated options when a value changes', async () => {
    const emitted = vi.fn();
    component.optionsChange.subscribe(emitted);

    valueInputs()[0].value = 'red';
    valueInputs()[0].dispatchEvent(new Event('input'));

    expect(emitted).toHaveBeenCalledWith([
      { label: 'Option 1', value: 'red' },
      { label: 'Option 2', value: 'option2' },
    ]);
  });

  it('should emit options with one appended when adding', () => {
    const emitted = vi.fn();
    component.optionsChange.subscribe(emitted);

    Array.from(el.querySelectorAll<HTMLButtonElement>('button'))
      .find(b => b.textContent?.includes('Add option'))!
      .click();

    expect(emitted).toHaveBeenCalledWith([
      ...options,
      { label: 'Option 3', value: 'option3' },
    ]);
  });

  it('should emit options with one removed', () => {
    const emitted = vi.fn();
    component.optionsChange.subscribe(emitted);

    el.querySelector<HTMLButtonElement>(
      'button[aria-label="Remove option 1"]',
    )!.click();

    expect(emitted).toHaveBeenCalledWith([options[1]]);
  });
});
