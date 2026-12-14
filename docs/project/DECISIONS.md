# Decisions

Short records. Newest last. Format: context → decision → consequence.

## ADR-001 — Reuse the AusbildungNavigator skeleton (#1)

- **Context:** The repo started as a Better-T-Stack scaffold (Solid SSR, Hono, oRPC, Better Auth,
  Drizzle on D1). A sibling project already settled conventions on the same stack.
- **Decision:** Copy its skeleton and conventions: Bun workspaces (`apps/*`, `packages/*`),
  catalog versions in the root `package.json`, Vite+ (`vp`) for dev/build/lint/fmt/tests, tests
  next to the code (`vite-plus/test`), shared `tsconfig.base.json`, varlock `.env.schema` per
  app, evlog, bundle-size guards, pinned-SHA CI and deploy workflows, the issue → worktree → PR
  workflow. No domain code.
- **Consequence:** Same muscle memory across projects; what this app does not need is removed
  (ADR-009).

## ADR-002 — UI SDK Solid adapter, pinned

- **Context:** `@ui-sdk/solid` requires Solid 2 and is in beta.
- **Decision:** UI SDK for interaction behaviour, unstyled, exact versions
  (`0.1.0-beta.25`). No React adapter. `@ui-sdk/core/layer.css` is imported before Tailwind.
- **Consequence:** Upgrades are deliberate; rules in [AGENTS.md](../../AGENTS.md#ui-sdk).

## ADR-003 — Alchemy for infrastructure, fixed Worker name

- **Context:** Cloudflare resources need to be declared in code; Alchemy 2 is beta.
- **Decision:** Everything in `packages/infra/alchemy.run.ts`, no wrangler config. Pin Alchemy
  and Effect exactly. The Worker is named `fotmob-<stage>` (`names.ts`) so its workers.dev URL
  is stable across deploys. No custom domain until asked.
- **Consequence:** `bun run deploy` / the deploy workflow are the only way to change Cloudflare.

## ADR-004 — Static SPA served by the proxy Worker, no SSR (#1)

- **Context:** Workers Free allows 10 ms CPU per request. Every page shows public data that the
  browser fetches anyway; there is no login, no per-user HTML and no SEO need. SSR would spend
  CPU on every page view and add a second Worker (or cross-origin calls) for the API.
- **Decision:** `apps/web` builds a client-only SPA (`index.html`, `render()`). One Worker
  (`Website.StaticSite`): Cloudflare's asset layer serves `apps/web/dist` with
  `single-page-application` fallback, and `runWorkerFirst: ["/api/*"]` sends only API calls to
  the Hono code from `apps/server`. ESPN JSON goes through the Worker unparsed; the browser
  parses it with `packages/espn`.
- **Consequence:** Static requests cost no Worker CPU or request quota; one origin, so no CORS
  and no service binding for our own API. First paint waits for JS (~42 kB gzip today). Revisit
  if SSR ever clearly fits (e.g. shareable match pages needing previews). Exception: plays are
  fetched by the browser straight from ESPN, cross-origin (ADR-010).

## ADR-005 — No variables or secrets

- **Context:** The feed needs no key and the app stores nothing.
- **Decision:** The Worker has no env vars or secrets. `apps/server/.env.schema` holds only
  `NODE_ENV`; `apps/web/.env.schema` adds the dev-only `VITE_SERVER_URL` (Vite's `/api` proxy
  target). CI sets no app env vars; deploy needs only `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID`.
- **Consequence:** Nothing to rotate or leak. A future variable goes into the schema first.

## ADR-006 — Design tokens in Tailwind `@theme`, styled wrappers over UI SDK

- **Context:** UI SDK gives behaviour and ARIA, no styles.
- **Decision:** Tokens in one `@theme` block in `apps/web/src/styles.css` (canvas/surfaces, ink,
  primary, status colours, radii, shadows, type sizes). Styled wrappers in
  `apps/web/src/components/ui/`, exported from `~/components/ui`. Only the wrappers in use are
  kept (button, field, select, date input, layout, states); add more when a screen needs them.
  Logical direction utilities only.
- **Consequence:** Screens compose wrappers and never style UI SDK parts directly.

## ADR-007 — Own typed i18n module, English only

- **Context:** English only for now, more languages later.
- **Decision:** Keep the sibling project's small typed module (`t()` keys and placeholders
  inferred from the source dictionary, `Intl` plurals and formatting) with `en` as the source
  dictionary. Locale resolved in the browser: `localStorage` choice → `navigator.languages` →
  `en`; the provider sets `<html lang dir>`.
- **Consequence:** Adding a language = a dictionary file + `LOCALES` entry (+ RTL set if needed).

## ADR-008 — ESPN's public JSON feed, parsed in the browser

- **Context:** Goals, assists and ball events with coordinates are needed for free. ESPN's
  public endpoints provide them without a key but are unofficial ([DATA_SOURCES](DATA_SOURCES.md)).
- **Decision:** Use them. The Worker allows only the five league slugs and numeric ids, streams
  the response through and caches it with the Cache API (short TTL for today, longer for
  finished days). All interpretation (goals, coordinates, buildup) lives in `packages/espn` and
  is tested against trimmed captured fixtures, never the live feed.
