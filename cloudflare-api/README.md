# Delight Vendor Logs — Cloudflare API scaffold

This directory is an isolated backend deployment target for the existing Delight Vendor Logs repository.

## Current scope

- Cloudflare Worker entry point: `src/index.js`
- Wrangler configuration: `wrangler.jsonc`
- Health endpoint: `GET /health`
- No database binding is configured.
- No customer, wallet, order, payment, provider, authentication, or admin routes have been migrated.
- The live website and existing static-assets Worker are not changed by this scaffold.

## Deployment target

Create a **separate** Cloudflare Worker named `delight-vendor-logs-api` and connect it to the dedicated backup branch:

`backup/supabase-live-export-2026-12-07`

For a Git-connected Worker, set the root directory to `/cloudflare-api`, leave the build command empty, and use:

```sh
npx wrangler deploy
```

Wrangler reads `wrangler.jsonc` from this directory. Do not change the existing `delight-vendor-logs` static-assets Worker or its `main` production branch.

## Before application migration

1. Export and review the complete Postgres schema, constraints, indexes, views, SQL functions, triggers, RLS policies, and scheduled jobs.
2. Export and map every live Edge Function. Inspect source for credentials; never commit secret values.
3. Design D1 schema and migration scripts based on the actual Postgres schema, not guessed table structures.
4. Plan Auth/session replacement and user migration safely; do not copy password hashes or tokens blindly.
5. Migrate Storage objects and access controls if required.
6. Implement and test payment verification, wallet ledger, order lifecycle, provider integrations, admin permissions, and idempotency.
7. Only consider production cutover after reconciliation and end-to-end tests.

## Secrets

Add secrets only in the Cloudflare Worker dashboard under Settings → Variables and Secrets. Never commit secret values, put them in frontend code, or send them in chat.

This scaffold is intentionally health-only. It must not be used as the production API until the application migration is complete.
