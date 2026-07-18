# Pipedream Component Playground — Planner

Postman, but the request is a Pipedream component. A learning tool for the
Connect **consumer** API. One commit per phase; stop and show after each.

## Ground rules (do not drift)

- **No `@pipedream/connect-react`.** Every prop control is hand-written.
- Target the **SDK** surface (camelCase: `externalUserId`, `configuredProps`,
  `propName`) on the server; browser SDK only for `connectAccount()`.
- Thread a real `external_user_id` through everything (multi-user shape).
- Store **pointers only**. Pipedream holds credentials. No token column, no
  encryption helper.
- Never log tokens/credential objects; redact in error handlers.
- Ask before adding any dependency beyond the Pipedream SDK + framework.
- Plain UI — no design system, no component library.
- Where the API differs from the docs, leave an inline comment and log it below.

## Env vars (user-provided, in `.env.local`)

| Var | Purpose |
|-----|---------|
| `PIPEDREAM_CLIENT_ID` | OAuth client id |
| `PIPEDREAM_CLIENT_SECRET` | OAuth client secret (server-only) |
| `PIPEDREAM_PROJECT_ID` | `proj_…` |
| `PIPEDREAM_PROJECT_ENVIRONMENT` | `development` \| `production` |
| `PIPEDREAM_EXTERNAL_USER_ID` | *(optional)* pin the external_user_id |

---

## Phase 0 — Verify API surface ✅ DONE

- [x] Fetch SDK, REST, and components docs; do not guess casing/method names.
- [x] Confirm exact method names against installed `@pipedream/sdk` (v2.5.0).
- **Decision:** server SDK for all calls, browser SDK only for the Connect popup.

## Phase 1 — Connections ✅ DONE (commit `84c5473`)

- [x] Server route mints a Connect token for the current `external_user_id`.
- [x] Token callback pattern (mint on demand, not once) — ~4h expiry.
- [x] UI: connect an account, list connected accounts, disconnect.
- [x] Store pointers: `account_id` (= `auth_provision_id`), `app_slug`,
      `external_user_id`, `status`, `connected_at`. No token/encryption.
- **Stop criteria:** working connect flow shown before continuing.
- **Verified:** typecheck + build clean; `/api/me`, homepage, SQLite migration.
  Live connect/list/disconnect pending user run with real credentials.

## Phase 2 — Component browser ✅ DONE

- [x] For each connected app, list its available **actions** (`actions.list({ app })`).
- [x] Show component `key`, `version`, description. Search/filter by name.
- [x] Clicking one loads its `configurable_props` (`actions.retrieve`) → form.
- **Stop criteria:** browse actions per connected app; select one to reach the form.
- **Verified live:** `actions.list({ app: "github" })` returned 42 actions with
  key/version/name; retrieve loads configurable_props on the play page.
- **Note:** `actions.list` returns full Components (props included, heavy); we
  strip props for the browse list and fetch fresh via `retrieve` for the form.
  `retrieve` returns `{ data: Component }` — unwrapped in `retrieveComponent`.

## Phase 3 — The prop form (the main event) ✅ DONE

Render `configurable_props` generically. This is the point of the project.

Per-prop handling:
- [x] `type`: controls for `string`, `integer`, `boolean`, `string[]`, `object`, `app`.
      The `app` prop resolves to the connected account's `auth_provision_id`
      (`{ authProvisionId: account.id }`).
- [x] `remoteOptions: true`: call configure endpoint
      (`actions.configureProp`) with props-so-far; searchable dropdown; loading state.
- [x] `useQuery: true`: server-side search — debounce input (350ms), refetch.
- [x] `reloadProps: true`: call reload (`actions.reloadProps`), swap in new
      `configurable_props`, **preserve values for props that still exist by name**.
      Thread the returned `dynamicProps.id` (dynamic_props_id) into later calls.
- [x] `withLabel: true`: value is `{ label, value }` — sent that shape.
- [x] Respect `optional`, `disabled`, `hidden` (hidden omitted from UI, kept in payload).
- [x] Live "raw payload" panel showing the exact `configured_props` to be sent.
- [x] Configuration errors surfaced next to the offending prop (keyed by prop name).
- **Stop criteria:** a real action fully configurable by hand with live payload.
- **Note:** static `options` also supported (select / checkbox list). Remote-option
  refetch is keyed by a signature of the *other* props, so changing a dependency
  (e.g. the app account) invalidates a dropdown's cached options.
