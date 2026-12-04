import { pageMetadataSchema, storedPageSchema } from './page.schema';

describe('page data sources', () => {
  const page = { id: 'p', name: 'P', slug: 'p', type: 'form', rows: [] };

  it('should default an older stored page to no data sources', () => {
    expect(storedPageSchema.parse(page).dataSources).toEqual([]);
  });

  it('should keep data sources as stored', () => {
    const dataSources = [{ id: 'd', name: 'acct', endpointId: 'e1' }];

    expect(
      storedPageSchema.parse({ ...page, dataSources }).dataSources,
    ).toEqual(dataSources);
  });

  it('should repair a data source with a bad name or endpoint', () => {
    expect(
      storedPageSchema.parse({
        ...page,
        dataSources: [{ id: 'd', name: 5, endpointId: 7 }],
      }).dataSources,
    ).toEqual([{ id: 'd', name: '', endpointId: null }]);
  });

  it('should not make data sources part of the page settings form', () => {
    const parsed = pageMetadataSchema.parse({
      name: 'P',
      slug: 'p',
      type: 'form',
      title: '',
    });

    expect(Object.keys(parsed)).not.toContain('dataSources');
  });
});

describe('page data source refresh', () => {
  const page = { id: 'p', name: 'P', slug: 'p', type: 'form', rows: [] };

  it('should keep the refresh settings', () => {
    expect(
      storedPageSchema.parse({
        ...page,
        dataSources: [
          {
            id: 'd',
            name: 'a',
            endpointId: 'e',
            refreshOnFocus: true,
            refreshSeconds: 30,
          },
        ],
      }).dataSources[0],
    ).toMatchObject({ refreshOnFocus: true, refreshSeconds: 30 });
  });

  it('should leave them unset for an older data source', () => {
    const source = storedPageSchema.parse({
      ...page,
      dataSources: [{ id: 'd', name: 'a', endpointId: 'e' }],
    }).dataSources[0];

    expect(source.refreshSeconds).toBeUndefined();
  });

  it('should drop a refresh time that is not a number', () => {
    expect(
      storedPageSchema.parse({
        ...page,
        dataSources: [
          { id: 'd', name: 'a', endpointId: 'e', refreshSeconds: 'soon' },
        ],
      }).dataSources[0].refreshSeconds,
    ).toBeUndefined();
  });
});
