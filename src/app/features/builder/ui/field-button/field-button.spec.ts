import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FieldTypesService } from '../../../../shared/services/field-types-service';
import { FieldButton } from './field-button';

describe('FieldButton', () => {
  let component: FieldButton;
  let fixture: ComponentFixture<FieldButton>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FieldButton],
    }).compileComponents();

    fixture = TestBed.createComponent(FieldButton);
    component = fixture.componentInstance;
    const fieldTypesService = TestBed.inject(FieldTypesService);
    fixture.componentRef.setInput(
      'field',
      fieldTypesService.getFieldType('text'),
    );
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