- **Live verification of remoteOptions/useQuery/reloadProps needs a connected
  account** — deferred to end-to-end check once an account is connected.

## Phase 4 — Run and inspect ✅ DONE

- [x] Fire the action (`actions.run`) against the connected account.
- [x] Show: return value (`ret`), `$summary` (from `exports.$summary`), logs/
      observations (`os`), error if failed, wall-clock duration (server-side).
- [x] JSON in a collapsible tree (`JsonTree`), not a `<pre>` blob.
- [x] Third-party errors show status code + body — `PipedreamError.statusCode` +
      redacted `body`, never swallowed.
- **Stop criteria:** run an action, inspect a real result and a real error.
- **Note:** run response is `{ ret, exports, os, stashId }`; `$summary` read from
  `exports.$summary`, logs from `os` (each `{ k, msg, ts, err }`). Live run
  verification pending a connected account.

## Phase 5 — History and diff ✅ DONE

- [x] Persist every run: component key, version, `configured_props`, result,
      status, duration, timestamp (SQLite `runs` table).
- [x] Re-run any saved run unchanged (`POST /api/runs/:id/rerun`).
- [x] Diff two runs of the same component — structural JSON diff (added/removed/changed),
      `lib/diff.ts` + `DiffView`, selectable on `/history`.
- [x] **Run twice**: `POST /api/actions/run-twice` fires back-to-back, persists both,
      diffs return values, and labels the outcome — identical / differs only in
      timestamps+IDs / materially different (`classifyRunTwice` heuristic).
- **Stop criteria:** history list, re-run, pairwise diff, and run-twice labelling.
- **Note:** run-twice diffs `ret` (the meaningful payload). The idempotency
  heuristic flags volatile *keys* (id/ts/date/token/…) and volatile *values*
  (ISO dates, UUIDs, long hex/epoch) — tune as real actions reveal edge cases.

## Phase 6 — Notebook ✅ DONE

- [x] Markdown scratchpad per component, saved locally (SQLite `notebooks`).
- [x] Edit/preview toggle; debounced autosave; tiny dependency-free markdown
      renderer (`lib/markdown.ts`, HTML-escaped first for safety).
- **Stop criteria:** notes persist per component.
- **Verified live:** notebook PUT/GET roundtrip persisted with `updatedAt`.

---

## End-to-end status

Verified live (real credentials): token mint path, `accounts.list`,
`actions.list` (42 GitHub actions), `actions.retrieve` (real configurable_props),
notebook + runs persistence. **Not yet exercised live:** connecting an account
and actually running an action (needs a connected account) — which also
validates remoteOptions / useQuery / reloadProps / run / run-twice against a real
third party. Connect a GitHub account and run `github-create-issue` to close this.

---

## Discrepancy log (docs vs reality — the valuable output)

Verified against `@pipedream/sdk` **v2.5.0**.

1. **No separate `auth_provision_id`.** The account `id` *is* the `apn_…` value;
   app props take `{ authProvisionId: account.id }`. Stored once, used both ways.
2. **Account listing is `accounts.list({ externalUserId })`**, not the docs'
   `listByExternalUser`. Returns a paginated `Page` (async-iterable, `.data`).
3. **`tokens.create({ externalUserId })`** → `{ token, expiresAt, connectLinkUrl }`;
   `token` is a plain string (type `ConnectToken = string`).
4. **App slug** is `account.app.nameSlug` (+ `name`, `imgSrc`), not a top-level field.
5. **Run response** shape is `{ ret, exports, os, stash_id }` — no top-level
   `$summary` (it lives at `exports.$summary`) and no `observations`/`logs` keys
   (logs come back as `os`). *(To confirm live in Phase 4.)*
6. **`reloadProps`** returns `{ dynamicProps: { id, configurableProps }, errors,
   observations }` — the `dynamicProps.id` (dynamic_props_id) must be threaded into
   subsequent `configureProp`/`run` calls. *(To confirm live in Phase 3.)*
7. **Mixed casing within one payload:** wrapper snake_case
   (`configurable_props`, `component_type`) but prop *flags* camelCase
   (`remoteOptions`, `useQuery`, `reloadProps`, `withLabel`). *(To confirm live.)*
