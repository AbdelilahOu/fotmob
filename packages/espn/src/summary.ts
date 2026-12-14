import { parseLeague, parseScore, parseStatus, parseTeam } from "./common";
import { FORMATIONS, slotForPosition } from "./formations";
import { arr, get, num, obj, str } from "./json";
import type {
  KeyEvent,
  KeyEventKind,
  Lineup,
  LineupPlayer,
  MatchHeader,
  MatchSummary,
  Player,
  Side,
  Slot,
} from "./types";

/**
 * `site.api.espn.com/apis/site/v2/sports/soccer/{league}/summary?event={id}` → header, key
 * events, lineups with formation slots, and a player lookup.
 */
export function parseSummary(json: unknown): MatchSummary {
  const header = parseHeader(json);
  const sideOf = (teamId: string | undefined): Side | undefined =>
    teamId === header.home.id ? "home" : teamId === header.away.id ? "away" : undefined;

  const players: Record<string, Player> = {};
  const lineups: Partial<Record<Side, Lineup>> = {};
  for (const rosterValue of arr(get(json, "rosters"))) {
    const roster = obj(rosterValue);
    const teamId = str(get(roster, "team", "id")) ?? "";
    const side: Side =
      roster.homeAway === "home" || roster.homeAway === "away"
        ? roster.homeAway
        : (sideOf(teamId) ?? (lineups.home ? "away" : "home"));
    const entries = arr(roster.roster).map(obj);
    for (const entry of entries) {
      const player = parsePlayer(entry, teamId, side);
      if (player) players[player.id] = player;
    }
    lineups[side] = buildLineup(entries, side, teamId, str(roster.formation) ?? "");
  }

  const keyEvents = arr(get(json, "keyEvents"))
    .map((value) => parseKeyEvent(value, sideOf))
    .filter((event): event is KeyEvent => event !== undefined);

  const empty = (side: Side, teamId: string): Lineup => ({
    side,
    teamId,
    formation: "",
    formationKnown: false,
    starters: [],
    bench: [],
  });
  return {
    header,
    keyEvents,
    lineups: {
      home: lineups.home ?? empty("home", header.home.id),
      away: lineups.away ?? empty("away", header.away.id),
    },
    players,
  };
}

function parseHeader(json: unknown): MatchHeader {
  const head = obj(get(json, "header"));
  const competition = get(head, "competitions", 0);
  const competitors = arr(get(competition, "competitors")).map(obj);
  const home = competitors.find((c) => c.homeAway === "home") ?? competitors[0] ?? {};
  const away = competitors.find((c) => c.homeAway === "away") ?? competitors[1] ?? {};
  const status = parseStatus(get(competition, "status"));
  return {
    id: str(head.id) ?? str(get(competition, "id")) ?? "",
    league: parseLeague(head.league),
    date: str(get(competition, "date")) ?? "",
    status,
    home: parseTeam(home.team),
    away: parseTeam(away.team),
    homeScore: parseScore(home.score, status.state),
    awayScore: parseScore(away.score, status.state),
  };
}

function parsePlayer(
  entry: Record<string, unknown>,
  teamId: string,
  side: Side,
): Player | undefined {
  const athlete = obj(entry.athlete);
  const id = str(athlete.id);
  if (!id) return undefined;
  const name = str(athlete.displayName) ?? str(athlete.fullName) ?? id;
  return {
    id,
    name,
    shortName: str(athlete.shortName) ?? name,
    lastName: str(athlete.lastName) ?? name.split(" ").pop() ?? name,
    jersey: str(entry.jersey) ?? "",
    teamId,
    side,
    position: str(get(entry, "position", "abbreviation")) ?? "",
    starter: entry.starter === true,
    subbedIn: entry.subbedIn === true || obj(entry.subbedIn).didSub === true,
    subbedOut: entry.subbedOut === true || obj(entry.subbedOut).didSub === true,
    headshot: str(get(athlete, "headshot", "href")) ?? str(athlete.headshot),
  };
}

function buildLineup(
  entries: Record<string, unknown>[],
  side: Side,
  teamId: string,
  formation: string,
): Lineup {
  const table = FORMATIONS[formation];
  const starters: LineupPlayer[] = [];
  const bench: LineupPlayer[] = [];
  for (const entry of entries) {
    const playerId = str(get(entry, "athlete", "id"));
    if (!playerId) continue;
    if (entry.starter !== true) {
      bench.push({ playerId });
      continue;
    }
    const formationPlace = num(entry.formationPlace);
    const position = str(get(entry, "position", "abbreviation")) ?? "";
    starters.push({
      playerId,
      formationPlace,
      slot: (formationPlace && table?.[formationPlace]) || slotForPosition(position),
    });
  }
  starters.sort((a, b) => (a.formationPlace ?? 99) - (b.formationPlace ?? 99));
  spreadDuplicates(starters);
  const placesOk =
    table !== undefined &&
    starters.every((p) => p.formationPlace !== undefined && table[p.formationPlace]);
  return { side, teamId, formation, formationKnown: placesOk, starters, bench };
}

/** Two starters on the same slot (fallback path) are pushed apart across the pitch. */
function spreadDuplicates(starters: LineupPlayer[]) {
  const groups = new Map<string, LineupPlayer[]>();
  for (const player of starters) {
    const key = `${player.slot?.x},${player.slot?.y}`;
    groups.set(key, [...(groups.get(key) ?? []), player]);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    group.forEach((player, index) => {
      const base = player.slot as Slot;
      const offset = (index - (group.length - 1) / 2) * 20;
      player.slot = { x: base.x, y: Math.min(95, Math.max(5, base.y + offset)) };
    });
  }
}

function keyEventKind(type: string, scoring: boolean): KeyEventKind | undefined {
  // The summary's ownGoal/penaltyKick flags are null even for own goals and penalties
  // (DATA_SOURCES.md): the type is the reliable signal here.
  if (type === "own-goal") return "own-goal";
  if (scoring && type.startsWith("penalty")) return "penalty-goal";
  if (scoring) return "goal";
  if (type.includes("red")) return "red";
  if (type.includes("yellow")) return "yellow";
  if (type === "substitution") return "sub";
  return undefined;
}

function parseKeyEvent(
  value: unknown,
  sideOf: (teamId: string | undefined) => Side | undefined,
): KeyEvent | undefined {
  const event = obj(value);
  const id = str(event.id);
  const kind = keyEventKind(str(get(event, "type", "type")) ?? "", event.scoringPlay === true);
  const side = sideOf(str(get(event, "team", "id")));
  if (!id || !kind || !side) return undefined;
  const [first, second] = arr(event.participants).map((p) => obj(get(p, "athlete")));
  const clock = num(get(event, "clock", "value")) ?? 0;
  return {
    id,
    kind,
    period: num(get(event, "period", "number")) ?? 1,
    clock,
    minute: str(get(event, "clock", "displayValue")) ?? `${Math.ceil(clock / 60)}'`,
    side,
    playerId: str(first?.id),
    playerName: str(first?.displayName),
    secondPlayerId: str(second?.id),
    secondPlayerName: str(second?.displayName),
    text: str(event.text) ?? str(event.shortText) ?? "",
  };
}
