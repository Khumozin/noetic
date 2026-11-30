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

export const apiEndpointSchema = z.object({
  id: z.string(),
  name: z.string(),
  method: httpMethodSchema,
  url: z.string(),
  description: z.string(),
  headers: z.array(apiHeaderSchema),
  /** User-authored mock response body, edited as raw JSON text (no live backend to call). */
  mockResponseJson: z.string(),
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
});
