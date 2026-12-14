# Deployment

One Cloudflare Worker per stage (`fotmob-<stage>`), on the **Workers Free plan**. No D1, R2,
KV, Queues, cron, AI or custom domain (ADR-009). Served at
`https://fotmob-<stage>.<account subdomain>.workers.dev`.

## Free plan limits that matter

- 10 ms CPU per request: the Worker only streams ESPN bytes and never parses JSON; static assets
  bypass it entirely (ADR-004).
- 100,000 Worker requests per day: cache ESPN responses (Cache API) and fetch only on demand.
- 3 MB compressed Worker size: guarded at 1 MB by `scripts/server-bundle-size.ts`.
- Cache API is per data centre and best-effort; treat it as a saving, not as storage.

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
