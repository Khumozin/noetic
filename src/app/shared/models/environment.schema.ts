import { z } from 'zod';

export const environmentVariableSchema = z.object({
  id: z.string(),
  key: z.string(),
  value: z.string(),
});

export type EnvironmentVariable = z.infer<typeof environmentVariableSchema>;

/**
 * A named set of values (service base URLs, tenant ids) that endpoint URLs,
 * headers, bodies and workflow text read as `${name}`. Switching the active
 * environment re-points the whole app, e.g. from dev to staging.
 */
export const appEnvironmentSchema = z.object({
  id: z.string(),
  name: z.string(),
  variables: z.array(environmentVariableSchema),
});

export type AppEnvironment = z.infer<typeof appEnvironmentSchema>;

export const storedAppEnvironmentSchema = appEnvironmentSchema.extend({
  name: z.string().catch('Environment'),
  variables: z
    .array(
      environmentVariableSchema.extend({
        key: z.string().catch(''),
        value: z.string().catch(''),
      }),
    )
    .default([]),
});
