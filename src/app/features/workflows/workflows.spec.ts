import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import Workflows from './workflows';

describe('Workflows', () => {
  let component: Workflows;
  let fixture: ComponentFixture<Workflows>;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });

    await TestBed.configureTestingModule({
      imports: [Workflows],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Workflows);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should lay out the list, the canvas and the step settings', () => {
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('aside router-outlet')).not.toBeNull();
    expect(el.querySelector('app-workflow-canvas')).not.toBeNull();
    expect(el.querySelector('app-step-settings')).not.toBeNull();
  });
});
