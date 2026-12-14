# Architecture

Bun workspaces monorepo on Cloudflare Workers. Why: [DECISIONS](DECISIONS.md).

## Layout

| Path              | Role                                                                                                                                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`        | Solid 2 static SPA (ADR-004). `index.html` → `src/index.tsx` → `App.tsx`. Filesystem routes in `src/routes`, screens in `src/features/<feature>/`, UI wrappers in `src/components/ui`, i18n in `src/i18n`. Dev `:3001`. |
| `apps/server`     | Hono app for `/api/*`. Thin `src/index.ts`, app and routes in `src/http/`, middleware in `src/http/middleware/`. evlog logging.                                                                                         |
| `packages/espn`   | Pure TypeScript imported by the browser: league allow-list now; parsing of matches, goals, plays, coordinates and the buildup rule next (ROADMAP #4). No I/O.                                                           |
| `packages/infra`  | Alchemy stack (`alchemy.run.ts`): one `Website.StaticSite` Worker, fixed name `fotmob-<stage>`. No other Cloudflare resources.                                                                                          |
| `packages/config` | Shared `tsconfig.base.json`.                                                                                                                                                                                            |
| `scripts`         | Web and Worker bundle-size guards (run in CI).                                                                                                                                                                          |

## Request flow

```text
Browser ──► app Worker (one origin)
             ├─ /api/*      → Hono (apps/server)
             │                 ├─ /api/health → "OK"
             │                 └─ /api/espn/* (issue #3) → allow-list → Cache API → ESPN
             │                                              (bytes streamed, never parsed)
             └─ everything else → Cloudflare asset layer (apps/web/dist, SPA fallback);
                                  never invokes the Worker
```

The browser fetches raw ESPN JSON through `/api`, then `packages/espn` parses it client-side:
the Worker stays far below the 10 ms CPU limit, and the parsing logic is unit-tested in isolation.

## Dev

`bun run dev:server` runs `alchemy dev` (the Worker plus the built web app on `:3000`);
`bun run dev:web` runs `vp dev` on `:3001` with HMR and proxies `/api` to `VITE_SERVER_URL`
(default `http://localhost:3000`).

## Where code goes

- ESPN URL building, allow-listing and caching: `apps/server/src/http/`.
- Anything that reads ESPN JSON: `packages/espn/src/`, with fixture tests.
- Screens: `apps/web/src/features/<feature>/`; a route file only re-exports its screen.
- Styled controls: `apps/web/src/components/ui/`; tokens: `apps/web/src/styles.css` `@theme`.
