import { storedAppSchema } from './app.schema';
import { storedAppEnvironmentSchema } from './environment.schema';

describe('environments', () => {
  it('should repair a missing name and missing variables', () => {
    expect(storedAppEnvironmentSchema.parse({ id: 'e', name: 5 })).toEqual({
      id: 'e',
      name: 'Environment',
      variables: [],
    });
  });

  it('should repair a variable with a bad key or value', () => {
    expect(
      storedAppEnvironmentSchema.parse({
        id: 'e',
        name: 'Dev',
        variables: [{ id: 'v', key: 1, value: null }],
      }).variables,
    ).toEqual([{ id: 'v', key: '', value: '' }]);
  });

  it('should keep a well-formed environment', () => {
    const env = {
      id: 'e',
      name: 'Dev',
      variables: [{ id: 'v', key: 'base', value: 'http://x' }],
    };

    expect(storedAppEnvironmentSchema.parse(env)).toEqual(env);
  });

  describe('on an app', () => {
    const app = {
      id: 'a',
      homePageId: null,
      metadata: { name: 'A', slug: 'a', prefix: 'app', version: '1.0.0' },
    };

    it('should default an older app to no environments and none active', () => {
      const parsed = storedAppSchema.parse(app);

      expect(parsed.environments).toEqual([]);
      expect(parsed.activeEnvironmentId).toBeNull();
    });

    it('should keep the active environment id', () => {
      expect(
        storedAppSchema.parse({ ...app, activeEnvironmentId: 'e' })
          .activeEnvironmentId,
      ).toBe('e');
    });
  });
});
