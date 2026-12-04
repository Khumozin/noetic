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

Rules: this section records every trigger type on the Workflow for
visibility, but only the ones with a real firing point are wired up.
`button-click` (a Button's On Click setting) and `page-enter` (Preview's
active-page selection, including via a `navigate` step) fire, and
`api-success`/`api-error` fire when a `call-api` step finishes (see Real API
calls). `form-submit` does NOT — noetic pages have no Submit action — and stays
modeled-but-inert until the Submit affordance in Data-driven apps (task 100) exists; don't invent one just to make it fire.

- [x] 39. `workflow.schema.ts` — add `trigger: { type: WorkflowTriggerType, pageId: string | null }` to `Workflow` (default `{ type: 'manual', pageId: null }`); `workflowTriggerTypeSchema = z.enum(['manual', 'button-click', 'page-enter', 'form-submit', 'api-success', 'api-error'])`
- [x] 40. Workflow settings UI — a Trigger section (type select + page picker shown only when type is `page-enter`)
- [x] 41. Preview wiring — when `PagesService.selectPage` fires (including from a `navigate` step), run every workflow whose trigger is `page-enter` targeting that page
- [x] 42. Vitest + Cypress coverage (page-enter fires on navigation to its page, not on other pages; manual/button-click workflows are unaffected by the wiring)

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

---

# Next up (AI deferred)

Source: audit of the sibling `/Users/khumomogorosi/Develop/angular/app-builder-ui/`,
filtered to what noetic actually needs now. Same mark-done rule as above
(implemented AND verified: lint + build + relevant tests green). Port the
idea, not the code — noetic rules still apply (spartan components, not native
`<select>` or @tanstack; Signal Forms; Zod stored schemas; `data-cy` hooks;
AXE/WCAG AA).

Out of scope for now: AI builder (will need undo/redo + export/import + a
validate-references pass first, so those below double as its prerequisites),
standalone `/run/:slug` runtime shell, Angular code generation, env-var
headers, command palette, route-guard enforcement.

## Workflow builder: canvas look & feel

Rules: match the sibling's workflow builder — left list panel, centered dotted
canvas (trigger card → connected step cards → add-step control), right
"Step Settings" panel. Replaces the current form-style `workflow-detail`
(settings sidebar with inline step fields). Keep every existing behavior
(all step types, nested conditional then/else, `page-enter` wiring, manual
Run) — this is a presentation + selection-model change, not a schema change.
Step card summaries show resolved names (endpoint/dialog/toast/page), not id
slices like the sibling does.

- [x] 50. Design tokens in `styles.css` — `--workflow`/`--workflow-foreground` and `--success`/`--success-foreground` (light + dark) with `--color-*` theme mappings; `animate-wf-flow` connector utility; confirm existing `.bg-dotted` works in dark mode
- [x] 51. Layout — workflows route becomes list panel (left) · canvas (center) · Step Settings (right), replacing the 4/5 + 1/5 split in `workflows.ts`; keep lazy routes
- [x] 52. Workflows list panel — "Workflows" header + add button; rows with zap icon, name, short trigger tag (`enter` / `click` / `manual`…), active highlight, delete, empty state
- [x] 53. `WorkflowCanvas` — dotted background, centered column; inline-editable workflow name (zap icon, required-name validation from `workflowMetadataSchema`); "select a workflow" empty state
- [x] 54. Trigger card — `workflow`-tinted bordered card with TRIGGER label, trigger type select + page select (only for `page-enter`), using spartan select; moved out of the old settings form
- [x] 55. `WorkflowStepCard` — per-step-type icon, label, resolved-name summary, active ring, hover delete; real `<button>` semantics, keyboard + `aria-pressed`; keep move up/down (card action or settings panel)
- [x] 56. Connectors between cards (`animate-wf-flow`, `aria-hidden`, respects `prefers-reduced-motion`) and bottom "+ Add step…" control built from spartan select/dropdown; new step becomes the selected one
- [x] 57. Conditional branches on canvas — indented THEN (success color) / ELSE (destructive color) groups of step cards with "Add Then step" / "Add Else step" ghost buttons. One level only, matching the existing service/UI rule that a branch step cannot itself be a conditional (the engine still recurses)
- [x] 58. Step selection — `activeStepId` on `WorkflowsService` (cleared on delete and on workflow switch); recursive lookup so nested branch steps are selectable
- [x] 59. Step Settings panel — header "Step Settings" + step-type subtitle; type-specific fields (reuse `workflow-step-fields`: endpoint/page/dialog/toast pickers, variable name/value, conditional variable/operator/value); "select a step" empty state; edits apply immediately
- [x] 60. Run Workflow button (manual trigger only) under the canvas; keep `data-cy="run-workflow"`
- [x] 61. Remove superseded `workflow-detail` form + `workflow-branch-steps` once the above replaces them; keep `data-cy` hooks stable or update specs in the same change
- [x] 62. Dark mode + a11y pass — semantics done (real buttons, `aria-pressed`, labelled groups, `aria-hidden` connectors, reduced-motion) and checked once with an AXE run in light and dark, workflow canvas with conditional branches included (see tasks 72–74). No automated AXE check remains: `axe-core` was removed to avoid an extra dependency
- [x] 63. Vitest (list panel, canvas, step card summaries, settings panel, nested add/delete, selection clearing) + update `workflows.cy.ts` (all existing scenarios still pass on the new UI)

