import { lastWord, toPitch } from "./common";
import { arr, get, num, obj, refId, str, type Obj } from "./json";
import type { EventCategory, MatchEvent, PlaysContext, PlaysPage, Point, Side } from "./types";

/** A pass is credited to the next same-team player only if he acts within this many seconds. */
export const RECEIVER_WINDOW_SECONDS = 6;

/** Clock value where each period ends; added time is stored separately in `addedClock`. */
const PERIOD_END: Record<number, number> = { 1: 2700, 2: 5400, 3: 6300, 4: 7200 };

const PASS_LIKE: ReadonlySet<EventCategory> = new Set([
  "pass",
  "cross",
  "free-kick",
  "throw-in",
  "goal-kick",
]);

const KEY: ReadonlySet<EventCategory> = new Set([
  "goal",
  "own-goal",
  "penalty",
  "yellow",
  "red",
  "sub",
]);

const BY_TYPE: Record<string, EventCategory> = {
  pass: "pass",
  cross: "cross",
  "shot-off-target": "shot",
  "shot-blocked": "shot",
  "shot-hit-woodwork": "shot",
  "shot-on-target": "shot-on-target",
  save: "save",
  punch: "save",
  smother: "save",
  tackle: "tackle",
  "attempted-tackle": "tackle",
  interception: "interception",
  clear: "clearance",
  foul: "foul",
  handball: "foul",
  "yellow-card": "yellow",
  "red-card": "red",
  "yellow-red-card": "red",
  substitution: "sub",
  offside: "offside",
  "corner-awarded": "corner",
  "free-kick": "free-kick",
  "throw-in": "throw-in",
  "foul-throw-in": "throw-in",
  "goal-kick": "goal-kick",
  out: "out",
  kickoff: "kickoff",
  "start-2nd-half": "kickoff",
  "start-extra-time": "kickoff",
  halftime: "half-time",
  "end-regular-time": "full-time",
  "end-extra-time": "full-time",
};

function categoryOf(type: string, scoring: boolean, ownGoal: boolean, penalty: boolean) {
  if (scoring) return ownGoal ? "own-goal" : penalty ? "penalty" : "goal";
  if (type.startsWith("penalty")) return type.includes("saved") ? "shot-on-target" : "shot";
  return BY_TYPE[type] ?? "other";
}

/** "Name (Team) Pass at 35'": the text form of plays whose player ref is missing. */
const NAME_IN_TEXT = /^([^()]+?) \([^)]+\) .* at \d+'/;

interface Raw {
  play: Obj;
  index: number;
  period: number;
  clock: number;
}

/**
 * All `plays?page=N` responses of one match → one ordered `MatchEvent[]` in the absolute pitch
 * frame (home attacks left → right, x 0–105, y 0–68). Duplicate ids across pages are dropped.
 */
