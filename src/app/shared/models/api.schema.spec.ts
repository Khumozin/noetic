import {
  authSchemeSchema,
  DEFAULT_API_KEY_HEADER,
  storedApiEndpointSchema,
} from './api.schema';

describe('storedApiEndpointSchema', () => {
  const legacy = {
    id: 'e1',
    name: 'Users',
    method: 'GET',
    url: 'https://api.example.com/users',
    description: '',
    headers: [],
    mockResponseJson: '{}',
  };

  it('should default a stored endpoint without the new fields to a safe mock', () => {
    expect(storedApiEndpointSchema.parse(legacy)).toMatchObject({
      useMock: true,
      authScheme: 'none',
      authValue: '',
      apiKeyHeader: DEFAULT_API_KEY_HEADER,
      requestBodyTemplate: '',
    });
  });

  it('should keep every new field it is given', () => {
    const parsed = storedApiEndpointSchema.parse({
      ...legacy,
      useMock: false,
      authScheme: 'api-key',
      authValue: 'k',
      apiKeyHeader: 'X-Custom',
      requestBodyTemplate: '{"a":1}',
    });

    expect(parsed).toMatchObject({
      useMock: false,
      authScheme: 'api-key',
      authValue: 'k',
      apiKeyHeader: 'X-Custom',
      requestBodyTemplate: '{"a":1}',
    });
  });

  it('should fall back to no auth for an unknown scheme', () => {
    expect(
      storedApiEndpointSchema.parse({ ...legacy, authScheme: 'oauth9' })
        .authScheme,
    ).toBe('none');
  });

  it.each(['none', 'bearer', 'api-key', 'basic'])(
    'should accept the %s scheme',
    scheme => {
      expect(authSchemeSchema.parse(scheme)).toBe(scheme);
    },
  );

  it('should reject an unknown scheme in the strict schema', () => {
    expect(authSchemeSchema.safeParse('oauth9').success).toBe(false);
  });
});
