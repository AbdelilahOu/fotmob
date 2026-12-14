import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vite-plus/test";

import {
  goalBuildup,
  parsePlays,
  parseScoreboard,
  parseStandings,
  parseSummary,
  PITCH,
} from "../src";

// Smoke check (owner decision: no full suite yet): every parser runs over every fixture without
// throwing, plus a few cheap sanity checks on coordinates and goals.

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const readJson = (...parts: string[]): unknown =>
  JSON.parse(readFileSync(join(FIXTURES, ...parts), "utf8"));

const dirs = readdirSync(FIXTURES, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

describe.each(dirs)("smoke %s", (dir) => {
  const files = readdirSync(join(FIXTURES, dir)).filter((file) => file.startsWith("plays-"));
  const pages = files.map((file) => readJson(dir, file));
  const summary = parseSummary(readJson(dir, "summary.json"));
  const events = parsePlays(pages, {
    homeTeamId: summary.header.home.id,
    awayTeamId: summary.header.away.id,
    players: summary.players,
  });

  it("parses scoreboard and summary", () => {
    const board = parseScoreboard(readJson(dir, "scoreboard.json"));
    expect(board.fixtures).toHaveLength(1);
    expect(board.fixtures[0]?.id).toBe(summary.header.id);
    for (const lineup of [summary.lineups.home, summary.lineups.away]) {
      expect(lineup.starters).toHaveLength(11);
      expect(lineup.starters.every((p) => p.slot && summary.players[p.playerId])).toBe(true);
    }
  });

  it("puts every event on the pitch and goals near the attacked goal", () => {
    for (const event of events) {
      for (const point of [event.start, event.end]) {
        if (!point) continue;
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThanOrEqual(PITCH.length);
        expect(point.y).toBeGreaterThanOrEqual(0);
        expect(point.y).toBeLessThanOrEqual(PITCH.width);
      }
    }
    const goals = events.filter((e) => ["goal", "own-goal", "penalty"].includes(e.category));
    const keyGoals = summary.keyEvents.filter((e) => e.kind.includes("goal"));
    expect(goals.map((g) => g.id)).toEqual(keyGoals.map((g) => g.id));
    for (const goal of goals) {
      expect(goal.side).toBe(keyGoals.find((g) => g.id === goal.id)?.side);
      const x = goal.start!.x;
      if (goal.side === "home") expect(x).toBeGreaterThan(70);
      else expect(x).toBeLessThan(35);
      const move = goalBuildup(events, goal.id);
      expect(move.at(-1)?.id).toBe(goal.id);
    }
  });
});

it("parses the full scoreboard and standings captures", () => {
  const board = parseScoreboard(readJson("scoreboard-eng.1-20261213.json"));
  expect(board.league?.logo).toMatch(/^https:/);
  expect(board.calendar.length).toBeGreaterThan(10);
  expect(board.fixtures.every((f) => f.home.logo && f.home.color)).toBe(true);

  const table = parseStandings(readJson("standings-eng.1.json"));
  expect(table).toHaveLength(20);
  expect(table.map((row) => row.rank)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  expect(table.every((row) => row.won + row.drawn + row.lost === row.played)).toBe(true);
});