export function parsePlays(pages: PlaysPage[], context: PlaysContext): MatchEvent[] {
  const seen = new Set<string>();
  const raws: Raw[] = [];
  for (const page of pages) {
    for (const value of arr(get(page, "items"))) {
      const play = obj(value);
      const id = str(play.id);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const period = num(get(play, "period", "number")) ?? 1;
      raws.push({ play, index: raws.length, period, clock: clockSeconds(play, period) });
    }
  }
  raws.sort((a, b) => a.period - b.period || a.clock - b.clock || a.index - b.index);

  const scale = detectScale(raws.map((raw) => raw.play));
  const names = namesFromText(raws.map((raw) => raw.play));
  const nameOf = (id: string | undefined) =>
    id ? (context.players?.[id]?.name ?? names.get(id)) : undefined;
  const sideOf = (teamId: string | undefined): Side | undefined =>
    teamId === context.homeTeamId ? "home" : teamId === context.awayTeamId ? "away" : undefined;

  let homeScore = 0;
  let awayScore = 0;
  const events = raws.map(({ play, period, clock }): MatchEvent => {
    const type = str(get(play, "type", "type")) ?? "unknown";
    const ownGoal = play.ownGoal === true || type === "own-goal";
    const penalty = play.penaltyKick === true || type.startsWith("penalty");
    const category = categoryOf(type, play.scoringPlay === true, ownGoal, penalty);
    const teamId = refId(get(play, "team", "$ref"), "teams") ?? str(get(play, "team", "id"));
    const side = sideOf(teamId);

    const participants = arr(play.participants)
      .map(obj)
      .sort((a, b) => (num(a.order) ?? 0) - (num(b.order) ?? 0));
    const idOf = (p: Obj | undefined) =>
      p
        ? (refId(get(p, "athlete", "$ref"), "athletes") ?? str(get(p, "athlete", "id")))
        : undefined;
    const ofType = (role: string) => participants.find((p) => p.type === role);
    const main = ofType("scorer") ?? ofType("subbed-in") ?? ofType("carded") ?? participants[0];
    const playerId = idOf(main);
    const playerName = nameOf(playerId) ?? NAME_IN_TEXT.exec(str(play.text) ?? "")?.[1]?.trim();
    const second = category === "sub" ? ofType("subbed-out") : ofType("assister");
    const secondId = idOf(second);

    homeScore = num(play.homeScore) ?? homeScore;
    awayScore = num(play.awayScore) ?? awayScore;

    return {
      id: str(play.id) ?? "",
      type,
      category,
      period,
      clock,
      minute: str(get(play, "clock", "displayValue")) ?? `${Math.ceil(clock / 60)}'`,
      side,
      teamId,
      playerId,
      playerName,
      assistId: secondId,
      assistName: nameOf(secondId),
      start: side ? point(play.fieldPositionX, play.fieldPositionY, side, scale) : undefined,
      end: side ? point(play.fieldPosition2X, play.fieldPosition2Y, side, scale) : undefined,
      goalMouth: goalMouthPoint(play.goalPositionY, play.goalPositionZ),
      penalty,
      ownGoal,
      homeScore,
      awayScore,
      feed: "",
      text: str(play.text) ?? str(play.shortText) ?? "",
      isKey: KEY.has(category),
    };
  });

  inferReceivers(events, nameOf);
  const short = (id: string | undefined, name: string | undefined) =>
    (id && context.players?.[id]?.lastName) || (name ? lastWord(name) : "");
  for (const event of events) event.feed = feedLine(event, short);
  return events;
}

/** Seconds since kickoff; plays in added time keep the period-end value plus `addedClock`. */
function clockSeconds(play: Obj, period: number): number {
  const value = num(get(play, "clock", "value")) ?? 0;
  const added = num(get(play, "addedClock", "value")) ?? 0;
  return added > 0 && value === PERIOD_END[period] ? value + added : value;
}

/**
 * 100 for the normal 0–100 scale. Only if *every* location is within 0–1 is the feed assumed to
 * send fractions (never seen; values below 1 are usually touchline positions).
 */
function detectScale(plays: Obj[]): number {
  let max = 0;
  for (const play of plays) {
    for (const key of ["fieldPositionX", "fieldPositionY", "fieldPosition2X", "fieldPosition2Y"]) {
      const value = num(play[key]);
      if (value !== undefined) max = Math.max(max, Math.abs(value));
    }
  }
  return max > 0 && max <= 1 ? 100 : 1;
}

function point(x: unknown, y: unknown, side: Side, scale: number): Point | undefined {
  const px = num(x);
  const py = num(y);
  if (px === undefined || py === undefined || (px === 0 && py === 0)) return undefined;
  return toPitch(px * scale, py * scale, side);
}

/**
 * Opta goal-mouth coordinates: `goalPositionY` spans ~54.8 (left post) → ~45.2 (right post)
 * and `goalPositionZ` spans 0 (ground) → ~38 (crossbar). Normalized to `[0, 1]` from the
 * shooter's view (`x`: left → right, `y`: crossbar → ground).
 */
