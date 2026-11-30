import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import AppRoutesShell from './routes';

@Component({ template: '' })
class DetailStub {}

describe('AppRoutesShell', () => {
  let component: AppRoutesShell;
  let fixture: ComponentFixture<AppRoutesShell>;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });

    await TestBed.configureTestingModule({
      imports: [AppRoutesShell],
      providers: [
        provideRouter([
          { path: 'detail/:id', outlet: 'content', component: DetailStub },
        ]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AppRoutesShell);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
