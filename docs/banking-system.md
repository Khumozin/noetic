# Banking System: a Noetic app that matches banking-system-ui

`docs/examples/banking-system.noetic.json` rebuilds
[Khumozin/banking-system-ui](https://github.com/Khumozin/banking-system-ui)
using only Noetic features, and runs against the real
[banking-services](https://github.com/Khumozin/banking-services) API. Nothing
in it is hand-written Angular.

## Run it

**In the builder's own site** (same browser): import the file (Import in the
builder header), then press **Run**, or open `/run/banking-system`.

**As a deployed app** (see `docs/runtime.md`):

```bash
docker compose up -d                 # in banking-services: accounts :5001, transactions :3001
cp docs/examples/banking-system.noetic.json projects/runtime/public/app.noetic.json
# set the two service addresses in projects/runtime/public/config.json
npm run start:runtime                # or: npm run build:runtime and serve dist/runtime/browser
```

`config.json`:

```json
{
  "environment": {
    "account_service_url": "http://localhost:5001",
    "transaction_service_url": "http://localhost:3001"
  }
}
```

The services allow any origin (CORS), so no proxy is needed.

## What it is made of

| Reference screen                                                                        | Built with                                                                                                                                                                              |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sidebar with Accounts, Transactions, Notifications, theme toggle                        | Route tree with icons (runtime shell)                                                                                                                                                   |
| Accounts table: filter box, Columns menu, rows per page, first/last page, "N of M rows" | One table (API data source) with the toolbar and footer options on                                                                                                                      |
| ZAR balances, dates                                                                     | Column formats (`currency` `ZAR` `en-ZA`, `datetime`)                                                                                                                                   |
| Copy account id                                                                         | Copy button on the column; a `copy-to-clipboard` step for the row menu                                                                                                                  |
| "Add New" button                                                                        | A button above the table that runs a workflow showing a dialog                                                                                                                          |
| Add account dialog (Create / Cancel)                                                    | A dialog whose Create action checks the form, runs a workflow, and closes only when it worked; server error messages are shown                                                          |
| Row ⋯ menu: View, Copy ID                                                               | Row actions as a menu, with icons                                                                                                                                                       |
| Account detail dialog with transaction history                                          | A dialog opened _for the row_ (`Pass the clicked row`): a details block (`${row.…}` and a data source loaded for that account) and a table block whose endpoint uses `${row.accountId}` |
| Transactions table: status and type filters, status/type badges with icons              | Client-side facet filters; badge columns with colour and icon per value                                                                                                                 |
| New Deposit / New Transfer dialogs with account pickers                                 | Dialogs with selects whose options come from the accounts endpoint (owner name shown, account id stored)                                                                                |
| Statuses update by themselves                                                           | Table refreshes on window focus and every 10 s                                                                                                                                          |
| "No notifications" screen                                                               | Empty-state block with a Refresh button                                                                                                                                                 |

## Differences from the reference (known)

- The balance in the detail dialog is plain text (`R 1250.5`); the reference
  animates a number. Money in tables is formatted.
- Filters offer the values present in the data plus the badge values; they
  have no per-value counts.
- Rows are not selectable (no checkbox column).
- Transaction status polling after a transfer is done by the table refreshing,
  not by a per-transaction status page.

## Side-by-side checklist

Open both apps against the same services and compare:

- [ ] Sidebar items, icons, active highlight, collapse, theme toggle
- [ ] Accounts: columns, sorting, filter box, Columns menu, page size menu, first/last, row count
- [ ] Accounts: Add New → validation, success toast, list refresh, form cleared; server error keeps the dialog open
- [ ] Accounts: ⋯ → View (details + history), Copy ID (clipboard + toast)
- [ ] Transactions: badges and icons, Status/Type filters, Reset filters
- [ ] Transactions: New Deposit, New Transfer (account pickers, numeric amount, insufficient funds message)
- [ ] Transactions: Complete / Fail from the row menu; statuses update on focus and every 10 s
- [ ] Notifications: empty state and Refresh
- [ ] Light and dark themes; narrow window
