# Tables & Dialogs — task list

Rules: Tables must render via spartan's `table` component (not @tanstack or a
hand-rolled grid). Dialog content must always be an existing Page (no separate
content-row builder). Mark a task `[x]` only once it's implemented AND verified
(lint + build + relevant tests green), then move to the next one in order.

## Tables

- [x] 1. `table.schema.ts` — `TableConfig`, `TableColumn`, `TableRowAction` + lenient stored schema
- [x] 2. Add `tables: TableConfig[]` to `AngularApp` / `storedAppsSchema` / `createDefaultApp()`
- [x] 3. `TablesService` (mirrors `WorkflowsService`) + column mutators
- [x] 4. Generate spartan `table` component (`ng g @spartan-ng/cli:ui --name=table`)
- [x] 5. `TablePreview` component using spartan's table (sort/pagination/filter)
- [x] 6. Fake-data generator for `dataSourceType: 'fake'`
- [x] 7. `src/app/features/tables/` builder UI (list + detail, columns section)
- [x] 8. Wire `AppPage.tableConfigId` so a `'table'`-type page renders via `TablePreview`
- [x] 9. Sidebar entry + `/tables` route
- [x] 10. Vitest coverage (service, list, detail, fake-data gen, schema defaults)
- [x] 11. Cypress e2e (create table, add columns, switch data source, render in a page)

## Dialogs

- [x] 12. `dialog.schema.ts` — `AppDialog { contentPageId }`, `DialogAction` + lenient stored schema
- [x] 13. Add `dialogs: AppDialog[]` to `AngularApp` / `storedAppsSchema` / `createDefaultApp()`
- [x] 14. `DialogsService` (mirrors `WorkflowsService`) + action mutators
- [x] 15. Generate spartan `dialog` component if not already installed
- [x] 16. `src/app/features/dialogs/` builder UI (list + detail: name/title/size form, page picker, actions section)
- [x] 17. Dialog preview renders the picked page's rows via existing `FormPreview`
- [x] 18. Add `'show-dialog'` workflow step type (schema + `runWorkflow` + step UI)
- [x] 19. Sidebar entry + `/dialogs` route
- [x] 20. Vitest coverage (service, list, detail, show-dialog step)
- [x] 21. Cypress e2e (create dialog, pick page as content, add actions, trigger from a button in Preview)

## APIs & workflow steps (call-api, navigate)

Rules: no live/published runtime exists yet, so `call-api` has nothing real to
call — endpoints carry a user-authored mock response JSON, and the step fires
a toast naming the endpoint instead of doing a network call. `navigate`
switches the builder's active page (`PagesService.selectPage`), simulating
navigation since there's no real router for published apps. Same mark-done
rule as above.

### APIs

- [x] 22. `api.schema.ts` — `ApiEndpoint { id, name, method, url, description, headers: ApiHeader[], mockResponseJson }` + lenient stored schema
- [x] 23. Add `apis: ApiEndpoint[]` to `AngularApp` / `storedAppsSchema` / `createDefaultApp()`
- [x] 24. `ApisService` (mirrors `WorkflowsService`) + header mutators
- [x] 25. `src/app/features/apis/` builder UI (list + detail: name/method/url/description form, headers section, mock response JSON editor with parse-error feedback)
- [x] 26. Sidebar entry + `/apis` route
- [x] 27. Vitest coverage (schema, service, list, detail)
- [x] 28. Cypress e2e (create endpoint, add headers, edit mock response, invalid JSON shows an error)

### Workflow steps

- [x] 29. Extend `workflow.schema.ts` — add `'call-api'`/`'navigate'` to the step type enum; add `endpointId`/`pageId` fields to `WorkflowStep`
- [x] 30. `runWorkflow` — `call-api` fires a toast naming the endpoint (and the parsed mock response status, if present); `navigate` calls `selectPage(pageId)`
- [x] 31. Workflow step UI — type select gains `Call API`/`Navigate`; each renders its own endpoint/page picker (mirrors the existing toast/dialog picker branches)
- [x] 32. Vitest coverage (`run-workflow` branches for both new step types, `workflow-detail` picker UI)
- [x] 33. Cypress e2e (call-api step toasts with the endpoint name; navigate step switches the rendered page in Preview; editor-mode negative case still holds)

