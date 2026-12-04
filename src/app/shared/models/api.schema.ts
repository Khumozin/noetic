import { z } from 'zod';

export const httpMethodSchema = z.enum([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
]);

export type HttpMethod = z.infer<typeof httpMethodSchema>;

export const apiHeaderSchema = z.object({
  id: z.string(),
  key: z.string(),
  value: z.string(),
});

export type ApiHeader = z.infer<typeof apiHeaderSchema>;

export const authSchemeSchema = z.enum(['none', 'bearer', 'api-key', 'basic']);

export type AuthScheme = z.infer<typeof authSchemeSchema>;

export const DEFAULT_API_KEY_HEADER = 'X-API-Key';

export const apiEndpointSchema = z.object({
  id: z.string(),
  name: z.string(),
  method: httpMethodSchema,
  url: z.string(),
  description: z.string(),
  headers: z.array(apiHeaderSchema),
  /** User-authored mock response body, edited as raw JSON text. Returned instead of a network call while `useMock` is on. */
  mockResponseJson: z.string(),
  /**
   * On: calls never touch the network and return `mockResponseJson`, so the
   * builder's Preview stays offline-safe. Off: calls are sent for real.
   */
  useMock: z.boolean(),
  authScheme: authSchemeSchema,
  /**
   * The secret for `authScheme`: a token for `bearer`, the key for `api-key`,
   * or `user:password` for `basic`. Blanked when an app is exported.
   */
  authValue: z.string(),
  /** For `api-key`: the header the key is sent in. */
  apiKeyHeader: z.string(),
  /**
   * JSON text sent as the body of POST/PUT/PATCH requests. `${name}`
   * placeholders inside its string values are filled from workflow variables.
   */
  requestBodyTemplate: z.string(),
  /**
   * Query string parameters, added to any `?...` already in the URL. Values
   * take `${name}` placeholders; a parameter whose value comes out empty is
   * left out, so an unset optional filter is not sent as `?status=`.
   */
  queryParams: z.array(apiHeaderSchema),
});

export type ApiEndpoint = z.infer<typeof apiEndpointSchema>;

const requiredText = (message: string) => z.string().trim().min(1, message);

/** Rules for editing an endpoint's name/method/url/description (used by the settings form). */
export const apiEndpointMetadataSchema = apiEndpointSchema
  .pick({ name: true, method: true, url: true, description: true })
  .extend({
    name: requiredText('Enter an endpoint name.'),
  });

export type ApiEndpointMetadata = z.infer<typeof apiEndpointMetadataSchema>;

export const storedApiHeaderSchema = apiHeaderSchema.extend({
  key: z.string().catch(''),
  value: z.string().catch(''),
});

export const storedApiEndpointSchema = apiEndpointSchema.extend({
  method: httpMethodSchema.catch('GET'),
  url: z.string().catch(''),
  description: z.string().catch(''),
  headers: z.array(storedApiHeaderSchema).default([]),
  mockResponseJson: z.string().catch(''),
  // endpoints saved before real calls existed keep behaving as they did:
  // mocked, unauthenticated, no body
  useMock: z.boolean().default(true),
  authScheme: authSchemeSchema.catch('none'),
  authValue: z.string().default(''),
  apiKeyHeader: z.string().default(DEFAULT_API_KEY_HEADER),
  requestBodyTemplate: z.string().default(''),
  queryParams: z.array(storedApiHeaderSchema).default([]),
});
