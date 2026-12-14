# AGENTS.md

Instructions for every agent working in this repository. Read this first, then only the
`docs/project/` files your issue needs.

## Project

Goal Replays: a full-match app for the top five European leagues (Premier League, LaLiga,
Serie A, Bundesliga, Ligue 1): league pages with fixtures and table, and match pages with a 2D
replay of the whole match (pitch, event feed, timeline, speed-up), from ESPN's public JSON
feed. No users, no stored data, no background work. See
[PRODUCT_OVERVIEW](docs/project/PRODUCT_OVERVIEW.md).

## Context docs

| File                                                         | Read when                        |
| ------------------------------------------------------------ | -------------------------------- |
| [ARCHITECTURE](docs/project/ARCHITECTURE.md)                 | Any code change                  |
| [DATA_SOURCES](docs/project/DATA_SOURCES.md)                 | Anything touching the ESPN feed  |
| [DEVELOPMENT_WORKFLOW](docs/project/DEVELOPMENT_WORKFLOW.md) | Starting or finishing an issue   |
| [DECISIONS](docs/project/DECISIONS.md)                       | Before changing structure/stack  |
| [DEPLOYMENT](docs/project/DEPLOYMENT.md)                     | Deploying, Cloudflare, free plan |
| [ROADMAP](docs/project/ROADMAP.md)                           | Planning, picking scope          |
| [ACTIVE_WORK](docs/project/ACTIVE_WORK.md)                   | Checking what is in flight       |
| [SESSION_HANDOFF](docs/project/SESSION_HANDOFF.md)           | Ending a session                 |

## Stack rules

- **Runtime:** Cloudflare Workers, **Free plan only** (10 ms CPU per request, no paid services).
  One Worker: Cloudflare's asset layer serves the `apps/web` build; only `/api/*` runs the Hono
  code in `apps/server` (ADR-004).
- **Frontend:** static SPA, no SSR. Solid 2 (`solid-js` / `@solidjs/web` 2.x), `@solidjs/router`,
  filesystem routes in `apps/web/src/routes`, screens in `apps/web/src/features/<feature>/`,
  `@tanstack/solid-query`, Tailwind 4. Solid 2 APIs only; do not copy Solid 1.x or React patterns.
- **API:** plain Hono routes in `apps/server/src/http/`. The proxy streams ESPN bytes through
  unparsed; it never parses JSON (CPU budget). Thin `src/index.ts`. Plays are not proxied: the
  browser fetches them from `sports.core.api.espn.com` directly (ADR-010).
- **Parsing:** pure, browser-side code in `packages/espn` (matches, goals, plays, coordinates,
  buildup rule), unit-tested against trimmed ESPN fixtures, never against the live feed.
- **Infra:** Alchemy 2 (`packages/infra/alchemy.run.ts`). No `wrangler.toml` / wrangler config.
- **Tooling:** Bun (package manager/runtime), Vite+ (`vp`) for dev, build, lint, fmt and tests.
- **Logging:** evlog. No `console.*` in server code; never log secrets or upstream payloads.
- **Env:** varlock. Each app owns a `.env.schema`; run `bun run env:generate` after editing one.
  The app has no secrets; never commit any.
- **Dependencies:** pin exact versions for pre-release packages (beta/rc). Ask before adding a
  new top-level dependency that the issue does not call for.
- **Data honesty:** ESPN gives ball events only, not the 22 players' positions. Never invent
  positions or events the feed does not contain.

## UI SDK

`@ui-sdk/solid` and `@ui-sdk/core` are installed in `apps/web`, so the paths below are relative
to `apps/web/`.

Before using ui-sdk:

1. Follow the `ui-sdk` skill if it is installed.
2. Read `node_modules/@ui-sdk/solid/docs/llms.txt`.

To build a new component, also search `node_modules/@ui-sdk/solid/docs/core.md` by heading, and
read `rendering.md` in the same folder.

- Use UI SDK for interaction behaviour (focus, keyboard, overlays, menus, selects…). Do not
  hand-roll these. Components are unstyled; style them with Tailwind and the design tokens.
- Vite excludes `@ui-sdk/core` from `optimizeDeps`. Never install the React adapter.
- Styled wrappers live in `apps/web/src/components/ui` (import from `~/components/ui`), tokens in
  `apps/web/src/styles.css` `@theme` (ADR-006). Add a wrapper there before styling a new part.

## Testing

New tests are optional for now (ADR-011, owner decision); keep the existing ones passing.
Run `bun run test` (all packages) or `vp test` inside one package. Import test APIs from
`vite-plus/test`, never from `vitest`. Test files sit next to the code as `*.test.ts(x)`.

| Test type    | How                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------- |
| Unit         | Plain functions. ESPN parsing uses fixtures in `packages/espn/test/fixtures` (trimmed captures).     |
| Hono route   | `createApp().request(url)` in-process; stub `fetch` and the cache, never call ESPN.                  |
| UI component | `apps/web`, happy-dom + `@solidjs/testing-library`; `renderWithI18n` from `~/test/render-with-i18n`. |
| Scripts      | `bunx vp test run scripts` (bundle-size guards).                                                     |

No browser E2E suite (ADR-009): the app is small and the routes and parsing are unit-tested.

## i18n

- All UI text goes through `useI18n().t("key")` from `~/i18n`; English
  (`apps/web/src/i18n/dictionaries/en.ts`) is the only and source dictionary for now. Use
  `{name}` placeholders and plural objects (`{ one, other }`). Format numbers and dates with
  `formatNumber` / `formatDate`, never by hand.
- Use logical Tailwind utilities so a right-to-left language can be added later: `ms-*`/`me-*`,
  `ps-*`/`pe-*`, `start-*`/`end-*`, `text-start`/`text-end`, `border-s`/`border-e`. Not
  `ml/mr`, `pl/pr`, `left/right`, `text-left/right`. The pitch replay is a drawing, not text:
  it keeps its own fixed coordinate system and does not mirror.

## Workflow

GitHub issue → isolated worktree session → branch → PR. Details in
[DEVELOPMENT_WORKFLOW](docs/project/DEVELOPMENT_WORKFLOW.md).

- Branch names: `feat|fix|refactor|docs/<issue>-<slug>`, e.g. `feat/3-proxy-worker`.
- PR body: `Closes #<issue>`, a summary, checks run and the issue's acceptance criteria as a
  checklist.
- Only the main (orchestrator) session merges, after review. One implementation session at a
  time when issues touch the same module.
- Stay inside the issue's scope; list unrelated problems as follow-ups.
- Never claim an issue, branch, PR, test or merge exists unless the operation succeeded.

## Definition of done

- Acceptance criteria of the issue are met.
- `bun run check` passes (`vp check` + type checks). Keep `vp fmt` output.
- `bun run test` passes (existing tests; new tests optional for now, ADR-011) and
  `bun run build` passes.
- No secrets in code, logs, fixtures or docs.
- Docs updated when architecture, decisions, data source or workflow change.
- PR opened against `main`, not merged by the implementing session.
