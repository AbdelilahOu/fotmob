# Architecture

Bun workspaces monorepo on Cloudflare Workers. Why: [DECISIONS](DECISIONS.md).

## Layout

| Path              | Role                                                                                                                                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`        | Solid 2 static SPA (ADR-004). `index.html` → `src/index.tsx` → `App.tsx`. Filesystem routes in `src/routes`, screens in `src/features/<feature>/`, UI wrappers in `src/components/ui`, i18n in `src/i18n`. Dev `:3001`. |
| `apps/server`     | Hono app for `/api/*`. Thin `src/index.ts`, app and routes in `src/http/`, middleware in `src/http/middleware/`. evlog logging.                                                                                         |
| `packages/espn`   | Pure TypeScript imported by the browser: league allow-list now; parsing of matches, fixtures, standings, events, plays and coordinates next (ROADMAP #4). No I/O.                                                       |
| `packages/infra`  | Alchemy stack (`alchemy.run.ts`): one `Website.StaticSite` Worker, fixed name `fotmob-<stage>`. No other Cloudflare resources.                                                                                          |
| `packages/config` | Shared `tsconfig.base.json`.                                                                                                                                                                                            |
| `scripts`         | Web and Worker bundle-size guards (run in CI).                                                                                                                                                                          |

## Request flow

```text
Browser ──► app Worker (one origin)
│            ├─ /api/*      → Hono (apps/server)
│            │                 ├─ /api/health → "OK"
│            │                 └─ /api/espn/:league/… → allow-list → Cache API → site.api.espn.com
│            │                      scoreboard[?dates=YYYYMMDD] | summary?event=<id> | standings
│            │                                              (bytes streamed, never parsed)
│            └─ everything else → Cloudflare asset layer (apps/web/dist, SPA fallback);
│                                 never invokes the Worker
└─────────► sports.core.api.espn.com (plays, cross-origin, CORS `*`): fetched by the browser
             directly, because the plays host answers 403 to Workers (ADR-010)
```

The browser fetches scoreboard, summary and standings JSON through `/api`, and plays straight
from ESPN; `packages/espn` parses all of it client-side. The Worker stays far below the 10 ms
CPU limit, and the parsing logic is unit-tested in isolation.

A match page loads in stages (#5; no Durable Object or WebSocket, ADR-010):

1. Summary via `/api/espn/:league/summary`: header, lineups, key events and timeline markers.
2. Plays page 1 from `sports.core.api.espn.com` (`limit=1000&page=1`): playback can start.
3. Remaining pages (`pageCount`) in the background, appended to the timeline as they land.
4. Solid Query caches pages by league, event and page; finished matches never refetch.
5. Live matches poll only the last plays page (and the summary) every 30–60 s, paused while the
   tab is hidden, and stop once the match is final.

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

## Dev

`bun run dev:server` runs `alchemy dev` (the Worker plus the built web app on `:3000`);
`bun run dev:web` runs `vp dev` on `:3001` with HMR and proxies `/api` to `VITE_SERVER_URL`
(default `http://localhost:3000`).

## Where code goes

- ESPN URL building, allow-listing and caching: `apps/server/src/http/espn/`.
- Anything that reads ESPN JSON: `packages/espn/src/`, with fixture tests.
- Screens: `apps/web/src/features/<feature>/`; a route file only re-exports its screen.
- Styled controls: `apps/web/src/components/ui/`; tokens: `apps/web/src/styles.css` `@theme`.
