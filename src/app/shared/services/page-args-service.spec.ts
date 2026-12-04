import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppService } from './app-service';
import { PageArgsService } from './page-args-service';

describe('PageArgsService', () => {
  let service: PageArgsService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    service = TestBed.inject(PageArgsService);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('should know nothing about a page at first', () => {
    expect(service.variablesFor('p')).toEqual({});
  });

  it('should remember what a page was opened with', () => {
    service.set('p', { 'row.id': '1' });

    expect(service.variablesFor('p')).toEqual({ 'row.id': '1' });
  });

  it('should keep pages apart', () => {
    service.set('a', { x: '1' });
    service.set('b', { x: '2' });

    expect(service.variablesFor('a')).toEqual({ x: '1' });
    expect(service.variablesFor('b')).toEqual({ x: '2' });
  });

  it('should replace what was there', () => {
    service.set('p', { x: '1' });
    service.set('p', { y: '2' });

    expect(service.variablesFor('p')).toEqual({ y: '2' });
  });

  it.each([null, {}])('should forget a page when given %j', value => {
    service.set('p', { x: '1' });

    service.set('p', value);

    expect(service.variablesFor('p')).toEqual({});
  });

  it('should be forgotten when another app is opened', () => {
    TestBed.tick();
    service.set('p', { x: '1' });

    TestBed.inject(AppService).createApp('Other');
    TestBed.tick();

    expect(service.variablesFor('p')).toEqual({});
  });

  it('should be kept while the same app changes', () => {
    TestBed.tick();
    service.set('p', { x: '1' });

    TestBed.inject(AppService).updateActiveApp(a => ({
      ...a,
      homePageId: null,
    }));
    TestBed.tick();

    expect(service.variablesFor('p')).toEqual({ x: '1' });
  });
});
