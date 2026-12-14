/**
 * Output types of `@fotmob/espn`. Everything is plain data (JSON-safe), ready for the web app
 * (#5): fixtures lists, the league table, the match header and lineups, and the whole-match
 * event list the pitch replay animates.
 */

/** Which side of the fixture a team, player or event belongs to. */
export type Side = "home" | "away";

/** A point in the absolute pitch frame: metres, x 0–105 (home attacks towards 105), y 0–68. */
export interface Point {
  x: number;
  y: number;
}

/** A team as the UI shows it. Logo and colours are missing in some responses. */
export interface Team {
  id: string;
  /** Full name, e.g. "AFC Bournemouth". */
  name: string;
  /** Short name, e.g. "Bournemouth". */
  short: string;
  /** Three-letter code, e.g. "BOU". */
  abbr: string;
  logo?: string;
  /** Hex colour without `#`, e.g. "e20520". */
  color?: string;
  alternateColor?: string;
}

/** Match state: `pre` (not started), `in` (live), `post` (finished, postponed…). */
export type MatchState = "pre" | "in" | "post";

export interface MatchStatus {
  state: MatchState;
  /** ESPN status name, e.g. `STATUS_FULL_TIME`, `STATUS_FIRST_HALF`. */
  name: string;
  /** Short label, e.g. "FT", "HT", "67'". */
  detail: string;
  completed: boolean;
}

// ---------------------------------------------------------------------------------------------
// Scoreboard

export interface LeagueInfo {
  id: string;
  /** ESPN slug, e.g. `eng.1`. */
  slug: string;
  name: string;
  abbr: string;
  logo?: string;
}

export interface Fixture {
  id: string;
  /** Kickoff, ISO 8601 (UTC). */
  date: string;
  status: MatchStatus;
  /** Live clock label such as "67'" or "45'+2'"; undefined before kickoff. */
  minute?: string;
  home: Team;
  away: Team;
  /** Goals; null before kickoff. */
  homeScore: number | null;
  awayScore: number | null;
}

export interface Scoreboard {
  league?: LeagueInfo;
  /** Days that have matches this season, `YYYY-MM-DD` (the feed has no date-range query). */
  calendar: string[];
  fixtures: Fixture[];
}

// ---------------------------------------------------------------------------------------------
// Standings

export interface StandingRow {
  rank: number;
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  /** Qualification/relegation note, e.g. "Champions League", with its colour. */
  note?: { description: string; color?: string };
}

// ---------------------------------------------------------------------------------------------
// Summary

export interface Player {
  id: string;
  /** Display name, e.g. "Bukayo Saka". */
  name: string;
  /** e.g. "B. Saka". */
  shortName: string;
  /** e.g. "Saka"; used in the feed text. */
  lastName: string;
  /** Shirt number as text; empty when unknown. */
  jersey: string;
  teamId: string;
  side: Side;
  /** ESPN position abbreviation, e.g. "G", "CD-L", "AM". */
  position: string;
  starter: boolean;
  subbedIn: boolean;
  subbedOut: boolean;
  /** Rare (about 1 in 10 players); draw a numbered circle otherwise. */
  headshot?: string;
}

/**
 * A slot in a formation diagram, in the team's own frame: `x` 0 (own goal line) → 100 (opponent
 * goal line), `y` 0 (team's right touchline) → 100 (team's left). Not a tracked position.
 * Use `slotToPitch` to place it on the shared pitch.
 */
export interface Slot {
  x: number;
  y: number;
}

export interface LineupPlayer {
  playerId: string;
  /** Opta formation place 1–11 (1 = goalkeeper); undefined for bench players. */
  formationPlace?: number;
  /** Diagram slot for starters; undefined for the bench. */
  slot?: Slot;
}

export interface Lineup {
  side: Side;
  teamId: string;
  /** e.g. "4-2-3-1"; empty when the feed has none. */
  formation: string;
  /** True when the slots come from a known formation table, false for the position fallback. */
  formationKnown: boolean;
  starters: LineupPlayer[];
  bench: LineupPlayer[];
}

