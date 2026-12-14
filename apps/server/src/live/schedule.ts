import type { LiveState } from "@fotmob/espn";

/** Poll interval while the match is `in`. */
export const LIVE_POLL_MS = 25_000;
/** Longest wait before a `pre` match is checked again (kickoff may move). */
export const PRE_POLL_MAX_MS = 5 * 60_000;
/** Retry interval after an upstream error. */
export const ERROR_RETRY_MS = 30_000;

/**
 * Milliseconds until the next poll, or null to stop: no sockets, or the match is `post`.
 * `in`: every 25 s. `pre`: at kickoff, at most 5 min ahead, at least 25 s. After an upstream
 * error (or with no state yet): 30 s.
 */
export function nextPollDelay(
  state: LiveState | undefined,
  failed: boolean,
  sockets: number,
  now: number,
): number | null {
  if (sockets === 0 || state?.status.state === "post") return null;
  if (failed || !state) return ERROR_RETRY_MS;
  if (state.status.state === "in") return LIVE_POLL_MS;
  const untilKickoff = Date.parse(state.date) - now;
  if (!Number.isFinite(untilKickoff)) return PRE_POLL_MAX_MS;
  return Math.min(PRE_POLL_MAX_MS, Math.max(LIVE_POLL_MS, untilKickoff));
}
