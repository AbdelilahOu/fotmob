import { isLeague } from "@fotmob/espn";
import type { EvlogVariables } from "evlog/hono";
import { Hono } from "hono";

import { isEventId } from "../espn/upstream";

type Env = EvlogVariables;

export type LiveDeps = {
  /**
   * The `LiveMatch` namespace. Default: the Worker's `LIVE_MATCH` binding (`c.env`). Stub it in
   * tests; it is only read after the league and id are valid.
   */
  namespace?: (env: unknown) => DurableObjectNamespace | undefined;
};

const fromEnv = (env: unknown) =>
  (env as { LIVE_MATCH?: DurableObjectNamespace } | undefined)?.LIVE_MATCH;

/**
 * `GET /api/live/:league/:id`: WebSocket upgrade to the match's `LiveMatch` Durable Object
 * (#10, ADR-012), named `${league}:${id}`. The league must be one of the five and the id numeric:
 * anything else is 400 before any Durable Object is addressed.
 */
export function liveRoutes(deps: LiveDeps = {}): Hono<Env> {
  const app = new Hono<Env>();
  const namespaceOf = deps.namespace ?? fromEnv;

  app.get("/:league/:id", async (c) => {
    const league = c.req.param("league");
    const id = c.req.param("id");
    if (!isLeague(league)) return c.json({ error: "bad_request", reason: "league" }, 400);
    if (!isEventId(id)) return c.json({ error: "bad_request", reason: "id" }, 400);
    if (c.req.header("upgrade")?.toLowerCase() !== "websocket") {
      return c.json({ error: "upgrade_required" }, 426);
    }

    const namespace = namespaceOf(c.env);
    if (!namespace) return c.json({ error: "unavailable" }, 503);

    const stub = namespace.get(namespace.idFromName(`${league}:${id}`));
    const target = new URL(c.req.url);
    target.search = `?league=${league}&event=${id}`;
    return stub.fetch(new Request(target, c.req.raw));
  });

  return app;
}
