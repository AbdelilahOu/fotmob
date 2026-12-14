import { log } from "evlog";
import { evlog, type EvlogVariables } from "evlog/hono";
import { Hono } from "hono";

import { espnRoutes, type EspnDeps } from "./espn/routes";
import { liveRoutes, type LiveDeps } from "./live/routes";
import { securityHeaders } from "./middleware/security-headers";

export type AppDeps = {
  /** Upstream fetch and cache for `/api/espn/*`; stub them in tests. */
  espn?: EspnDeps;
  /** The `LiveMatch` namespace for `/api/live/*`; stub it in tests. */
  live?: LiveDeps;
};

/**
 * The Worker's HTTP surface: only `/api/*` reaches this code (`runWorkerFirst` in
 * packages/infra/alchemy.run.ts); everything else is a static asset of `apps/web`.
 */
export function createApp(deps: AppDeps = {}): Hono<EvlogVariables> {
  const app = new Hono<EvlogVariables>();

  app.use(evlog());
  app.use("*", securityHeaders());

  app.get("/api/health", (c) => c.text("OK"));
  app.route("/api/espn", espnRoutes(deps.espn));
  app.route("/api/live", liveRoutes(deps.live));

  app.notFound((c) => c.json({ error: "not_found" }, 404));
  app.onError((error, c) => {
    // Name and message only: no request body, headers or upstream payloads.
    log.error({ error: { name: error.name, message: error.message.slice(0, 300) } });
    return c.json({ error: "internal" }, 500);
  });

  return app;
}
