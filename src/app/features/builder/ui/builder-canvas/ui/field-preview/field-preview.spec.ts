import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField } from '../../../../../../shared/models/field';
import { FieldPreview } from './field-preview';

describe('FieldPreview', () => {
  let component: FieldPreview;
  let fixture: ComponentFixture<FieldPreview>;
  let el: HTMLElement;

  const setField = (field: FormField) => {
    fixture.componentRef.setInput('field', field);
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FieldPreview],
    }).compileComponents();

    fixture = TestBed.createComponent(FieldPreview);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
  });

  it('should create', () => {
    setField({ id: '1', type: 'text', label: 'Name', required: false });
    fixture.detectChanges();

    expect(component).toBeTruthy();
  });

  it('should render the field type component registered for the field', async () => {
    setField({ id: '1', type: 'text', label: 'Name', required: false });
    await fixture.whenStable();

    expect(el.querySelector('app-text-field')).toBeTruthy();
  });

  it('should render a different component for a different field type', async () => {
    setField({ id: '1', type: 'checkbox', label: 'Agree', required: false });
    await fixture.whenStable();

    expect(el.querySelector('app-checkbox-field')).toBeTruthy();
  });

  it('should render nothing for an unknown field type', async () => {
    setField({ id: '1', type: 'not-a-real-type', label: '', required: false });
    await fixture.whenStable();

    expect(el.textContent?.trim()).toBe('');
  });
});
