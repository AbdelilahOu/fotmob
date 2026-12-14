import type { LiveState } from "@fotmob/espn";
import { describe, expect, it } from "vite-plus/test";

import { ERROR_RETRY_MS, LIVE_POLL_MS, nextPollDelay, PRE_POLL_MAX_MS } from "./schedule";

const now = Date.parse("2026-12-14T12:00:00Z");
const state = (s: "pre" | "in" | "post", date = "2026-12-14T20:00Z"): LiveState => ({
  status: { state: s, name: "", detail: "", completed: s === "post" },
  clock: null,
  home: null,
  away: null,
  keyEvents: [],
  date,
});

describe("nextPollDelay", () => {
  it("stops with no sockets or a final match", () => {
    expect(nextPollDelay(state("in"), false, 0, now)).toBeNull();
    expect(nextPollDelay(state("post"), false, 2, now)).toBeNull();
    expect(nextPollDelay(state("post"), true, 2, now)).toBeNull();
  });

  it("polls a live match every 25 s and retries errors after 30 s", () => {
    expect(nextPollDelay(state("in"), false, 1, now)).toBe(LIVE_POLL_MS);
    expect(nextPollDelay(state("in"), true, 1, now)).toBe(ERROR_RETRY_MS);
    expect(nextPollDelay(undefined, true, 1, now)).toBe(ERROR_RETRY_MS);
  });

  it("waits for kickoff before a match, capped at 5 min", () => {
    expect(nextPollDelay(state("pre"), false, 1, now)).toBe(PRE_POLL_MAX_MS);
    expect(nextPollDelay(state("pre", "2026-12-14T12:02:00Z"), false, 1, now)).toBe(120_000);
    expect(nextPollDelay(state("pre", "2026-12-14T11:00:00Z"), false, 1, now)).toBe(LIVE_POLL_MS);
  });
});
