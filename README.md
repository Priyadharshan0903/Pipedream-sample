# Pipedream Component Playground

Postman, but the request is a Pipedream component. A learning tool for the
Pipedream Connect **consumer** API: connect a real third-party account, browse
the actions for that app, fill in their props by hand, run them, and inspect
what happened.

Built **without** `@pipedream/connect-react` — every prop control is hand-written.

## Stack

- Next.js (App Router) + TypeScript
- SQLite (`better-sqlite3`) — stores **pointers only**; Pipedream holds all credentials
- `@pipedream/sdk` v2 — server client for API calls, browser client for the Connect popup

## API surface targeted

We target the **SDK** (camelCase: `externalUserId`, `configuredProps`, `propName`)
on the server, and funnel every consumer call through our own route handlers so
the client secret never reaches the browser. The browser SDK is used only for
`connectAccount()`.

## Setup

1. Copy the env template and fill in your Pipedream Connect credentials:

   ```
   cp .env.local.example .env.local
   ```

   | Var | What it is |
   |-----|------------|
   | `PIPEDREAM_CLIENT_ID` | OAuth client id from your Pipedream project |
   | `PIPEDREAM_CLIENT_SECRET` | OAuth client secret (server-only, never sent to browser) |
   | `PIPEDREAM_PROJECT_ID` | `proj_…` |
   | `PIPEDREAM_PROJECT_ENVIRONMENT` | `development` or `production` |
   | `PIPEDREAM_EXTERNAL_USER_ID` | *(optional)* pin the external_user_id; otherwise a UUID is generated + persisted |

2. Install + run:

   ```
   npm install
   npm run dev
   ```

   Open http://localhost:3000.

## Notes on API discrepancies (docs vs reality, SDK v2.5.0)

- The account's `id` (`apn_…`) **is** the `auth_provision_id` — there is no
  separate field. Stored once, used both ways.
- The SDK method is `accounts.list({ externalUserId })`, **not**
  `listByExternalUser` as the docs describe.
- `tokens.create({ externalUserId })` returns `{ token, expiresAt, connectLinkUrl }`;
  `token` is a plain string.
- App slug lives at `account.app.nameSlug`, not a top-level field.

More discrepancies are documented inline as they come up in later phases.