## Export / import JSON

Rules: data lives only in `localStorage`, so one cleared cache loses
everything. Lenient-parse on import (reuse the `stored*Schema` set); never
trust the file. No secrets in exports.

- [x] 64. `app-export.service` — serialize the active app to versioned JSON (`{ schemaVersion, app }`), download as file
- [x] 65. `app-import.service` — parse with `storedAppsSchema`, per-field error report, id-collision handling (new ids vs overwrite)
- [x] 66. Reusable `validateApp(app)` reference check (`shared/utils/validate-app.ts`) — dangling refs (deleted page/table/endpoint/dialog/workflow/notification, incl. button, dialog-action, row-action, trigger, step and route targets) reported on import, never repaired or silently dropped
- [x] 67. Header actions styled like the sibling: Export is a one-click download (icon button + toast, notes blanked credential headers); Import opens an "Import App Configuration" dialog — paste JSON or Upload File, JSON textarea, red error alert, green ready-to-import alert, amber dangling-reference alert, Import disabled until valid, Replace/Copy on id collision. Also accepts a bare app object. Vitest + Cypress (round-trip equals original, malformed file shows errors, dangling refs reported)

## Undo / redo

Rules: whole-app snapshots above the per-feature services, so every feature
gets it for free. Session-only history, not persisted.

- [x] 68. `HistoryService` (`shared/services/history-service.ts`) — bounded (100) snapshot stack; snapshots are the previous immutable app objects, so untouched data is shared, not cloned. `AppService.updateActiveApp` records every change; `transaction(label, fn)` groups many mutations into one step (nested transactions fold in; net no-ops are dropped). History is per active app: selecting/deleting an app clears it, and replacing the active app via import stays undoable
- [x] 69. Coalescing — `diffApp` (`shared/utils/diff-app.ts`) finds which fields an edit touched (items matched by id, so paths survive reordering); plain value edits to the same field(s) within 1.5s merge into one step, structural changes (add/remove/reorder) and transactions never do
- [x] 70. Header Undo/Redo icon buttons (disabled states, `aria-label`, `aria-keyshortcuts`, tooltip naming the change) + `Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`, `Ctrl+Y` — ignored while typing in a field or while a dialog is open so native text undo keeps working
- [x] 71. Vitest + Cypress (undo/redo per resource type, transaction = one step, undo after delete restores cross-refs)

## Theme

- [x] 72. `ThemeService` (`shared/services/theme-service.ts`: light/dark/system, persisted under `noetic-theme`, toggles the `dark` class on `<html>`, follows the OS live while on "system") + `ThemeToggle` in the header (icon button, Light/Dark/System menu with `menuitemradio` + `aria-checked`). Created at startup via `provideAppInitializer`, and an inline script in `index.html` applies the saved theme before Angular boots so dark never flashes light
- [x] 73. Semantic-token audit + AXE — added `--warning` token (replaces hard-coded amber/emerald in the import dialog and notification tiles), replaced the undefined `bg-brand` avatar class, and darkened light-theme `--muted-foreground`, `--success`, `--destructive` (and brightened dark `--destructive`) to clear AA on tinted backgrounds. Fixed shell structure an AXE run found on every screen: single `<main>`, a `sr-only` `<h1>` naming the page, labelled sidebar navigation landmark, valid route-tree list markup, labelled builder side panels, focusable scroll regions. All 12 screens passed in light and dark; the AXE tooling was then removed (no extra dependency), and unit tests now lock in the structural fixes
- [x] 74. Vitest + Cypress (`theme-service`/`theme-toggle` specs; `theme.cy.ts`: persists across reload, saved choice beats OS, follows OS live, no flash of the wrong theme with scripts blocked, applies on every page). Structural a11y fixes covered by unit specs (single `<main>`, `<h1>`, sidebar landmark, list semantics, labelled panels, focusable scroll regions)

