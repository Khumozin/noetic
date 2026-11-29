import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FormRow } from '../../../../../../shared/models/form';
import { FormPreview } from './form-preview';

describe('FormPreview', () => {
  let component: FormPreview;
  let fixture: ComponentFixture<FormPreview>;
  let el: HTMLElement;

  const rows: FormRow[] = [
    {
      id: 'row-1',
      fields: [
        {
          id: 'f1',
          type: 'text',
          label: 'Visible',
          required: false,
          visible: true,
        },
        {
          id: 'f2',
          type: 'text',
          label: 'Hidden',
          required: false,
          visible: false,
        },
      ],
    },
  ];

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });

    await TestBed.configureTestingModule({
      imports: [FormPreview],
    }).compileComponents();

    fixture = TestBed.createComponent(FormPreview);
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

  it('should render only visible fields', () => {
    expect(el.querySelectorAll('app-text-field')).toHaveLength(1);
  });
});
