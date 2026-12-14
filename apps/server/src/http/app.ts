import { log } from "evlog";
import { evlog, type EvlogVariables } from "evlog/hono";
import { Hono } from "hono";

import { securityHeaders } from "./middleware/security-headers";

/**
 * The Worker's HTTP surface: only `/api/*` reaches this code (`runWorkerFirst` in
 * packages/infra/alchemy.run.ts); everything else is a static asset of `apps/web`.
 */
export function createApp(): Hono<EvlogVariables> {
  const app = new Hono<EvlogVariables>();

  app.use(evlog());
  app.use("*", securityHeaders());

  app.get("/api/health", (c) => c.text("OK"));

  app.notFound((c) => c.json({ error: "not_found" }, 404));
  app.onError((error, c) => {
    // Name and message only: no request body, headers or upstream payloads.
    log.error({ error: { name: error.name, message: error.message.slice(0, 300) } });
    return c.json({ error: "internal" }, 500);
  });

  return app;
}
