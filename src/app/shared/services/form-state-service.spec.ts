import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppService } from './app-service';
import { FormStateService } from './form-state-service';

describe('FormStateService', () => {
  let service: FormStateService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    service = TestBed.inject(FormStateService);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('should start empty', () => {
    expect(service.values()).toEqual({});
    expect(service.errors()).toEqual({});
  });

  it('should store values by name', () => {
    service.set('a', '1');
    service.set('b', '2');

    expect(service.values()).toEqual({ a: '1', b: '2' });
  });

  it('should replace a value', () => {
    service.set('a', '1');
    service.set('a', '2');

    expect(service.values()).toEqual({ a: '2' });
  });

  it('should ignore a value with no name', () => {
    service.set('', 'x');

    expect(service.values()).toEqual({});
  });

  it('should clear a field error when the field changes', () => {
    service.setErrors({ a: 'Required', b: 'Required' });

    service.set('a', 'x');

    expect(service.errors()).toEqual({ b: 'Required' });
  });

  it('should keep the errors of other fields', () => {
    service.setErrors({ b: 'Required' });

    service.set('a', 'x');

    expect(service.errors()).toEqual({ b: 'Required' });
  });

  it('should clear everything', () => {
    service.set('a', '1');
    service.setErrors({ a: 'x' });

    service.clear();

    expect(service.values()).toEqual({});
    expect(service.errors()).toEqual({});
  });

  it('should be cleared when another app is opened', () => {
    const apps = TestBed.inject(AppService);
    TestBed.tick();
    service.set('a', '1');

    apps.createApp('Other');
    TestBed.tick();

    expect(service.values()).toEqual({});
  });

  it('should keep its values while the same app changes', () => {
    const apps = TestBed.inject(AppService);
    TestBed.tick();
    service.set('a', '1');

    apps.updateActiveApp(app => ({ ...app, homePageId: null }));
    TestBed.tick();

    expect(service.values()).toEqual({ a: '1' });
  });
});