## Table parity

Rules: spartan `table` stays the renderer. Today: column types
`text|number|date|boolean|badge`, data sources `static|fake`, table-level
`rowActions`.

- [x] 75. `table.schema.ts` — column type `link`; `linkTemplate`, `width`, `hidden`, `filterable` on `TableColumn` (required on the strict schema, defaulted by `storedTableColumnSchema` so older saves and imports keep loading); new columns start visible, unfiltered, auto-width, no template
- [x] 76. `TablePreview` + table detail UI — `link` cells (`{{key}}` interpolation, values URL-encoded, only http(s)/mailto/tel/`/`/`#` URLs become links, opens in a new tab with `rel="noopener noreferrer"`, empty template uses the cell value as the URL), hidden columns (not rendered, not searched), safe CSS-length widths (bare number = px), per-column filter boxes (case-insensitive contains, ANDed with each other and the search, reset to page 1). Settings: Width, Filterable, Hidden, and a Link template field (with syntax hint) only for link columns. Helpers in `shared/utils/table-cell.ts`
- [x] 77. Vitest + Cypress (link column, hidden column, per-column filter, width; schema defaults, link-safety, pagination reset, settings panel)
- [ ] 90. Badge columns render as plain text — `TableColumn.badgeMap` exists in the schema but nothing renders it as a badge or lets you edit it. Render the cell as a spartan badge coloured from `badgeMap`, and add a small key→style editor to the column settings (generate spartan `badge` first)

## Dialog actions

- [x] 78. `DialogAction` semantics — made explicit without changing stored data: `close` and the older `submit` close the dialog, any other value is a workflow id (`dialogActionKind` in `dialog.schema.ts`). A workflow action whose workflow was deleted is now disabled in `DialogRenderer` with an explanatory title (it used to do nothing silently) and shows "Missing workflow" in the settings instead of a raw id. Action variants verified to render distinct styles. The action type and style selects now have visually-hidden labels
- [x] 79. Vitest + Cypress (action closes dialog, action runs a workflow and leaves the dialog open, repeat clicks, variants, deleted-workflow action disabled)
- [ ] 91. A dialog workflow action can never close its dialog — it runs the workflow and leaves the dialog open, and workflows have no close-dialog step, so a "Confirm" button cannot both do its work and dismiss. Decide between a per-action "close after running" option and a `close-dialog` workflow step

## Real API calls (make `call-api` do something)

Rules: `call-api` sends a real request when its endpoint has `useMock` off,
and stays a toast-only mock otherwise (the default, so Preview is offline-safe).
Secrets (`authValue`, sensitive headers) are blanked on export. Do not invent a submit
affordance for `form-submit` (see Workflow triggers rules above); only
`api-success`/`api-error` get a firing point here (live as of 82).

- [x] 80. `api.schema.ts` — `authScheme` (`none|bearer|api-key|basic`), `authValue`, `apiKeyHeader`, `requestBodyTemplate`, `useMock`; lenient stored defaults (older endpoints load as mocked, no auth)
- [x] 81. `ApiRuntimeService` (+ pure `buildApiRequest` in `utils/api-call.ts`) — real request (method, url, headers, auth, body), parsed response, surfaced errors; API detail UI gains auth section, body template editor, mock toggle
- [x] 82. `call-api` step — `responseMapping` into workflow variables, `${var}` interpolation in url/body/toast text; fire `api-success`/`api-error` triggers (`endpointId` on `WorkflowTrigger`). Triggered runs seed `${apiStatus}`/`${apiError}`, never start further triggers (no loops); all runs go through `WorkflowRunner`; a failed call stops the workflow
- [x] 83. Vitest + Cypress (`api-calls.cy.ts`) (auth header per scheme, mock vs real, response mapping, error branch)

