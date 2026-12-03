import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppExportService } from './app-export-service';
import { AppImportService, MAX_IMPORT_BYTES } from './app-import-service';
import { AppService } from './app-service';
import { WorkflowsService } from './workflows-service';

describe('AppImportService', () => {
  let service: AppImportService;
  let apps: AppService;
  let exporter: AppExportService;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    service = TestBed.inject(AppImportService);
    apps = TestBed.inject(AppService);
    exporter = TestBed.inject(AppExportService);
  });

  afterEach(() => vi.unstubAllGlobals());

  const failure = (text: string) => {
    const result = service.parse(text);
    if (result.ok) throw new Error('expected the parse to fail');
    return result.errors;
  };

  const success = (text: string) => {
    const result = service.parse(text);
    if (!result.ok) throw new Error(result.errors.join('; '));
    return result;
  };

  const exportOf = (overrides: object = {}) =>
    JSON.stringify({
      schemaVersion: 1,
      app: {
        ...JSON.parse(exporter.serialize(apps.activeApp())).app,
        ...overrides,
      },
    });

  describe('rejecting bad files', () => {
    it('should reject text that is not JSON', () => {
      expect(failure('not json {')).toEqual(["This file isn't valid JSON."]);
    });

    it.each(['123', 'null', '"text"', '[]'])(
      'should reject JSON that is not an export envelope (%s)',
      text => {
        expect(failure(text)[0]).toContain("doesn't look like a Noetic app");
      },
    );

    it('should reject an object without a schemaVersion', () => {
      expect(failure('{"app":{}}')[0]).toContain('no schemaVersion');
    });

    it('should reject a file from a newer format and say so', () => {
      const errors = failure('{"schemaVersion":2,"app":{}}');

      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain('newer version');
      expect(errors[0]).toContain('format 2');
    });

    it.each([0, -1, 1.5, '1'])(
      'should reject an invalid schemaVersion (%s)',
      version => {
        const result = service.parse(
          JSON.stringify({ schemaVersion: version, app: {} }),
        );

        expect(result.ok).toBe(false);
      },
    );

    it('should name the field when the app shape is wrong', () => {
      const errors = failure(
        JSON.stringify({ schemaVersion: 1, app: { id: 5 } }),
      );

      expect(errors.some(e => e.startsWith('app.id'))).toBe(true);
      expect(errors.some(e => e.startsWith('app.metadata'))).toBe(true);
    });

    it('should cap the reported problems and count the rest', () => {
      const base = JSON.parse(exporter.serialize(apps.activeApp())).app;
      const errors = failure(
        JSON.stringify({
          schemaVersion: 1,
          app: { ...base, pages: Array.from({ length: 12 }, () => ({})) },
        }),
      );

      expect(errors).toHaveLength(11);
      expect(errors[10]).toMatch(/^…and \d+ more problems\.$/);
    });

    it('should reject a file that is too large without parsing it', () => {
      const errors = failure('x'.repeat(MAX_IMPORT_BYTES + 1));

      expect(errors).toEqual(['This file is too large to import.']);
    });

    it('should not change any state when a file is rejected', () => {
      const before = JSON.stringify(apps.apps());

      service.parse('garbage');

      expect(JSON.stringify(apps.apps())).toBe(before);
    });
  });

  describe('a bare app object (no export envelope)', () => {
    const bareApp = (overrides: object = {}) =>
      JSON.stringify({
        ...JSON.parse(exporter.serialize(apps.activeApp())).app,
        ...overrides,
      });

    it('should be read as the current format', () => {
      const result = success(bareApp({ id: 'pasted' }));

      expect(result.app.id).toBe('pasted');
      expect(result.collision).toBe(false);
    });

    it('should still be validated like an enveloped app', () => {
      const errors = failure(bareApp({ metadata: { name: 5 } }));

      expect(errors.some(e => e.startsWith('app.metadata'))).toBe(true);
    });

    it('should reject an object that is neither an export nor an app', () => {
      expect(failure('{"hello":"world"}')[0]).toContain(
        "doesn't look like a Noetic app",
      );
    });

    it('should reject an array of apps rather than guess', () => {
      expect(failure(`[${bareApp()}]`)[0]).toContain(
        "doesn't look like a Noetic app",
      );
    });
  });

  describe('accepting good files', () => {
    it('should round-trip an exported app unchanged', () => {
      const original = apps.activeApp();

      const result = success(exporter.serialize(original));

      expect(result.app).toEqual(original);
      expect(result.issues).toEqual([]);
    });

    it('should flag a collision when the same app id exists here', () => {
      expect(success(exporter.serialize(apps.activeApp())).collision).toBe(
        true,
      );
    });

    it('should not flag a collision for an unknown app id', () => {
      expect(success(exportOf({ id: 'brand-new' })).collision).toBe(false);
    });

    it('should fill in sections an older export did not have', () => {
      const result = success(
        JSON.stringify({
          schemaVersion: 1,
          app: {
            id: 'old',
            homePageId: null,
            metadata: {
              name: 'Old',
              slug: 'old',
              prefix: 'app',
              version: '1.0.0',
            },
          },
        }),
      );

      expect(result.app).toMatchObject({
        pages: [],
        tables: [],
        dialogs: [],
        workflows: [],
        apis: [],
        notifications: [],
        routes: [],
      });
      expect(result.app.metadata.description).toBe('');
    });

    it('should ignore unknown keys instead of carrying them into the app', () => {
      const result = success(exportOf({ evil: { __proto__: 'x' }, extra: 1 }));

      expect(result.app).not.toHaveProperty('extra');
      expect(result.app).not.toHaveProperty('evil');
    });

    it('should report dangling references without altering the app', () => {
      const result = success(exportOf({ homePageId: 'gone' }));

      expect(result.issues).toEqual([
        {
          kind: 'page',
          message: 'The home page points to a page that no longer exists.',
        },
      ]);
      expect(result.app.homePageId).toBe('gone');
    });

    it('should report a workflow referencing a deleted notification', () => {
      const workflows = TestBed.inject(WorkflowsService);
      const wf = workflows.addWorkflow({ name: 'Flow' });
      workflows.updateStepById(wf, workflows.addStep(wf, 'show-toast'), {
        toastId: 'deleted',
      });

      const result = success(exporter.serialize(apps.activeApp()));

      expect(result.issues.map(i => i.message)).toEqual([
        'Workflow "Flow", step 1 points to a notification that no longer exists.',
      ]);
    });
  });

  describe('import', () => {
    const parsedApp = (overrides: object = {}) =>
      success(exportOf(overrides)).app;

    it('should add an app with an unknown id as it is and select it', () => {
      const incoming = parsedApp({ id: 'brand-new' });

      const id = service.import(incoming, 'copy');

      expect(id).toBe('brand-new');
      expect(apps.apps()).toHaveLength(2);
      expect(apps.activeApp().metadata.name).toBe(incoming.metadata.name);
    });

    it('should overwrite the existing app on replace', () => {
      const original = apps.activeApp();
      const incoming = {
        ...parsedApp(),
        metadata: { ...original.metadata, name: 'From file' },
      };

      const id = service.import(incoming, 'replace');

      expect(id).toBe(original.id);
      expect(apps.apps()).toHaveLength(1);
      expect(apps.activeApp().metadata.name).toBe('From file');
    });

    it('should keep both apps on copy, under a new id with a copy name and slug', () => {
      const original = apps.activeApp();
      const incoming = parsedApp();

      const id = service.import(incoming, 'copy');

      expect(id).not.toBe(original.id);
      expect(apps.apps()).toHaveLength(2);
      expect(apps.apps().find(a => a.id === original.id)).toEqual(original);
      expect(apps.activeApp()).toMatchObject({
        id,
        metadata: {
          name: `${original.metadata.name} (copy)`,
          slug: `${original.metadata.slug}-copy`,
        },
      });
    });

    it('should keep the copy content identical apart from id and names', () => {
      const original = apps.activeApp();

      service.import(parsedApp(), 'copy');

      expect(apps.activeApp().pages).toEqual(original.pages);
      expect(apps.activeApp().homePageId).toBe(original.homePageId);
    });

    it('should add rather than replace when there is nothing to replace', () => {
      service.import(parsedApp({ id: 'brand-new' }), 'replace');

      expect(apps.apps()).toHaveLength(2);
    });
  });
});
