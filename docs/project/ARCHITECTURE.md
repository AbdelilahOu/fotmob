# Architecture

Bun workspaces monorepo on Cloudflare Workers. Why: [DECISIONS](DECISIONS.md).

## Layout

| Path              | Role                                                                                                                                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`        | Solid 2 static SPA (ADR-004). `index.html` → `src/index.tsx` → `App.tsx`. Filesystem routes in `src/routes`, screens in `src/features/<feature>/`, UI wrappers in `src/components/ui`, i18n in `src/i18n`. Dev `:3001`. |
| `apps/server`     | Hono app for `/api/*` plus the `LiveMatch` Durable Object. Thin `src/index.ts`, routes in `src/http/`, middleware in `src/http/middleware/`, DO and poll schedule in `src/live/`. evlog logging.                        |
| `packages/espn`   | Pure TypeScript shared by the browser and server: league allow-list, parsers for scoreboard, standings, summary, plays and goal buildup, plus the live WebSocket protocol (`live.ts`). No I/O.                          |
| `packages/infra`  | Alchemy stack (`alchemy.run.ts`): one `Website.StaticSite` Worker (`fotmob-<stage>`) with one SQLite-backed `LiveMatch` Durable Object (`LIVE_MATCH`). No other Cloudflare resources.                                   |
| `packages/config` | Shared `tsconfig.base.json`.                                                                                                                                                                                            |
| `scripts`         | Web and Worker bundle-size guards (run in CI).                                                                                                                                                                          |

## Request flow

```text
Browser ──► app Worker (one origin)
│            ├─ /api/*      → Hono (apps/server)
│            │                 ├─ /api/health → "OK"
│            │                 ├─ /api/espn/:league/… → allow-list → Cache API → site.api.espn.com
│            │                 │    scoreboard[?dates=YYYYMMDD] | summary?event=<id> | standings
│            │                 │                            (bytes streamed, never parsed)
│            │                 └─ /api/live/:league/:id → allow-list → LiveMatch DO (${league}:${id})
│            │                      WebSocket upgrade → hibernatable sockets + alarm polling
│            │                      summary via shared Cache API → SHA-256 → parse/diff on change
│            └─ everything else → Cloudflare asset layer (apps/web/dist, SPA fallback);
│                                 never invokes the Worker
└─────────► sports.core.api.espn.com (plays, cross-origin, CORS `*`): fetched by the browser
             directly, because the plays host answers 403 to Workers and Durable Objects (ADR-010, ADR-012)
```

The browser fetches scoreboard, summary and standings JSON through `/api`, receives live score,
status and key-event updates over WebSocket from `LiveMatch` (ADR-012), and fetches plays
straight from ESPN; `packages/espn` holds the pure parsing and live-diff logic. The HTTP proxy
routes never parse JSON, and `LiveMatch` hashes the summary body with SHA-256 before parsing so
CPU stays far below the 10 ms limit.

### `/api/espn` routes

| Route                                         | Upstream (`site.api.espn.com`)                      | Edge + browser cache                                 |
| --------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------- |
| `/api/espn/:league/scoreboard`                | `apis/site/v2/sports/soccer/:league/scoreboard`     | 60 s (current matchday + `leagues[0].calendar`)      |
| `/api/espn/:league/scoreboard?dates=YYYYMMDD` | same, `?dates=` (one day)                           | 6 h for days ≥ 2 days before today (UTC), else 60 s  |
| `/api/espn/:league/summary?event=<id>`        | `apis/site/v2/sports/soccer/:league/summary?event=` | 60 s; cached copy 6 h once the match state is `post` |
| `/api/espn/:league/standings`                 | `apis/v2/sports/soccer/:league/standings`           | 10 min                                               |

`:league` must be one of the five slugs (`isLeague`), `event` numeric, `dates` a real date;
anything else is 400, an unknown path 404, an upstream failure 502 JSON (logged with status
only). Code: `apps/server/src/http/espn/`; `fetch` and the cache are injectable
(`createApp({ espn: { fetch, cache } })`), and without `caches` (Bun, tests) nothing is cached.
Responses carry `x-cache: HIT|MISS`.

### `/api/live/:league/:id` (`LiveMatch` Durable Object)

- **Validation & routing:** `apps/server/src/http/live/routes.ts` checks `isLeague(:league)` and
  numeric `isEventId(:id)` (400 otherwise) and requires `Upgrade: websocket` (426 otherwise)
  before addressing the `LIVE_MATCH` Durable Object named `${league}:${id}`. Security-headers
  middleware skips `101` responses so the WebSocket upgrade is preserved.
- **Hibernatable WebSockets:** `apps/server/src/live/live-match.ts` accepts sockets via
  `ctx.acceptWebSocket` and registers a runtime auto-response (`ping` → `pong`) so keepalives do
  not wake the object. Each socket stores `{ ready: boolean }` in its attachment to track whether
  it has received the initial `snapshot`.
- **Cache reuse & SHA-256 short-circuit:** `refresh()` fetches the match summary through
  `fetchSummaryText` (`apps/server/src/http/espn/fetcher.ts`), sharing the Cache API keys and
  TTLs with `/api/espn/:league/summary`. It hashes the response text with `SHA-256`; when the
  hash matches the stored hash, JSON parsing is skipped completely.
- **Diffing & protocol:** When the hash changes, the DO parses with `parseSummary`, builds
  `LiveState` (`liveStateOf` + `summaryClock`), computes `liveDiff` (`packages/espn/src/live.ts`),
  broadcasts `status` / `score` / `event` frames to already-ready sockets, persists `{ state,
  hash }` in SQLite-backed DO storage, and sends `snapshot` to any waiting sockets. On upstream
  failure or bad data, it sends `{ type: "error", reason }`, keeps sockets open, and logs via
  evlog without upstream payloads.
- **Alarm cadence (`apps/server/src/live/schedule.ts`):**
  - `in` (live): every 25 s (`LIVE_POLL_MS`).
  - `pre` (before kickoff): at kickoff, clamped between 25 s and 5 min (`PRE_POLL_MAX_MS`).
  - Upstream error or no state yet: retry in 30 s (`ERROR_RETRY_MS`).
  - `post` (final) or 0 open sockets (idle): `deleteAlarm()` stops polling immediately; subsequent
    connects for a `post` match are served straight from storage without fetching ESPN.

## Dev

`bun run dev:server` runs `alchemy dev` (the Worker plus the built web app on `:3000`);
`bun run dev:web` runs `vp dev` on `:3001` with HMR and proxies `/api` to `VITE_SERVER_URL`
(default `http://localhost:3000`).

## Where code goes

- ESPN URL building, allow-listing and caching: `apps/server/src/http/espn/`.
- Live WebSocket route and `LiveMatch` Durable Object: `apps/server/src/http/live/` and
  `apps/server/src/live/`.
- Anything that reads ESPN JSON or defines the live protocol: `packages/espn/src/`, with fixture
  tests.
- Screens: `apps/web/src/features/<feature>/`; a route file only re-exports its screen.
- Styled controls: `apps/web/src/components/ui/`; tokens: `apps/web/src/styles.css` `@theme`.
