import type { League } from "@fotmob/espn";

/**
 * ESPN URL building, input validation and cache lifetimes for the `/api/espn/*` proxy. Pure
 * functions: no I/O, no JSON parsing (docs/project/DATA_SOURCES.md, ADR-008).
 */

const SITE_V2 = "https://site.api.espn.com/apis/site/v2/sports/soccer";
const STANDINGS_V2 = "https://site.api.espn.com/apis/v2/sports/soccer";

/** Cache lifetimes in seconds, for the edge cache and the browser's `Cache-Control`. */
export const TTL = {
  /** Today, no-date scoreboards and summaries of matches not known to be finished. */
  live: 60,
  /** Scoreboards of days that are over everywhere (two or more days before today, UTC). */
  pastDay: 6 * 60 * 60,
  /** Summaries of finished matches (`header.competitions[0].status.type.state` is `post`). */
  finishedSummary: 6 * 60 * 60,
  standings: 10 * 60,
} as const;

const DATE = /^(\d{4})(\d{2})(\d{2})$/;
const EVENT_ID = /^\d{1,12}$/;

/** Parses a real calendar date in `YYYYMMDD` form (2000–2100) to its UTC midnight, or `null`. */
export function parseEspnDate(value: string): Date | null {
  const match = DATE.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < 2000 || year > 2100) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

export function isEventId(value: string): boolean {
  return EVENT_ID.test(value);
}

export function scoreboardUrl(league: League, date?: string): string {
  const url = `${SITE_V2}/${league}/scoreboard`;
  return date ? `${url}?dates=${date}` : url;
}

export function summaryUrl(league: League, event: string): string {
  return `${SITE_V2}/${league}/summary?event=${event}`;
}

export function standingsUrl(league: League): string {
  return `${STANDINGS_V2}/${league}/standings`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * ESPN files matches under US dates, so "yesterday" in UTC can still have a match running.
 * Only days at least two days before today (UTC) are treated as final.
 */
export function scoreboardTtl(date: Date | null, now: Date): number {
  if (!date) return TTL.live;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return date.getTime() <= today - 2 * DAY_MS ? TTL.pastDay : TTL.live;
}

const STATE = /"state"\s*:\s*"(\w+)"/;

/**
 * Whether a summary body says the match is finished, by a substring search (no JSON parse): the
 * top-level header starts with `"header":{"id":"<event>"`, and the first `"state"` after it is the
 * match status (`pre`, `in`, `post`). Anything unexpected counts as not finished, so it can only
 * shorten the cache lifetime.
 */
export function isFinishedSummary(body: string, event: string): boolean {
  const headerAt = body.indexOf(`"header":{"id":"${event}"`);
  if (headerAt === -1) return false;
  const state = STATE.exec(body.slice(headerAt, headerAt + 10_000));
  return state?.[1] === "post";
}
