import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vite-plus/test";

import { isLeague } from "../src/leagues";

// Sanity checks on the captured ESPN fixtures (see fixtures/README.md). The parser (#4) owns the
// real assertions; this only guards that the files stay valid and keep the goals they were
// captured for.

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

type Json = Record<string, any>;

const readJson = (...parts: string[]): Json =>
  JSON.parse(readFileSync(join(FIXTURES, ...parts), "utf8")) as Json;

/** Goal ids per fixture, in match order, as captured on 2026-12-14. */
const EXPECTED: Record<string, { goals: string[]; penalties: string[]; ownGoals: string[] }> = {
  "eng.1-401878746": {
    goals: ["56421625", "56425351", "56430280", "56430954", "56434010"],
    penalties: ["56421625", "56430280"],
    ownGoals: [],
  },
  "esp.1-401882776": {
    goals: ["56418062", "56418668", "56418988", "56419595"],
    penalties: [],
    ownGoals: ["56418062"],
  },
  "ita.1-401875007": {
    goals: ["56413120", "56414041", "56417316"],
    penalties: ["56417316"],
    ownGoals: [],
  },
  "ger.1-401884707": {
    goals: ["56442028", "56443077", "56447541", "56449212"],
    penalties: ["56442028"],
    ownGoals: [],
  },
  "fra.1-401876368": {
    goals: ["56455658", "56456512", "56457099"],
    penalties: ["56457099"],
    ownGoals: [],
  },
};

const dirs = readdirSync(FIXTURES, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

describe("ESPN fixtures", () => {
  it("has exactly the expected fixture folders, one per league", () => {
    expect(dirs).toEqual(Object.keys(EXPECTED).sort());
    const leagues = dirs.map((dir) => dir.split("-")[0]);
    expect(leagues.every(isLeague)).toBe(true);
    expect(new Set(leagues).size).toBe(5);
  });

  describe.each(dirs)("%s", (dir) => {
    const [, eventId] = dir.split("-");
    const expected = EXPECTED[dir]!;
    const scoreboard = readJson(dir, "scoreboard.json");
    const summary = readJson(dir, "summary.json");
    const pageCount = readJson(dir, "plays-1.json").pageCount as number;
    const pages = Array.from({ length: pageCount }, (_, i) => readJson(dir, `plays-${i + 1}.json`));
    const plays = pages.flatMap((page) => page.items as Json[]);

    it("scoreboard holds the finished event", () => {
      const [event] = scoreboard.events as Json[];
      expect(event?.id).toBe(eventId);
      expect(event?.status.type.name).toBe("STATUS_FULL_TIME");
    });

    it("summary keyEvents list the expected goals", () => {
      const goals = (summary.keyEvents as Json[]).filter((event) => event.scoringPlay === true);
      expect(goals.map((goal) => goal.id)).toEqual(expected.goals);
      expect(summary.rosters).toHaveLength(2);
    });

    it("plays pages contain every goal with flags and coordinates", () => {
      expect(pages.every((page) => page.pageCount === pageCount)).toBe(true);
      const goals = plays.filter((play) => play.scoringPlay === true);
      expect(goals.map((goal) => goal.id)).toEqual(expected.goals);
      expect(goals.filter((goal) => goal.penaltyKick).map((goal) => goal.id)).toEqual(
        expected.penalties,
      );
      expect(goals.filter((goal) => goal.ownGoal).map((goal) => goal.id)).toEqual(
        expected.ownGoals,
      );
      for (const goal of goals) {
        expect(goal.fieldPositionX).toBeGreaterThan(50);
        expect(goal.team.$ref).toMatch(/\/teams\/\d+/);
      }
    });

    it("plays stay sorted by period, then clock", () => {
      const keys = plays.map((play) => [play.period.number, play.clock.value] as [number, number]);
      const sorted = [...keys].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      expect(keys).toEqual(sorted);
    });
  });

  it("includes at least one assisted goal", () => {
    const assisted = dirs.flatMap((dir) =>
      (readJson(dir, "summary.json").keyEvents as Json[]).filter(
        (event) => event.scoringPlay === true && event.participants?.length > 1,
      ),
    );
    expect(assisted.length).toBeGreaterThan(0);
  });
});
