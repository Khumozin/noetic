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
