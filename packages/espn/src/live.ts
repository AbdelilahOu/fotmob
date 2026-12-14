import { get, str } from "./json";
import type { KeyEvent, MatchHeader, MatchStatus } from "./types";

/**
 * Live match WebSocket protocol (#10): `GET /api/live/:league/:id` upgrades to a WebSocket served
 * by the `LiveMatch` Durable Object (`apps/server/src/live/`). The server sends JSON text frames;
 * the client sends nothing, except an optional `"ping"` text frame, answered with `"pong"`.
 * Play-by-play is not on this socket: the browser fetches it from ESPN (ADR-010, ADR-012).
 */

/** Score of one side; null before kickoff (same rule as `MatchHeader.homeScore`). */
export type LiveScore = number | null;

/** Sent once on connect: the whole current state. */
export interface LiveSnapshotMessage {
  type: "snapshot";
  /** `status.state` is `pre` | `in` | `post`; `status.detail` is ESPN's label ("FT", "HT"…). */
  status: MatchStatus;
  /** Live clock label such as "67'" or "45'+2'"; null unless the match is `in`. */
  clock: string | null;
  home: { score: LiveScore };
  away: { score: LiveScore };
  /** Goals, cards and subs so far, in ESPN's order. */
  keyEvents: KeyEvent[];
}

/** The score changed. */
export interface LiveScoreMessage {
  type: "score";
  home: LiveScore;
  away: LiveScore;
}

/** The status or the clock changed. */
export interface LiveStatusMessage {
  type: "status";
  status: MatchStatus;
  clock: string | null;
}

/** A key event not sent before (one message per event, in ESPN's order). */
export interface LiveEventMessage {
  type: "event";
  event: KeyEvent;
}

/** ESPN could not be read this time; the socket stays open and the server retries. */
export interface LiveErrorMessage {
  type: "error";
  reason: LiveErrorReason;
}

export type LiveErrorReason = "upstream_unavailable" | "upstream_error" | "bad_upstream_data";

export type LiveMessage =
  | LiveSnapshotMessage
  | LiveScoreMessage
  | LiveStatusMessage
  | LiveEventMessage
  | LiveErrorMessage;

/** Text frame the client may send; the server answers `LIVE_PONG`. */
export const LIVE_PING = "ping";
export const LIVE_PONG = "pong";

/**
 * The live clock label (`header.competitions[0].status.displayClock`) of a parsed summary JSON,
 * or null when the match is not in progress. `parseSummary` does not keep it.
 */
export function summaryClock(json: unknown, status: MatchStatus): string | null {
  if (status.state !== "in") return null;
  return str(get(json, "header", "competitions", 0, "status", "displayClock")) ?? null;
}

/** The match state the live socket tracks, as the server stores it. */
export interface LiveState {
  status: MatchStatus;
  clock: string | null;
  home: LiveScore;
  away: LiveScore;
  keyEvents: KeyEvent[];
  /** Kickoff, ISO 8601 (UTC), from `MatchHeader.date`. */
  date: string;
}

export function liveStateOf(header: MatchHeader, keyEvents: KeyEvent[], clock: string | null) {
  return {
    status: header.status,
    clock,
    home: header.homeScore,
    away: header.awayScore,
    keyEvents,
    date: header.date,
  } satisfies LiveState;
}

export function liveSnapshot(state: LiveState): LiveSnapshotMessage {
  return {
    type: "snapshot",
    status: state.status,
    clock: state.clock,
    home: { score: state.home },
    away: { score: state.away },
    keyEvents: state.keyEvents,
  };
}

/**
 * Messages that take a client from `before` to `after`: status, then score, then each key event
 * whose id was not in `before`. Pure, so the UI can reuse it to apply updates in tests.
 */
export function liveDiff(before: LiveState, after: LiveState): LiveMessage[] {
  const messages: LiveMessage[] = [];
  const s1 = before.status;
  const s2 = after.status;
  if (
    s1.state !== s2.state ||
    s1.name !== s2.name ||
    s1.detail !== s2.detail ||
    s1.completed !== s2.completed ||
    before.clock !== after.clock
  ) {
    messages.push({ type: "status", status: s2, clock: after.clock });
  }
  if (before.home !== after.home || before.away !== after.away) {
    messages.push({ type: "score", home: after.home, away: after.away });
  }
  const seen = new Set(before.keyEvents.map((event) => event.id));
  for (const event of after.keyEvents) {
    if (!seen.has(event.id)) messages.push({ type: "event", event });
  }
  return messages;
}
