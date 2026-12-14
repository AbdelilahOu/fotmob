import { parseLeague, parseScore, parseStatus, parseTeam } from "./common";
import { arr, get, obj, str } from "./json";
import type { Fixture, Scoreboard, StandingRow } from "./types";

/**
 * `site.api.espn.com/apis/site/v2/sports/soccer/{league}/scoreboard?dates=YYYYMMDD` →
 * league info, season calendar and the day's fixtures (sorted by kickoff).
 */
export function parseScoreboard(json: unknown): Scoreboard {
  const league = get(json, "leagues", 0);
  const calendar = arr(get(league, "calendar"))
    .map((entry) => str(entry) ?? str(get(entry, "startDate")) ?? str(get(entry, "value")))
    .filter((date): date is string => date !== undefined)
    .map((date) => date.slice(0, 10));

  const fixtures = arr(get(json, "events"))
    .map(parseFixture)
    .filter((fixture): fixture is Fixture => fixture !== undefined)
    .sort((a, b) => a.date.localeCompare(b.date));

  return { league: parseLeague(league), calendar: [...new Set(calendar)], fixtures };
}

function parseFixture(value: unknown): Fixture | undefined {
  const event = obj(value);
  const id = str(event.id);
  const competition = get(event, "competitions", 0);
  const competitors = arr(get(competition, "competitors")).map(obj);
  const home = competitors.find((c) => c.homeAway === "home") ?? competitors[0];
  const away = competitors.find((c) => c.homeAway === "away") ?? competitors[1];
  if (!id || !home || !away) return undefined;

  const statusRaw = event.status ?? get(competition, "status");
  const status = parseStatus(statusRaw);
  return {
    id,
    date: str(event.date) ?? str(get(competition, "date")) ?? "",
    status,
    minute: status.state === "in" ? str(get(statusRaw, "displayClock")) : undefined,
    home: parseTeam(home.team),
    away: parseTeam(away.team),
    homeScore: parseScore(home.score, status.state),
    awayScore: parseScore(away.score, status.state),
  };
}

/**
 * `site.api.espn.com/apis/v2/sports/soccer/{league}/standings` → table rows sorted by rank.
 * Reads `children[0].standings.entries` (or a top-level `standings.entries`).
 */
export function parseStandings(json: unknown): StandingRow[] {
  const entries = arr(
    get(json, "children", 0, "standings", "entries") ?? get(json, "standings", "entries"),
  );
  return entries
    .map((value, index) => {
      const entry = obj(value);
      const stats = new Map<string, number>();
      for (const stat of arr(entry.stats).map(obj)) {
        const name = str(stat.name);
        const val = typeof stat.value === "number" ? stat.value : Number(stat.displayValue);
        if (name && Number.isFinite(val)) stats.set(name, val);
      }
      const stat = (name: string) => stats.get(name) ?? 0;
      const note = obj(entry.note);
      const description = str(note.description);
      const row: StandingRow = {
        rank: stats.get("rank") ?? index + 1,
        team: parseTeam(entry.team),
        played: stat("gamesPlayed"),
        won: stat("wins"),
        drawn: stat("ties"),
        lost: stat("losses"),
        goalsFor: stat("pointsFor"),
        goalsAgainst: stat("pointsAgainst"),
        goalDifference: stats.get("pointDifferential") ?? stat("pointsFor") - stat("pointsAgainst"),
        points: stat("points"),
        note: description ? { description, color: str(note.color) } : undefined,
      };
      return row;
    })
    .sort((a, b) => a.rank - b.rank);
}
