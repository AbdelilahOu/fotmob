import type { MatchEvent, MatchSummary } from "@fotmob/espn";
import { cleanup, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { renderWithI18n } from "~/test/render-with-i18n";

import { resolveGoalMouthPosition } from "./goal-net-overlay";
import { ReplayPitch, resolveGoalTarget } from "./replay-pitch";

const summary: MatchSummary = {
  header: {
    id: "1",
    date: "2026-12-14T15:00:00Z",
    status: { state: "post", name: "STATUS_FULL_TIME", detail: "FT", completed: true },
    home: { id: "1", name: "Arsenal", short: "Arsenal", abbr: "ARS", color: "EF0107" },
    away: { id: "2", name: "Bournemouth", short: "Bournemouth", abbr: "BOU", color: "DA291C" },
    homeScore: 2,
    awayScore: 1,
  },
  lineups: {
    home: {
      side: "home",
      teamId: "1",
      formation: "",
      formationKnown: false,
      starters: [],
      bench: [],
    },
    away: {
      side: "away",
      teamId: "2",
      formation: "",
      formationKnown: false,
      starters: [],
      bench: [],
    },
  },
  players: {
    "10": {
      id: "10",
      name: "Bukayo Saka",
      shortName: "B. Saka",
      lastName: "Saka",
      jersey: "7",
      teamId: "1",
      side: "home",
      position: "RW",
      starter: true,
      subbedIn: false,
      subbedOut: false,
    },
  },
  keyEvents: [],
};

function makeGoal(overrides: Partial<MatchEvent>): MatchEvent {
  return {
    id: "g1",
    type: "goal",
    category: "goal",
    period: 1,
    clock: 900,
    minute: "15'",
    side: "home",
    teamId: "1",
    playerId: "10",
    playerName: "Bukayo Saka",
    start: { x: 92, y: 36 },
    penalty: false,
    ownGoal: false,
    homeScore: 1,
    awayScore: 0,
    feed: "GOAL Saka",
    text: "Goal! Saka",
    isKey: true,
    ...overrides,
  };
}

describe("resolveGoalTarget", () => {
  it("targets inside the right goal square for home goals missing end", () => {
    expect(resolveGoalTarget(makeGoal({ end: undefined }))).toEqual({ x: 106.2, y: 34 });
  });

  it("targets inside the left goal square for away goals and preserves mouth y", () => {
    const target = resolveGoalTarget(
      makeGoal({ side: "away", start: { x: 8, y: 36 }, end: { x: 0, y: 31.8 } }),
    );
    expect(target).toEqual({ x: -1.2, y: 31.8 });
  });

  it("overrides short or equal end coordinates into the goal net", () => {
    expect(resolveGoalTarget(makeGoal({ end: { x: 92, y: 36 } }))).toEqual({ x: 106.2, y: 34 });
    expect(resolveGoalTarget(makeGoal({ end: { x: 98, y: 40 } }))).toEqual({ x: 106.2, y: 34 });
  });

  it("handles own goals and penalties into the scoring team's target net", () => {
    expect(
      resolveGoalTarget(
        makeGoal({
          category: "own-goal",
          ownGoal: true,
          side: "home",
          start: { x: 96.7, y: 38.5 },
          end: { x: 105, y: 31.7 },
        }),
      ),
    ).toEqual({ x: 106.2, y: 31.7 });

    expect(
      resolveGoalTarget(
        makeGoal({
          category: "penalty",
          penalty: true,
          side: "away",
          start: { x: 11, y: 34 },
          end: undefined,
        }),
      ),
    ).toEqual({ x: -1.2, y: 34 });
  });
});

describe("ReplayPitch", () => {
  afterEach(cleanup);

  it("animates non-penalty goals without end coordinates into the goal square with a football SVG", () => {
    const goal = makeGoal({ start: { x: 92, y: 36 }, end: undefined });

    renderWithI18n(() => <ReplayPitch summary={summary} event={goal} progress={1} />);

    const ball = screen.getByTestId("pitch-ball");
    expect(ball.getAttribute("data-x")).toBe("106.20");
    expect(ball.getAttribute("data-y")).toBe("34.00");
    // Renders black pentagon panels for the soccer ball
    expect(ball.querySelectorAll("polygon").length).toBeGreaterThanOrEqual(6);

    // Goal net overlay appears on goal events with animated impact rings
    const overlay = screen.getByTestId("goal-net-overlay");
    expect(overlay.querySelectorAll(".goal-impact-ring")).toHaveLength(3);
  });

  it("hides the goal net overlay while the ball is still in flight during playback, then shows it on impact", () => {
    const goal = makeGoal({
      goalMouth: { x: 0.14, y: 0.28 },
      text: "Goal! Saka shot to the top left corner.",
    });

    const { unmount } = renderWithI18n(() => (
      <ReplayPitch summary={summary} event={goal} progress={0.2} playing />
    ));
    expect(screen.queryByTestId("goal-net-overlay")).toBeNull();
    unmount();

    renderWithI18n(() => <ReplayPitch summary={summary} event={goal} progress={0.75} playing />);
    const overlay = screen.getByTestId("goal-net-overlay");
    expect(overlay.getAttribute("data-goal-x")).toBe("0.14");
    expect(overlay.getAttribute("data-goal-y")).toBe("0.28");
  });
});

describe("resolveGoalMouthPosition", () => {
  it("uses exact ESPN goalMouth coordinates when present", () => {
    expect(resolveGoalMouthPosition(makeGoal({ goalMouth: { x: 0.135, y: 0.284 } }))).toEqual({
      x: 0.135,
      y: 0.284,
    });
  });

  it("falls back to commentary cues when goalMouth is missing", () => {
    const pos = resolveGoalMouthPosition(
      makeGoal({
        goalMouth: undefined,
        end: undefined,
        text: "Goal! Saka converts to the bottom left corner.",
      }),
    );
    expect(pos).toEqual({ x: 0.18, y: 0.82 });
  });
});