function goalMouthPoint(y: unknown, z: unknown): Point | undefined {
  const gy = num(y);
  const gz = num(z);
  if (gy === undefined || gz === undefined || (gy === 0 && gz === 0)) return undefined;
  const nx = Math.min(1, Math.max(0, (54.8 - gy) / 9.6));
  const ny = Math.min(1, Math.max(0, 1 - gz / 38));
  return {
    x: Math.round(nx * 1000) / 1000,
    y: Math.round(ny * 1000) / 1000,
  };
}

/** Athlete id → name from single-player plays ("Declan Rice (Arsenal) Pass at 5'"). */
function namesFromText(plays: Obj[]): Map<string, string> {
  const names = new Map<string, string>();
  for (const play of plays) {
    const participants = arr(play.participants);
    if (participants.length !== 1) continue;
    const id = refId(get(participants[0], "athlete", "$ref"), "athletes");
    const name = /^([^()]+?) \(/.exec(str(play.text) ?? "")?.[1]?.trim();
    if (id && name && !names.has(id)) names.set(id, name);
  }
  return names;
}

/**
 * The feed never names a pass receiver. When the next located event is by the same side, a
 * different player, the same period and within RECEIVER_WINDOW_SECONDS, that player is taken as
 * the receiver and the event is flagged `receiverInferred`.
 */
function inferReceivers(events: MatchEvent[], nameOf: (id?: string) => string | undefined) {
  for (let i = 0; i < events.length; i++) {
    const event = events[i]!;
    if (!PASS_LIKE.has(event.category) || !event.side || !event.playerId) continue;
    let next: MatchEvent | undefined;
    for (let j = i + 1; j < events.length; j++) {
      const candidate = events[j]!;
      if (candidate.period !== event.period) break;
      if (candidate.side && candidate.start) {
        next = candidate;
        break;
      }
    }
    if (
      next &&
      next.side === event.side &&
      next.playerId &&
      next.playerId !== event.playerId &&
      next.clock - event.clock <= RECEIVER_WINDOW_SECONDS
    ) {
      event.receiverId = next.playerId;
      event.receiverName = nameOf(next.playerId) ?? next.playerName;
      event.receiverInferred = true;
    }
  }
}

function feedLine(
  event: MatchEvent,
  short: (id: string | undefined, name: string | undefined) => string,
): string {
  const who = short(event.playerId, event.playerName);
  const other = short(event.assistId, event.assistName);
  const to = event.receiverId ? short(event.receiverId, event.receiverName) : "";
  switch (event.category) {
    case "pass":
      return to ? `${who} → ${to}` : `${who} pass`;
    case "cross":
      return to ? `${who} cross → ${to}` : `${who} cross`;
    case "free-kick":
    case "throw-in":
    case "goal-kick": {
      const label = event.category.replace("-", " ");
      return to ? `${who} ${label} → ${to}` : `${who} ${label}`;
    }
    case "shot":
      if (event.type === "shot-blocked") return `${who} shot blocked`;
      if (event.type === "shot-hit-woodwork") return `${who} hits the woodwork`;
      if (event.penalty) return `${who} misses a penalty`;
      return `${who} shot off target`;
    case "shot-on-target":
      return event.penalty ? `${who} penalty saved` : `${who} shot on target`;
    case "save":
      return `${who} save`;
    case "goal":
      return other ? `GOAL ${who} (assist ${other})` : `GOAL ${who}`;
    case "penalty":
      return `GOAL ${who} (pen)`;
    case "own-goal":
      return `OWN GOAL ${who}`;
    case "tackle":
      return `${who} tackle`;
    case "interception":
      return `${who} interception`;
    case "clearance":
      return `${who} clearance`;
    case "foul":
      return `Foul by ${who}`;
    case "yellow":
      return `Yellow card ${who}`;
    case "red":
      return `Red card ${who}`;
    case "sub":
      return other ? `${who} on, ${other} off` : `${who} on`;
    case "offside":
      return `${who} offside`;
    case "corner":
      return "Corner";
    case "out":
      return "Ball out";
    case "kickoff":
      return "Kick-off";
    case "half-time":
      return "Half-time";
    case "full-time":
      return "Full-time";
    default: {
      const label = event.type.replace(/-+/g, " ");
      return who ? `${who} ${label}` : label;
    }
  }
}
