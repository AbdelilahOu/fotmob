import { get, logoOf, num, obj, str } from "./json";
import type { LeagueInfo, MatchState, MatchStatus, Point, Side, Slot, Team } from "./types";

/** Pitch size of the absolute frame, in metres. */
export const PITCH = { length: 105, width: 68 } as const;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round = (value: number) => Math.round(value * 10) / 10;

/**
 * Converts an ESPN location (0–100, from the acting team's view: attacking towards x = 100,
 * y = 100 on its left) into the absolute frame where home attacks left → right.
 * Home's left is the top of the drawing (y = 0); away plays are rotated 180°.
 * Values a little outside 0–100 (balls going out) are clamped to the pitch.
 */
export function toPitch(x: number, y: number, side: Side): Point {
  const ax = side === "home" ? x : 100 - x;
  const ay = side === "home" ? 100 - y : y;
  return {
    x: round(clamp(ax, 0, 100) * (PITCH.length / 100)),
    y: round(clamp(ay, 0, 100) * (PITCH.width / 100)),
  };
}

/**
 * Places a formation slot on the shared pitch: home in the left half, away in the right half,
 * each facing the other. Use it for the lineups view; it is a diagram, not a tracked position.
 */
export function slotToPitch(slot: Slot, side: Side): Point {
  const half = PITCH.length / 2;
  const depth = (slot.x / 100) * half;
  return side === "home"
    ? { x: round(depth), y: round(((100 - slot.y) / 100) * PITCH.width) }
    : { x: round(PITCH.length - depth), y: round((slot.y / 100) * PITCH.width) };
}

export function parseTeam(value: unknown): Team {
  const team = obj(value);
  const id = str(team.id) ?? "";
  const name = str(team.displayName) ?? str(team.name) ?? str(team.location) ?? id;
  return {
    id,
    name,
    short: str(team.shortDisplayName) ?? name,
    abbr: str(team.abbreviation) ?? name.slice(0, 3).toUpperCase(),
    logo: str(team.logo) ?? logoOf(team.logos),
    color: str(team.color),
    alternateColor: str(team.alternateColor),
  };
}

export function parseStatus(value: unknown): MatchStatus {
  const type = obj(get(value, "type"));
  const state = str(type.state);
  return {
    state: state === "in" || state === "post" ? (state as MatchState) : "pre",
    name: str(type.name) ?? "STATUS_UNKNOWN",
    detail: str(type.shortDetail) ?? str(type.detail) ?? "",
    completed: type.completed === true,
  };
}

export function parseLeague(value: unknown): LeagueInfo | undefined {
  const league = obj(value);
  const id = str(league.id);
  if (!id) return undefined;
  const name = str(league.name) ?? "";
  return {
    id,
    slug: str(league.slug) ?? "",
    name,
    abbr: str(league.abbreviation) ?? name,
    logo: logoOf(league.logos),
  };
}

export function parseScore(value: unknown, state: MatchState): number | null {
  if (state === "pre") return null;
  return num(value) ?? num(get(value, "value")) ?? num(get(value, "displayValue")) ?? null;
}

/** Last word of a name, for compact feed lines ("Martin Ødegaard" → "Ødegaard"). */
export function lastWord(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts[parts.length - 1] ?? name;
}
