# Running a Noetic app outside the builder

An app built in Noetic can run in two ways. Both use the same engine as the
builder's Preview (same pages, tables, dialogs, workflows and API calls), are
read-only, and take their service addresses and secrets from a `config.json`.

## 1. The run route (same browser)

Open `/run/<app slug>` in the builder's own site, or press **Run** in the
header. The app opens full screen in a new tab, without the builder around it.

- The app is read from the apps saved in **this browser**, so it only works
  where the builder has been used. For anything else use the standalone runtime.
- Each route in the app's route tree is a real address
  (`/run/<slug>/money/transfer`), so deep links, reload and the back button work.
- Nothing is saved: the saved app is not changed by running it.
- An optional `/config.json` on the same site is applied in memory (see below).

## 2. The standalone runtime (any machine)

A separate Angular application (`projects/runtime`) that shows **one** app at
the root of a site. It never touches browser storage for apps.

```bash
npm run build:runtime       # writes dist/runtime/browser
npm run start:runtime       # dev server for the runtime, http://localhost:4200
```

Put these beside `index.html` in the build output:

| File              | What it is                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| `app.noetic.json` | The app. In the builder press **Export for runtime** (the package icon). Secrets are blanked in it. |
| `config.json`     | Values for this deployment. The same button downloads a starting point. Optional.                   |

The repository ships a demo pair in `projects/runtime/public/` (the sample
Banking console, pointed at `localhost:5001` / `localhost:3001`); replace both.

### `config.json`

```json
{
  "environment": {
    "account_service_url": "https://accounts.example.com",
    "transaction_service_url": "https://transactions.example.com"
  },
  "credentials": { "<endpoint id or name>": "the secret" },
  "headers": { "<endpoint id or name>": { "X-Gateway-Key": "the key" } },
  "signedIn": false
}
```

- `environment`: values for `${name}` in endpoint URLs, headers, bodies and
  text. They are laid over the app's active environment (one is created when
  the app has none), so one build serves dev, staging and production.
- `credentials`: the auth secret per endpoint, by id or by name. **Secrets in
  `app.noetic.json` are always ignored**; they only ever come from here.
- `headers`: values for credential headers, which the export blanks.
- `signedIn`: routes with an `auth` guard open only when this is `true`
  (there is no sign-in screen yet). `can-deactivate` guards are not enforced.
- A missing `config.json` is fine (the app file's own values are used). One
  that is present but invalid stops the app with a message, so a typo is never
  silently ignored. Entries that match nothing are logged to the console.

`config.json` is public: it is served to every visitor. Anything in it that
must stay secret has to be added by the web server or an API gateway, not here.
Browser-side credentials are visible to the user, which is true of any
single-page app.

### Serving it

Any static host works, with one rule: every address must fall back to
`index.html`, because routes are paths.

```nginx
server {
  listen 80;
  root /usr/share/nginx/html;          # the contents of dist/runtime/browser
  location / { try_files $uri /index.html; }
  location = /config.json { add_header Cache-Control "no-store"; }
  location = /app.noetic.json { add_header Cache-Control "no-store"; }
}
```

```dockerfile
FROM node:22 AS build
WORKDIR /src
COPY . .
RUN npm ci && npm run build:runtime

FROM nginx:alpine
COPY --from=build /src/dist/runtime/browser /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
# mount or copy app.noetic.json and config.json into /usr/share/nginx/html
```

To serve under a sub-path, build with `--base-href /bank/`.

### The services must allow the site

The runtime calls the services straight from the browser, so each service has
to allow the site's origin (CORS). The banking-services do (`AllowAnyOrigin`).
Calls send no cookies (`credentials: omit`).