## Variables & conditional/set-variable workflow steps

Rules: a workflow carries its own `variables: Record<string, string>` bag, reset
at the start of each run — no cross-workflow or cross-run persistence, that's a
separate feature nobody's asked for. `set-variable` writes to it; `conditional`
branches into `thenSteps`/`elseSteps` based on a simple operator comparison
against it. Same mark-done rule as above.

- [x] 34. `workflow.schema.ts` — add `variables: Record<string, string>` (default `{}`) to `Workflow`; add `'conditional'`/`'set-variable'` to the step type enum; add `condition: { variable, operator, value }`, `thenSteps`/`elseSteps` (recursive — needs `z.lazy()`), `variableName`, `variableValue` to `WorkflowStep`
- [x] 35. `runWorkflow` — thread a mutable variables record through the step loop; `set-variable` writes `variableName`/`variableValue`; `conditional` evaluates `eq`/`neq`/`gt`/`lt`/`truthy`/`falsy` against `variables[condition.variable]` and recurses into `thenSteps`/`elseSteps`
- [x] 36. Workflow step UI — type select gains `Conditional`/`Set variable`; `set-variable` renders name/value inputs; `conditional` renders variable/operator/value inputs plus two nested step lists (reuse the step-row template recursively)
- [x] 37. Vitest coverage (schema, `runWorkflow` branches including nested recursion, workflow-detail nested step UI)
- [x] 38. Cypress e2e (set a variable, branch on it with a conditional step, confirm the right branch's toast fires)

## Workflow triggers

Rules: `button-click` stays the only trigger noetic actually wires up today
(via a Button's On Click setting) — this section records the other trigger
types on the Workflow for visibility, but only builds the ones with a real
firing point. `page-enter` has one: Preview's active-page selection (including
via a `navigate` step). `form-submit`/`api-success`/`api-error` do NOT —
noetic pages have no Submit action, and `call-api` is fire-and-forget with
nowhere to report success/error. Those three stay modeled-but-inert until
those prerequisites exist; don't invent a submit affordance or a call-api
result callback just to make them fire.

- [ ] 39. `workflow.schema.ts` — add `trigger: { type: WorkflowTriggerType, pageId: string | null }` to `Workflow` (default `{ type: 'manual', pageId: null }`); `workflowTriggerTypeSchema = z.enum(['manual', 'button-click', 'page-enter', 'form-submit', 'api-success', 'api-error'])`
- [ ] 40. Workflow settings UI — a Trigger section (type select + page picker shown only when type is `page-enter`)
- [ ] 41. Preview wiring — when `PagesService.selectPage` fires (including from a `navigate` step), run every workflow whose trigger is `page-enter` targeting that page
- [ ] 42. Vitest + Cypress coverage (page-enter fires on navigation to its page, not on other pages; manual/button-click workflows are unaffected by the wiring)

## Routing (route tree, guards, redirects)

Rules: flagged low-value until noetic has a live/published runtime — a guard
(`auth`/`can-deactivate`) has nothing to guard without a real auth system or a
published app to navigate within. Built for completeness/visibility only;
redirects and guards are inert configuration in Preview, same as the rest of
this list's "no live runtime yet" caveat.

- [x] 43. `route.schema.ts` — `AppRoute { id, name, path, pageId, children: AppRoute[], lazyLoad, guards: RouteGuard[], redirectTo, data }` (recursive — needs `z.lazy()`); `RouteGuard { id, type: 'auth' | 'can-deactivate', redirectTo }`
- [x] 44. Add `routes: AppRoute[]` to `AngularApp` / `storedAppsSchema` / `createDefaultApp()`
- [x] 45. `RoutesService` — tree-aware mutators (add/update/remove/move within nested `children`, not a flat list like the other resource services)
- [x] 46. `src/app/features/routes/` builder UI — a recursive route-tree view + a settings panel per node (path, page picker, lazyLoad checkbox, guards list, redirect field)
- [x] 47. Sidebar entry + `/routes` route
- [x] 48. Vitest coverage (schema, service tree mutators, list/detail)
- [x] 49. Cypress e2e (build a small route tree, add a guard, reorder/nest a child route)
