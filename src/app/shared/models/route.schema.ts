import { z } from 'zod';

export const routeGuardTypeSchema = z.enum(['auth', 'can-deactivate']);

export type RouteGuardType = z.infer<typeof routeGuardTypeSchema>;

export const routeGuardSchema = z.object({
  id: z.string(),
  type: routeGuardTypeSchema,
  redirectTo: z.string().nullable(),
});

export type RouteGuard = z.infer<typeof routeGuardSchema>;

/**
 * Recursive: a route holds its own child routes, so both the TS type and its
 * zod schema are declared via `z.lazy()` rather than `z.infer`.
 */
export interface AppRoute {
  id: string;
  name: string;
  path: string;
  pageId: string | null;
  children: AppRoute[];
  lazyLoad: boolean;
  guards: RouteGuard[];
  redirectTo: string | null;
  /** A lucide icon name (see `ROUTE_ICONS`) shown beside the route in a running app's sidebar; empty = none. */
  icon: string;
}

export const appRouteSchema: z.ZodType<AppRoute> = z.lazy(() =>
  z.object({
    id: z.string(),
    name: z.string(),
    path: z.string(),
    pageId: z.string().nullable(),
    children: z.array(appRouteSchema),
    lazyLoad: z.boolean(),
    guards: z.array(routeGuardSchema),
    redirectTo: z.string().nullable(),
    icon: z.string(),
  }),
);

const requiredText = (message: string) => z.string().trim().min(1, message);

/** Rules for editing a route's name/path/lazyLoad (used by the route settings form). */
export const routeMetadataSchema = z.object({
  name: requiredText('Enter a route name.'),
  path: z.string(),
  lazyLoad: z.boolean(),
});

export type RouteMetadata = z.infer<typeof routeMetadataSchema>;

export const storedRouteGuardSchema = routeGuardSchema.extend({
  type: routeGuardTypeSchema.catch('auth'),
  redirectTo: z.string().nullable().catch(null),
});

/**
 * Shape check for a route loaded from storage. An unknown/missing field falls
 * back to a harmless default so the route (and its children) are kept rather
 * than the whole app being discarded.
 */
export const storedAppRouteSchema: z.ZodType<AppRoute> = z.lazy(() =>
  z.object({
    id: z.string(),
    name: z.string(),
    path: z.string().catch(''),
    pageId: z.string().nullable().catch(null),
    children: z.array(storedAppRouteSchema).default([]),
    lazyLoad: z.boolean().default(false),
    guards: z.array(storedRouteGuardSchema).default([]),
    redirectTo: z.string().nullable().catch(null),
    icon: z.string().catch(''),
  }),
);
