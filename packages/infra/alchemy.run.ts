import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import * as Effect from "effect/Effect";
import "varlock/auto-load";

import { appWorkerName } from "./names";

/**
 * One Worker for the whole app (ADR-004): Cloudflare's asset layer serves the static web build
 * (`apps/web/dist`), and only `/api/*` runs the Hono proxy (`apps/server/src/index.ts`). Static
 * asset requests never invoke the Worker, so they cost no Worker CPU or request quota.
 * One SQLite-backed Durable Object class, `LiveMatch` (#10, ADR-012): one per live match, pushing
 * score, status and key events over WebSockets. Free plan only: SQLite-backed Durable Objects
 * and no D1, R2, Queues, cron, KV or AI bindings.
 */
export const app = Effect.gen(function* () {
  const stage = yield* Alchemy.Stage;
  return yield* Cloudflare.Website.StaticSite("app", {
    name: appWorkerName(stage),
    main: "../../apps/server/src/index.ts",
    cwd: "../../apps/web",
    command: "bun run build",
    outdir: "dist",
    // Rebuild when the web app or the shared parsing package changes.
    memo: {
      include: ["**/*", "../../packages/espn/src/**"],
      lockfile: true,
    },
    assets: {
      runWorkerFirst: ["/api/*"],
      // Deep links (`/2026-12-13/...`) boot the SPA.
      notFoundHandling: "single-page-application",
    },
    // Async (non-Effect) Worker: a plain Durable Object class is declared under `env` (with
    // `bindings` nothing is registered). `Cloudflare.DurableObject` is SQLite-backed by default,
    // the only kind the Free plan allows. The class is exported from apps/server/src/index.ts.
    env: {
      LIVE_MATCH: Cloudflare.DurableObject("LiveMatch"),
    },
    compatibility: {
      flags: ["nodejs_compat"],
    },
    dev: {
      port: 3000,
    },
  });
});

export default Alchemy.Stack(
  "fotmob",
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    const worker = yield* app;
    // Printed by `alchemy deploy`; the deploy workflow's smoke check reads `url`.
    return { url: worker.url };
  }),
);