## Data-driven apps (build apps over real backends)

Goal: noetic can build a working app over a multi-service backend such as the
sibling `banking-services` repo (account service `:5001`, transaction service
`:3001`, Kafka-driven so results arrive asynchronously). Before this section
responses only reached workflows and toasts; pages could neither show live data
nor collect input.
Rules: stay dependency-free; no unbounded loops (every repeat has a cap); data
fetched for pages is runtime-only (never persisted or exported); secrets stay
out of exports (see Real API calls); `form-submit` is real here, with a
Submit affordance (a Button's "Submit the form" setting). Environment values
are lowest priority in a run, then the workflow's variables, the forms'
values, then what the starter seeds (a clicked row, an API outcome).

**Endpoint setup**

- [x] 92. Import endpoints from a Postman collection (v2.x) or OpenAPI 3 file via an "Import endpoints" button on the APIs page (its own dialog, in the style of the app Import dialog; paste or upload; checked as you type; one undo step): method, url, headers, JSON body (as `requestBodyTemplate`); `{{var}}` becomes `${var}`; folders become a name prefix; mock mode on until the user turns real calls on; skips auth values and reports what was skipped. Pure parser in `shared/utils/import-endpoints.ts`, no new library. Collection variables (or an OpenAPI `servers` URL as `baseUrl`) become a new, active environment; auth secrets and credential header values are never imported (the headers stay as blank rows and the dialog lists what was skipped); "Send real requests" turns mocking off for the batch. OpenAPI bodies become templates with one `${property}` per field
- [x] 93. Query parameters on endpoints — an editable key/value list (`queryParams`, lenient stored default `[]`), `${var}` interpolated and URL-encoded, merged with any `?...` already in the URL; shown in the API detail UI. A parameter whose value comes out empty is left out, so an unset optional filter is not sent as `?status=`
- [x] 94. App environment variables — app-level `baseUrl`-style values (e.g. `account_service_url`) usable as `${name}` in endpoint URLs/headers; named environments (dev/staging) with a switcher, so one app targets several services and stages (an Environment panel on the APIs page). A URL's leading `${base}` is kept as written (it is the service address); every other placeholder in a URL is URL-encoded. Credential-looking names (`token`, `secret`, `password`, …) are blanked on export and counted in the export toast. Also added `${n:number}` / `${b:boolean}` / `${j:json}` in JSON bodies, so a typed value can be sent as a real number/boolean/JSON (a quoted `"${amount}"` is always text); an invalid value stops the call with a clear message
- [x] 95. Vitest + Cypress (Postman/OpenAPI import incl. malformed files, query params encoding and merge, environment switch changes the request URL)

**Showing live data**

- [x] 96. Runtime data store — keep the latest response of each endpoint in a signal store (`ApiDataService`, not persisted, cleared on app switch); `table` pages gain `dataSourceType: 'api'` with `endpointId` + `rowsPath` (e.g. `data.items`), fetched on page enter, with loading, empty and error states and a Refresh button; columns can be generated from the first row's keys ("Generate columns from the response"). Cell keys may be dotted (`owner.name`); links, sorting and filters read them too. Fetching for display is quiet (no toasts, no `api-success` triggers); a failed refresh keeps the old rows and shows the error
- [x] 97. Page data sources — a page declares endpoints to fetch on enter (`as` name); `heading`/`paragraph`/button text and field labels, hints and placeholders interpolate `${name.path}` in Preview and dialogs (the editor shows the template as written; field default values are not interpolated) (e.g. an account balance), with the same loading/error handling; mocked endpoints work offline for Preview
- [x] 98. Vitest + Cypress (api-backed table renders, paginates and filters server data; loading/error/empty states; interpolated text updates after a refresh; mock mode)

**Collecting input and acting on it**

- [x] 99. Form field values as page variables — each input field gets a variable name (default from its label); a run reads them as `${fieldName}`, so a workflow (and its API body/URL) can use what the user typed. Text, textarea, select, checkbox, switch, radio, date (`yyyy-mm-dd`) and OTP fields write into an app-wide form state (runtime only, never saved or exported); a field's variable is its Field Name, else its label in camelCase. Values live until another app is opened (they are not cleared after a submit — see 108)
- [x] 100. `form-submit` trigger made real — a Button gains an "On submit" mode that validates required fields first (shows errors, does not run on invalid), then fires `form-submit` workflows for that page with the field values as variables; errors show under the fields and clear as the field is edited; the trigger card gets a page picker for it
- [x] 101. Row actions pass the row — a table row action runs its workflow with the row's values seeded as `${row.<column key>}` (e.g. `${row.id}` for "Complete transaction"), also for api-backed tables (nested values as `${row.owner.name}`)
- [x] 102. Vitest + Cypress (field values in a request body, invalid form blocks submit, submit fires the trigger, row action uses the clicked row's id)

**Workflow control for asynchronous backends**

- [x] 103. New steps: `delay` (capped, e.g. max 30s), `refresh-data` (re-fetch one endpoint into the data store, so every table and page using it updates), and `repeat-until` (re-run its steps until a condition holds, with a required max attempts and a delay between tries — e.g. poll a transaction until `status` is `COMPLETED`). Workflow runs become cancellable (leaving the page or opening another app stops them, also mid-request; a run that navigates by itself stays alive). Hard limits: 30 s per wait, 50 tries; giving up shows a toast and stops the workflow. `repeat-until` keeps its steps in `thenSteps` and cannot nest
- [x] 104. Vitest + Cypress (delay and repeat respect their caps, repeat stops when the condition holds, cancel on navigation, refresh updates a table)

**Acceptance**

- [x] 105. Sample "Banking console" app (`docs/examples/banking-console.noetic.json`, importable) built only with noetic features: accounts table (api-backed), create-account form, deposit/transfer forms, transactions table with Complete/Fail row actions, balance text, poll-until-completed after a transfer, failure toast on insufficient funds. Cypress e2e against `cy.intercept` stubs of the real routes (no backend needed). This is the bar for "noetic can build complex apps"; anything it can't express becomes a new task here (see 106–109). Run by `cypress/e2e/banking-console.cy.ts` (21 tests); request URLs must be absolute, so the test points the environment at `http://localhost:4200/...` stubs

**Found while building 105**

- [ ] 106. A page is a form or a table, never both, so the sample splits "create" and "list" across pages. Let a form page hold a table block (and a dialog-opening button on a table page) so a list and its create form can share a page
- [ ] 107. `set-variable` does not fill `${...}` in its value, and variables end with the run, so a clicked row's id cannot be carried into a dialog's form. Interpolate `set-variable` values, and add a way for a run to write a form value (e.g. a `set-field` step)
- [ ] 108. Form values stay after a successful submit. Add a `reset-form` step (or a Button "clear after submit" option) so a form can be filled in again
- [ ] 109. A DOM-level spec for the select field binding (text, textarea, checkbox, switch, radio, date and OTP are covered; the select needs its overlay driven), and e2e coverage beyond text inputs

## Runtime app + banking-system-ui parity

Goal: build something very close to `Khumozin/banking-system-ui` (sidebar shell,
accounts and transactions tables with filters/column menu/pagination, add and
detail dialogs, deposit/transfer forms, status badges, ZAR formatting, toasts,
light/dark) with Noetic, and run it **outside the builder** as a deployed app
against the real banking-services API. Rules: the runtime shares the engine code (models, services, field components,
table, dialogs, workflows) with the builder so what Preview shows is what runs;
it is read-only and never reads secrets from the app file. The sibling
`app-builder-ui` does this as an in-app `/run/:slug` + `/preview` shell that
reads the same browser storage (no config, no separate build, no deployment);
Noetic does that first (110) and then adds a standalone build (113) for a real
deployment against the banking-services API. Phase 1 (110–115) gets any app
running outside the builder; phase 2 (116–128) closes the gaps with the
reference UI.

**Phase 1: the runtime**

- [x] 110. Run route (the sibling's model) — `/run/:slug` inside this app: a full-screen shell with no builder chrome that loads the app by slug from this browser's storage and renders pages, tables, dialogs and workflows with the same engine as Preview. The route tree's paths are matched by the shell itself (pure `resolveRunPath`), so deep links, reload and the back button work, with no `resetConfig`. The builder header's "Preview" button became **Run** (opens `/run/<slug>` in a new tab). Read-only: `AppService.runWith(app)` shows the app in place of the stored one, ignores edits/undo, and saves nothing. A `navigate` step changes the address in a running app and selects the page in the builder
- [x] 111. Runtime shell — sidebar from the route tree (names, a route icon picked in Route settings from a fixed set, groups that open/close and start open when they hold the current page; with no routes it lists the pages, home first), breadcrumb from the route trail, theme toggle, app name and version, page title in the tab (`<page> · <app>`), "Page not found" with a way home, a forbidden state. One shared `RunShell` for both the run route and the standalone build. Page renderers load on demand (`@defer`)
- [x] 112. Runtime config — `config.json` (`environment`, `credentials`, `headers`, `signedIn`) applied by pure `applyRuntimeConfig`: values go over the active environment (one is created if the app has none), credentials/headers by endpoint id or name; every secret in the app file is discarded first, so credentials only come from the config. Missing file = fine; present but wrong = the app stops with a message (the run route also treats a dev server's HTML answer as missing). Unmatched entries are logged. Documented in `docs/runtime.md`
- [x] 113. Standalone runtime build — `projects/runtime` (`npm run build:runtime` / `start:runtime`, output `dist/runtime/browser`, initial ~1.2 MB / 249 kB transferred, mostly zod) boots from `app.noetic.json` + `config.json` beside the page, a read-only in-memory `AppService` (`APP_PERSISTENCE` off, so nothing is written to the host's storage). Builder header **Export for runtime** downloads `app.noetic.json` (secrets blanked) and a `config.json` listing every environment value and a blank for every credential/credential header. nginx/Docker notes in `docs/runtime.md`; a demo pair of files ships in `projects/runtime/public`
- [x] 114. Routes at runtime — `redirectTo` is followed (chains up to 6 hops, loops end as not found, the address is replaced), `auth` guards (also on a parent) send a signed-out visitor to the guard's redirect or show a forbidden page when it has none; "signed in" comes from `config.json` since there is no sign-in screen yet; `can-deactivate` guards are not enforced. A page entered by address runs its `page-enter` workflows and loads its data sources
- [x] 115. Vitest + Cypress for the runtime (`run-route.cy.ts`: 24 tests; `runtime-standalone.cy.ts`: 11 tests, which needs the runtime served: `ng serve runtime --port 4300` then `cypress run --expose RUNTIME_URL=http://localhost:4300 --spec cypress/e2e/runtime-standalone.cy.ts`, skipped otherwise)

**Phase 2: parity with the reference UI**

- [x] 116. Table toolbar — optional per table: a Columns menu (show/hide, session only; columns the app hides are not offered), a rows-per-page choice (10 / 20 / 50 / All), first/last page buttons, "N of M rows" (counts what is left after search and filters). Off by default, so existing tables are unchanged
- [x] 117. Table actions — buttons above the table (label, icon, workflow; they receive a dialog's row if the table is in one) and row actions as a ⋯ icon menu (per-action icons) as an alternative to the button row
- [x] 118. Cell formats — `currency` (ISO code + locale), `number`, `percent`, `date`, `datetime` (short/medium/long) through `Intl`; a value that cannot be read that way (not a number, not a date, unknown currency) is shown as it is. Badge columns (merges 90) with a colour and an icon per value (new `AppBadge`/`AppIcon`; one icon set, `APP_ICONS`), edited in table settings. Copy button per column and a `copy-to-clipboard` workflow step (text accepts `${...}`; confirms with a toast, says so when the browser refuses)
- [x] 119. Faceted filters — multi-select filters above a table (values from the data plus the badge values, with their icons), a count on each, combined with each other and with search, and Reset filters. Client mode hides rows; server mode stores the choice in a variable (comma-joined) that an endpoint's query parameter `${variable}` sends, then loads again. No per-value counts
- [x] 120. Mixed pages (106) — new field types in a Display group: Table (any saved table), Card, Details (names and values), Badge, Empty state, Icon, Separator. A form page can now hold a table next to buttons and text; table pages stay as they were
- [x] 121. Context for dialogs (107, dialogs only) — `show-dialog` has "Pass the clicked row to the dialog": the dialog's text, its page's data sources, its tables and selects and its action workflows can use `${row.accountId}` etc. A response loaded for one row is kept apart from another's. Pages entered by navigation do not get context (not built)
- [x] 122. Dialog actions that submit (91) — a workflow action can "Check the form first" (shows the errors, runs nothing) and "Close when it worked" (closes after the workflow ran to the end; stays open with its toast when a step failed). New `runForResult` on the runner
- [x] 123. Options from an API — select and radio fields can name an endpoint, where its list is, what to show and what to store; loading and error states under a select; shared with other users of the endpoint
- [x] 124. API error messages — `ApiCallResult.message` (the first of `message`, `error`, `detail`, `title`, `error_description`; lists are joined; short plain text counts, HTML does not), shown in the failure toast, `${apiMessage}` for api-error workflows, `$message` in response mappings, and used in table/option error text
- [x] 125. Auto-refresh — api tables and page data sources can load again when the window regains focus and/or every N seconds (at least 5; paused while the page is hidden; stopped when the view goes away)
- [x] 126. Display blocks — see 120; descriptions use `${...}` in names and values, empty states can run a workflow from their button
- [x] 127. Form reset and set-variable (107/108) — `reset-form` step (clears every form value and error) and `set-variable` fills `${...}` in its value. Still not done: a step that writes a form value
- [x] 128. Banking system app — `docs/examples/banking-system.noetic.json` (also the runtime's demo app) matches the reference's screens (see `docs/banking-system.md` for the mapping, the known differences and a side-by-side checklist); `cypress/e2e/banking-system.cy.ts` (37 tests) runs it in the run route against stubs of the real routes

**Found while building 116–128**

- [x] 129. Context for pages reached by navigation — `navigate` has "Pass the clicked row to the page": the page's text, data sources, tables, selects, buttons and `page-enter` workflows read `${row.…}` (kept per page in `PageArgsService`; a plain navigation clears it). Works in the builder canvas and the runtime
- [x] 130. `set-field` step — writes a value (with `${...}`) into the form field of that name, so a form can be pre-filled before a page or dialog opens; later steps in the run read it too
- [x] 131. Facet filter counts (table option "Counts in the filter menus": rows per value, over all rows) and row selection (checkbox column, select-all for the page, "N of M rows selected", selection dropped when new rows load; toolbar buttons get `${selection.count}`). Selection is not yet usable by row actions beyond the count
- [x] 132. Counted figures and formats in text — new Figure block (label + `AnimatedNumber`: counts up, screen readers get the final value at once, no motion for `prefers-reduced-motion`; no library) and `${value|filter:arg}` in any text: `currency:ZAR:en-ZA`, `number`, `percent`, `date:long:en-ZA`, `datetime`. Filters work on the text before them, so chaining formatted filters does not re-read a formatted number

## Accessibility follow-ups (found while doing 73)

Rules: found by the AXE pass and the audit but deliberately not fixed there, because each is a feature or a decision rather than a defect in the change.

- [ ] 86. Builder palette has no keyboard alternative to drag-and-drop — the field palette items are `div cdkDrag`, so a keyboard or screen-reader user cannot add a field at all (WCAG 2.1.1). Add a focusable button per palette item that inserts the field into the selected row (and Space/Enter on it), plus a way to reorder fields from the keyboard
- [ ] 87. `app.ts` renders a fixed spotlight overlay using `bg-radial-(--spotlight-gradient)`, but `--spotlight-gradient` is defined nowhere, so it paints nothing. Either define the gradient (and check it in both themes) or delete the element
- [ ] 88. Confirm Enter opens the header menus in a real browser — under Cypress the simulated Enter toggles a `CdkMenuTrigger` open and straight shut (Space and ArrowDown work); the same spartan trigger is used by the team switcher and user menu. Cypress cannot settle this, so check by hand in Chrome/Safari/Firefox
- [ ] 89. No automated accessibility check remains (`axe-core` was removed to avoid an extra dependency). Before releases, re-check contrast and landmarks by hand (browser devtools accessibility panel or Lighthouse), or revisit a dependency-free check if regressions start slipping through

## Docs

- [ ] 84. `docs/field-plugins.md` — `FieldPlugin` token exists in `shared/models/field-plugin.token.ts`, no usage guide
- [ ] 85. Keep this file as the single plan; no parallel `plan.md` / `ROADMAP.md` (sibling carries ~175KB of untracked plans)
