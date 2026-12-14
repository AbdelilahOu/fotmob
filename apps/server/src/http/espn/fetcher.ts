import type { League } from "@fotmob/espn";
import { log } from "evlog";

import { isFinishedSummary, summaryUrl, TTL } from "./upstream";

/**
 * Upstream access shared by the `/api/espn` proxy (#3) and the `LiveMatch` Durable Object (#10):
 * one request shape, one timeout, and the same Cache API keys (the ESPN URL), so both read and
 * fill the same cached copies.
 */

/** The parts of the Cache API the proxy uses (`caches.default` on Workers). */
export type EspnCache = Pick<Cache, "match" | "put">;

export const UPSTREAM_TIMEOUT_MS = 10_000;

export function upstreamInit(): RequestInit {
  return {
    headers: { accept: "application/json", "accept-encoding": "gzip" },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  };
}

/** `caches.default` when the runtime has it (Workers, Durable Objects, `alchemy dev`), else null. */
export function defaultCache(): EspnCache | null {
  const storage = (globalThis as { caches?: { default?: EspnCache } }).caches;
  return storage?.default ?? null;
}

export function cacheControl(ttl: number): string {
  return `public, max-age=${ttl}`;
}

/** Cache API key of an ESPN URL. */
export function cacheKey(url: string): Request {
  return new Request(url, { method: "GET" });
}

export type SummaryFetch =
  | { ok: true; body: string; cache: "HIT" | "MISS" }
  | { ok: false; reason: "upstream_unavailable" | "upstream_error"; status?: number };

export type SummaryFetchDeps = {
  fetch?: typeof fetch;
  /** Default: `defaultCache()`. Pass `null` to turn caching off. */
  cache?: EspnCache | null;
};

/**
 * A match summary as text, through the edge cache: a hit returns the cached copy; a miss fetches
 * ESPN and stores the copy with the proxy's lifetime (60 s, 6 h once the match is `post`).
 * Logs the status only, never the body.
 */
export async function fetchSummaryText(
  league: League,
  event: string,
  deps: SummaryFetchDeps = {},
): Promise<SummaryFetch> {
  const url = summaryUrl(league, event);
  const cache = deps.cache === undefined ? defaultCache() : deps.cache;
  const upstreamFetch = deps.fetch ?? ((input, init) => fetch(input, init));
  const key = cacheKey(url);

  const hit = await cache?.match(key);
  if (hit) return { ok: true, body: await hit.text(), cache: "HIT" };

  let upstream: Response;
  try {
    upstream = await upstreamFetch(url, upstreamInit());
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    log.warn({ espn: { route: "live-summary", league, upstream: "fetch_failed", error: name } });
    return { ok: false, reason: "upstream_unavailable" };
  }
  if (!upstream.ok) {
    log.warn({
      espn: { route: "live-summary", league, upstream: "bad_status", status: upstream.status },
    });
    await upstream.body?.cancel();
    return { ok: false, reason: "upstream_error", status: upstream.status };
  }

  const body = await upstream.text();
  if (cache) {
    const ttl = isFinishedSummary(body, event) ? TTL.finishedSummary : TTL.live;
    const contentType = upstream.headers.get("content-type") ?? "application/json";
    try {
      await cache.put(
        key,
        new Response(body, {
          headers: { "content-type": contentType, "cache-control": cacheControl(ttl) },
        }),
      );
    } catch (error) {
      const name = error instanceof Error ? error.name : "unknown";
      log.warn({ espn: { cache: "put_failed", error: name } });
    }
  }
  return { ok: true, body, cache: "MISS" };
}