- **Consequence:** If ESPN changes the format, fixtures plus a new capture show what broke. If
  ESPN blocks Cloudflare, the app has no data; we do not work around a block. This already
  happened for the plays host: the Worker proxies scoreboard, summary and standings only, and
  the browser fetches plays itself (ADR-010). A finished summary is recognised for its longer
  cache lifetime by a substring search after the response is sent, never by parsing JSON.

## ADR-009 — Removed from the scaffold and the reference (#1)

- **Context:** The app has no users, no stored data and no background work, and must stay on
  the Free plan. The scaffold and the reference carried much more.
- **Decision:** Removed, not stubbed:
  - Database: `packages/db`, Drizzle, drizzle-kit, D1, migrations, `db:generate`, test-database
    helpers, D1 index/restore scripts.
  - Auth: `packages/auth`, Better Auth, `BETTER_AUTH_*`, `/api/auth/*`, session guard, login
    and sign-up screens, protected procedures, ownership tests.
  - API layer: oRPC, `packages/api`, `/rpc`, OpenAPI reference, CORS (one origin now).
  - SSR: `Document.tsx`, web middleware, web Worker shim (ADR-004).
  - Cloudflare resources: R2, Queues and DLQs, cron triggers, Workers AI, Gmail/OAuth secrets,
    custom-domain logic, all `INGESTION_*` / `EXTRACTION_*` / `GENERATION_*` / `ASSISTANT_*`
    vars and neuron budgets.
  - Uptime workflow and script, perf/studio benchmarks, `bts.jsonc` (Better-T-Stack metadata
    describing the removed stack).
  - Browser E2E (Playwright): skipped by owner decision for a lightweight project; the Worker
    routes and parsing are covered by unit tests and the deploy smoke check.
  - UI wrappers and locales the app does not use (dialog, menu, tabs, toast, …; fr/ar/de).
- **Consequence:** Re-adding any of these is a new issue and ADR. The reference project still
  shows how they were built.

## ADR-010 — Plays fetched by the browser, straight from ESPN (#2, #3)

- **Context:** Spike #2 (PR #7): from a deployed Worker, `site.api.espn.com` (scoreboard,
  summary) answers 200, but `sports.core.api.espn.com` (plays) answers **403** (118-byte
  `text/html`, colo MAD, two runs), while the same URL is 200 from a home connection. A real
  browser on `https://fotmob-prod.ar7al.workers.dev` fetches plays fine: the host sends
  `Access-Control-Allow-Origin: *`, 200, ~2.8 s for 1000 items.
- **Decision (owner):** The browser fetches plays directly from `sports.core.api.espn.com`. The
  Worker proxies only the site API (`/api/espn/:league/{scoreboard,summary,standings}`). We do
  not work around the Worker block (no other proxy, no header tricks).
- **Consequence:** Plays are not edge-cached and depend on ESPN keeping CORS open; the browser
  caches them through TanStack Query (a finished match's plays never change). If browsers get
  blocked too, the replay has no data and the UI says so. The CSP of the web app must allow
  `connect-src https://sports.core.api.espn.com` if one is added.

## ADR-011 — Tests optional for now (owner decision, 2026-12-14)

- **Context:** The app is small and moving fast (scope widened to a full-match app); writing
  tests for every change slows the first version down.
- **Decision (owner):** New tests are not required for now. Every change must keep
  `bun run check` (lint, fmt, types) and `bun run build` green, and the existing tests passing
  (CI runs them). Tests are still welcome where they are cheap, e.g. parsing against fixtures.
- **Consequence:** Regressions in untested code are caught by review, the deploy smoke check
  and manual checks (curl, the browser). Revisit once the full-match app is in place.

## ADR-012 — Live match Durable Object (split design) (#10)

- **Context:** Live matches need real-time score, clock and key-event updates without every open
  browser polling `/api/espn` independently. A throwaway Alchemy stack (`fotmob-spike-do`: one
  Worker + one SQLite-backed Durable Object) tested ESPN from Cloudflare colos `BCN` and `LHR`
  ([#5 comment](https://github.com/AbdelilahOu/fotmob/issues/5#issuecomment-7696773668)): both
  the Durable Object and the Worker received `200` from `site.api.espn.com` (scoreboard 61.6 kB,
  summary 426 kB) and `403` (118 B `text/html`) from `sports.core.api.espn.com` (plays page 1),
  while a local machine received `200`. We do not work around the block.
- **Decision (owner, 2026-12-14):** Split live match data across two paths:
  - **Durable Object + WebSocket:** one SQLite-backed `LiveMatch` Durable Object per match
    (`${league}:${id}`) on the Workers Free plan, reachable via `GET /api/live/:league/:id`. It
    uses hibernatable WebSockets, polls `site.api.espn.com` summary through the shared Cache API
    fetcher, skips parsing via SHA-256 when the body is unchanged, and pushes JSON diffs
    (`snapshot`, `status`, `score`, `event`, `error`, plus auto-responded `ping`→`pong`).
  - **Browser:** continues to fetch play-by-play pages directly from `sports.core.api.espn.com`
    (ADR-010) and replays them locally.
- **Consequence:** Many viewers on a live match share one upstream summary poll (every 25 s
  while `in`, up to 5 min while `pre`, 30 s retry on error, stopped when `post` or idle) while
  staying well inside the Free plan's 10 ms CPU budget. Play-by-play still depends on ESPN
  keeping CORS open. Removed key events (e.g. VAR reversals) are not pushed as diff removals;
  clients receive the exact current list on reconnect `snapshot`.
