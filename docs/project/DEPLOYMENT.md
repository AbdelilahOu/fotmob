# Deployment

One Cloudflare Worker per stage (`fotmob-<stage>`) with one SQLite-backed `LiveMatch` Durable
Object (`LIVE_MATCH`, ADR-012), on the **Workers Free plan**. No D1, R2, KV, Queues, cron, AI or
custom domain (ADR-009). Served at `https://fotmob-<stage>.<account subdomain>.workers.dev`.

## Free plan limits that matter

- 10 ms CPU per request: HTTP proxy routes stream ESPN bytes without parsing JSON; `LiveMatch`
  hashes summary bodies with SHA-256 and only parses on change; static assets bypass the Worker
  entirely (ADR-004, ADR-012).
- 100,000 Worker requests per day: cache ESPN responses (Cache API) and fetch only on demand.
- SQLite-backed Durable Objects only: Workers Free allows SQLite-backed DOs (not KV-backed).
  `LiveMatch` uses hibernatable WebSockets (`ctx.acceptWebSocket` + auto-responded `ping`→`pong`)
  and stops alarms when a match is `post` or has no open sockets.
- 3 MB compressed Worker size: guarded at 1 MB by `scripts/server-bundle-size.ts`.
- Cache API is per data centre and best-effort; treat it as a saving, not as storage.

## Durable Object migration and `destroy`

- `LiveMatch` is declared in `packages/infra/alchemy.run.ts` as
  `env: { LIVE_MATCH: Cloudflare.DurableObject("LiveMatch") }` (SQLite-backed by default in
  Alchemy 2) and exported from `apps/server/src/index.ts`. Deploying applies the Cloudflare
  `new_sqlite_classes` migration automatically.
- **Warning:** `bun run destroy -- --stage <stage>` deletes the Worker **and** its `LiveMatch`
  Durable Object namespace along with all stored Durable Object data for that stage. Here the
  stored data is only cached live-match state and is safe to recreate, but treat `destroy` as
  irreversible for any DO state.

## Setup (once)

1. Create a Cloudflare API token that can edit Workers scripts for the account.
2. In GitHub, create the `production` environment (restricted to `main`) with secrets
   `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
3. Push to `main`: CI runs, then `.github/workflows/deploy.yml` runs
   `alchemy deploy --stage prod` and a smoke check (`/`, an SPA deep link, `/api/health`, an
   unknown `/api` path → 404).

## By hand

```bash
bun run deploy -- --stage prod   # needs Cloudflare credentials (env or Alchemy profile)
bun run destroy -- --stage prod
```

Rollback: run the Deploy workflow by hand with an earlier commit of `main` as `ref`.

## If ESPN blocks the Worker

Do not work around it (no rotating hosts, spoofed headers or third-party proxies). Record it in
[DATA_SOURCES](DATA_SOURCES.md) and decide with the owner.
