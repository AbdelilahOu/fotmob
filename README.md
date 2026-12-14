# Goal Replays

Every goal from the top five European leagues, with the scorer, the assist and a 2D replay of
the buildup. Data comes from ESPN's public JSON feed (unofficial). Runs on the Cloudflare Workers
Free plan.

## Layout

| Path              | What                                                            |
| ----------------- | --------------------------------------------------------------- |
| `apps/web`        | Solid 2 static SPA (Vite+, Tailwind 4, UI SDK)                  |
| `apps/server`     | Hono Worker: `/api/*`, ESPN proxy                               |
| `packages/espn`   | Browser-side ESPN parsing and buildup logic (pure, unit-tested) |
| `packages/infra`  | Alchemy 2 stack: one Worker with static assets                  |
| `packages/config` | Shared `tsconfig.base.json`                                     |

## Develop

```bash
bun install
bun run dev:server   # alchemy dev: the Worker + built web app on http://localhost:3000
bun run dev:web      # vp dev with HMR on http://localhost:3001, proxies /api to :3000
```

## Verify

```bash
bun run check   # lint, format check, type checks
bun run test    # unit tests in every package
bun run build
```

Docs: [AGENTS.md](AGENTS.md) and [docs/project/](docs/project/).
