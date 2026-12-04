import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppService } from './app-service';
import { EnvironmentsService } from './environments-service';

describe('EnvironmentsService', () => {
  let service: EnvironmentsService;
  let apps: AppService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    service = TestBed.inject(EnvironmentsService);
    apps = TestBed.inject(AppService);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('should start with no environment', () => {
    expect(service.environments()).toEqual([]);
    expect(service.activeEnvironment()).toBeNull();
    expect(service.variables()).toEqual({});
  });

  describe('addEnvironment', () => {
    it('should add and activate an environment', () => {
      const id = service.addEnvironment('Dev');

      expect(service.environments().map(e => e.name)).toEqual(['Dev']);
      expect(service.activeEnvironment()?.id).toBe(id);
    });

    it('should name a new one by default', () => {
      service.addEnvironment();

      expect(service.environments()[0].name).toBe('New Environment');
    });

    it('should give the given variables ids', () => {
      service.addEnvironment('Dev', [{ key: 'a', value: '1' }]);

      const [variable] = service.environments()[0].variables;
      expect(variable).toEqual({
        id: expect.any(String),
        key: 'a',
        value: '1',
      });
    });

    it('should make the newest the active one', () => {
      service.addEnvironment('Dev');
      const staging = service.addEnvironment('Staging');

      expect(service.activeEnvironment()?.id).toBe(staging);
      expect(service.environments()).toHaveLength(2);
    });
  });

  describe('variables', () => {
    it('should expose the active environment by name', () => {
      service.addEnvironment('Dev', [
        { key: 'base', value: 'http://dev' },
        { key: 'tenant', value: 'a' },
      ]);

      expect(service.variables()).toEqual({ base: 'http://dev', tenant: 'a' });
    });

    it('should follow the active environment', () => {
      const dev = service.addEnvironment('Dev', [
        { key: 'base', value: 'dev' },
      ]);
      service.addEnvironment('Staging', [{ key: 'base', value: 'staging' }]);
      expect(service.variables()['base']).toBe('staging');

      service.selectEnvironment(dev);

      expect(service.variables()['base']).toBe('dev');
    });

    it('should be empty with no environment selected', () => {
      service.addEnvironment('Dev', [{ key: 'base', value: 'dev' }]);

      service.selectEnvironment(null);

      expect(service.variables()).toEqual({});
    });

    it('should ignore blank names and let a later row win', () => {
      service.addEnvironment('Dev', [
        { key: '  ', value: 'x' },
        { key: 'a', value: '1' },
        { key: 'a', value: '2' },
      ]);

      expect(service.variables()).toEqual({ a: '2' });
    });

    it('should trim names', () => {
      service.addEnvironment('Dev', [{ key: ' a ', value: '1' }]);

      expect(service.variables()).toEqual({ a: '1' });
    });

    it('should treat a stale active id as no environment', () => {
      service.addEnvironment('Dev');
      apps.updateActiveApp(app => ({ ...app, activeEnvironmentId: 'gone' }));

      expect(service.activeEnvironment()).toBeNull();
    });
  });

  it('should rename an environment', () => {
    const id = service.addEnvironment('Dev');

    service.renameEnvironment(id, 'Development');

    expect(service.environments()[0].name).toBe('Development');
  });

  describe('deleteEnvironment', () => {
    it('should delete it and deselect it when it was active', () => {
      const id = service.addEnvironment('Dev');

      service.deleteEnvironment(id);

      expect(service.environments()).toEqual([]);
      expect(service.activeEnvironment()).toBeNull();
    });

    it('should keep the active one when another is deleted', () => {
      const dev = service.addEnvironment('Dev');
      const staging = service.addEnvironment('Staging');

      service.deleteEnvironment(dev);

      expect(service.activeEnvironment()?.id).toBe(staging);
    });
  });

  describe('variables of an environment', () => {
    it('should add, edit and remove one', () => {
      const env = service.addEnvironment('Dev');

      service.addVariable(env);
      const id = service.environments()[0].variables[0].id;
      service.updateVariable(env, id, { key: 'a', value: '1' });
      expect(service.variables()).toEqual({ a: '1' });

      service.removeVariable(env, id);
      expect(service.environments()[0].variables).toEqual([]);
    });

    it('should only touch the environment it was given', () => {
      const dev = service.addEnvironment('Dev', [{ key: 'a', value: '1' }]);
      const staging = service.addEnvironment('Staging', [
        { key: 'a', value: '2' },
      ]);
      const id = service.environments()[0].variables[0].id;

      service.updateVariable(dev, id, { value: 'changed' });

      expect(
        service.environments().find(e => e.id === staging)?.variables[0].value,
      ).toBe('2');
    });
  });

  it('should undo and redo along with the rest of the app', () => {
    service.addEnvironment('Dev');

    apps.undo();
    expect(service.environments()).toEqual([]);

    apps.redo();
    expect(service.environments()).toHaveLength(1);
  });
});