export type KeyEventKind = "goal" | "own-goal" | "penalty-goal" | "yellow" | "red" | "sub";

/** A headline event from the summary (goals, cards, subs) for the match header list. */
export interface KeyEvent {
  /** Same id as the matching play in `parsePlays`. */
  id: string;
  kind: KeyEventKind;
  period: number;
  /** Seconds since kickoff (2nd half starts at 2700). */
  clock: number;
  /** e.g. "45'+3'". */
  minute: string;
  /** For goals and own goals: the side credited with the goal. Otherwise the acting side. */
  side: Side;
  /** Scorer (own goal: the player who put it in), carded player or player coming on. */
  playerId?: string;
  playerName?: string;
  /** Goal assister, or the player going off for a sub. */
  secondPlayerId?: string;
  secondPlayerName?: string;
  text: string;
}

export interface MatchHeader {
  id: string;
  league?: LeagueInfo;
  date: string;
  status: MatchStatus;
  home: Team;
  away: Team;
  homeScore: number | null;
  awayScore: number | null;
}

export interface MatchSummary {
  header: MatchHeader;
  keyEvents: KeyEvent[];
  lineups: { home: Lineup; away: Lineup };
  /** Every rostered player by athlete id. */
  players: Record<string, Player>;
}

// ---------------------------------------------------------------------------------------------
// Plays

export type EventCategory =
  | "pass"
  | "cross"
  | "shot"
  | "shot-on-target"
  | "save"
  | "goal"
  | "own-goal"
  | "penalty"
  | "tackle"
  | "interception"
  | "clearance"
  | "foul"
  | "yellow"
  | "red"
  | "sub"
  | "offside"
  | "corner"
  | "free-kick"
  | "throw-in"
  | "goal-kick"
  | "out"
  | "kickoff"
  | "half-time"
  | "full-time"
  | "other";

/** One play of the match, in the absolute pitch frame. */
export interface MatchEvent {
  id: string;
  /** Raw ESPN play type, e.g. `goal---header`, for finer labels. */
  type: string;
  category: EventCategory;
  period: number;
  /** Seconds since kickoff, continuous across halves (2nd half starts at 2700). */
  clock: number;
  /** e.g. "34'" or "45'+2'". */
  minute: string;
  /** Acting side; for goals and own goals the side credited with the goal. */
  side?: Side;
  teamId?: string;
  /** Acting player (own goal: the player who put it in, from the other side). */
  playerId?: string;
  playerName?: string;
  /** Receiver of a pass/cross/restart, when one can be inferred (see `receiverInferred`). */
  receiverId?: string;
  receiverName?: string;
  /** Always true when `receiverId` is set: the feed never names receivers, it is a guess. */
  receiverInferred?: boolean;
  /** Assister on goals (from the play's participants). */
  assistId?: string;
  assistName?: string;
  /** Where the event happened; undefined when the feed has no location. */
  start?: Point;
  /** Where the ball went (passes, shots); undefined when unknown. */
  end?: Point;
  /**
   * Goal-mouth impact coordinates from the shooter's view (`x`: 0 = left post → 1 = right post,
   * `y`: 0 = crossbar → 1 = ground), parsed from ESPN's `goalPositionY` / `goalPositionZ`.
   */
  goalMouth?: Point;
  /** Goal from the spot (also on missed/saved penalties). */
  penalty: boolean;
  ownGoal: boolean;
  /** Score after this event. */
  homeScore: number;
  awayScore: number;
  /** Short kill-feed line, e.g. "Saka → Ødegaard", "GOAL Havertz (pen)". */
  feed: string;
  /** ESPN's full sentence. */
  text: string;
  /** Goals, cards and subs: worth a marker on the timeline. */
  isKey: boolean;
}

/** One raw `plays?page=N` response; pass them all, in any order. */
export type PlaysPage = unknown;

/** Context `parsePlays` needs: plays carry team ids but not which side is home. */
export interface PlaysContext {
  homeTeamId: string;
  awayTeamId: string;
  /** Roster lookup (from `parseSummary`) for short names in the feed text. */
  players?: Record<string, Player>;
}
