import { isLeague, type League } from "@fotmob/espn";
import { log } from "evlog";
import type { EvlogVariables } from "evlog/hono";
import { Hono, type Context } from "hono";

import {
  isEventId,
  isFinishedSummary,
  parseEspnDate,
  scoreboardTtl,
  scoreboardUrl,
  standingsUrl,
  summaryUrl,
  TTL,
} from "./upstream";

/** The parts of the Cache API the proxy uses (`caches.default` on Workers). */
export type EspnCache = Pick<Cache, "match" | "put">;

export type EspnDeps = {
  /** Upstream fetch. Default: the global `fetch`. */
  fetch?: typeof fetch;
  /**
   * Edge cache. Default: `caches.default` when the runtime has it (Workers, `alchemy dev`),
   * otherwise no cache (Bun, tests). Pass `null` to turn caching off.
   */
  cache?: EspnCache | null;
  /** Clock for the past-day TTL. Default: `new Date()`. */
  now?: () => Date;
};

type Env = EvlogVariables;

const UPSTREAM_TIMEOUT_MS = 10_000;

/** How long the cached copy lives; may read the body for summaries (substring search only). */
type TtlRule = { ttl: number } | { fromBody: (body: string) => number };

function defaultCache(): EspnCache | null {
  const storage = (globalThis as { caches?: { default?: EspnCache } }).caches;
  return storage?.default ?? null;
}

function cacheControl(ttl: number): string {
  return `public, max-age=${ttl}`;
}

function badRequest(c: Context<Env>, reason: string) {
  return c.json({ error: "bad_request", reason }, 400);
}

/** Runs `work` after the response, via `waitUntil` on Workers; fire-and-forget elsewhere. */
function afterResponse(c: Context<Env>, work: Promise<unknown>): void {
  const guarded = work.catch((error: unknown) => {
    const name = error instanceof Error ? error.name : "unknown";
    log.warn({ espn: { cache: "put_failed", error: name } });
  });
  try {
    c.executionCtx.waitUntil(guarded);
  } catch {
    // No ExecutionContext (Bun, tests): the promise still runs.
  }
}

async function readAll(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/**
 * `/api/espn/:league/...`: an allow-listed, cached pass-through to ESPN's site API. ESPN's bytes
 * are streamed to the browser unparsed (10 ms CPU, ADR-004/ADR-008). Plays are not here: the
 * plays host refuses Workers, so the browser fetches them from ESPN directly (ADR-010).
 */
export function espnRoutes(deps: EspnDeps = {}): Hono<Env> {
  const app = new Hono<Env>();
  const upstreamFetch = deps.fetch ?? ((input, init) => fetch(input, init));
  const cache = deps.cache === undefined ? defaultCache() : deps.cache;
  const now = deps.now ?? (() => new Date());

  async function proxy(
    c: Context<Env>,
    route: string,
    league: League,
    url: string,
    browserTtl: number,
    rule: TtlRule,
  ): Promise<Response> {
    const key = new Request(url, { method: "GET" });

    const hit = await cache?.match(key);
    if (hit) {
      const headers = new Headers(hit.headers);
      headers.set("x-cache", "HIT");
      return new Response(hit.body, { status: hit.status, headers });
    }

    let upstream: Response;
    try {
      upstream = await upstreamFetch(url, {
        headers: { accept: "application/json", "accept-encoding": "gzip" },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
    } catch (error) {
      const name = error instanceof Error ? error.name : "unknown";
      log.warn({ espn: { route, league, upstream: "fetch_failed", error: name } });
      return c.json({ error: "upstream_unavailable" }, 502);
    }

    if (!upstream.ok || !upstream.body) {
      // Status only: never the upstream body.
      log.warn({ espn: { route, league, upstream: "bad_status", status: upstream.status } });
      await upstream.body?.cancel();
      return c.json({ error: "upstream_error", status: upstream.status }, 502);
    }

    // Fresh headers: the runtime already decoded gzip, so upstream `content-encoding` and
    // `content-length` would be wrong; Cloudflare re-compresses for the browser.
    const contentType = upstream.headers.get("content-type") ?? "application/json";
    const headers = new Headers({
      "content-type": contentType,
      "cache-control": cacheControl(browserTtl),
      "x-cache": "MISS",
    });

    let body = upstream.body;
    if (cache) {
      const [toBrowser, toCache] = body.tee();
      body = toBrowser;
      afterResponse(
        c,
        readAll(toCache).then((bytes) => {
          const ttl = "ttl" in rule ? rule.ttl : rule.fromBody(new TextDecoder().decode(bytes));
          return cache.put(
            key,
            new Response(bytes, {
              headers: { "content-type": contentType, "cache-control": cacheControl(ttl) },
            }),
          );
        }),
      );
    }

    return new Response(body, { status: 200, headers });
  }

  app.get("/:league/scoreboard", (c) => {
    const league = c.req.param("league");
    if (!isLeague(league)) return badRequest(c, "league");

    const dates = c.req.query("dates");
    if (dates === undefined) {
      // Current matchday, plus `leagues[0].calendar` (the season's match dates).
      return proxy(c, "scoreboard", league, scoreboardUrl(league), TTL.live, { ttl: TTL.live });
    }

    const date = parseEspnDate(dates);
    if (!date) return badRequest(c, "dates");
    const ttl = scoreboardTtl(date, now());
    return proxy(c, "scoreboard", league, scoreboardUrl(league, dates), ttl, { ttl });
  });

  app.get("/:league/summary", (c) => {
    const league = c.req.param("league");
    if (!isLeague(league)) return badRequest(c, "league");

    const event = c.req.query("event");
    if (event === undefined || !isEventId(event)) return badRequest(c, "event");

    return proxy(c, "summary", league, summaryUrl(league, event), TTL.live, {
      fromBody: (body) => (isFinishedSummary(body, event) ? TTL.finishedSummary : TTL.live),
    });
  });

  app.get("/:league/standings", (c) => {
    const league = c.req.param("league");
    if (!isLeague(league)) return badRequest(c, "league");

    return proxy(c, "standings", league, standingsUrl(league), TTL.standings, {
      ttl: TTL.standings,
    });
  });

  return app;
}
