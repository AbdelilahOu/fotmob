import { describe, expect, it } from "vite-plus/test";

import { liveDiff, liveSnapshot, type LiveState } from "./live";
import type { KeyEvent } from "./types";

const goal: KeyEvent = {
  id: "1",
  kind: "goal",
  period: 1,
  clock: 600,
  minute: "10'",
  side: "home",
  text: "Goal!",
};

const base: LiveState = {
  status: { state: "in", name: "STATUS_FIRST_HALF", detail: "9'", completed: false },
  clock: "9'",
  home: 0,
  away: 0,
  keyEvents: [],
  date: "2026-12-14T15:00Z",
};

describe("liveDiff", () => {
  it("sends nothing when nothing changed", () => {
    expect(liveDiff(base, { ...base })).toEqual([]);
  });

  it("sends status, score and new events, in that order", () => {
    const after: LiveState = {
      ...base,
      status: { ...base.status, detail: "10'" },
      clock: "10'",
      home: 1,
      keyEvents: [goal],
    };
    expect(liveDiff(base, after).map((m) => m.type)).toEqual(["status", "score", "event"]);
    expect(liveDiff(after, after)).toEqual([]);
  });

  it("builds the snapshot shape", () => {
    expect(liveSnapshot({ ...base, keyEvents: [goal] })).toMatchObject({
      type: "snapshot",
      home: { score: 0 },
      away: { score: 0 },
      keyEvents: [goal],
    });
  });
});
