import type { EventCategory, MatchEvent } from "./types";

/** Limits of the buildup walk (ROADMAP "Suggested buildup rule"). */
export const BUILDUP_MAX_GAP_SECONDS = 20;
export const BUILDUP_MAX_SECONDS = 60;

const GOALS: ReadonlySet<EventCategory> = new Set(["goal", "own-goal", "penalty"]);
const STOPS: ReadonlySet<EventCategory> = new Set([
  "out",
  "foul",
  "offside",
  "sub",
  "kickoff",
  "half-time",
  "full-time",
]);
const OPPONENT_POSSESSION: ReadonlySet<EventCategory> = new Set([
  "pass",
  "cross",
  "interception",
  "free-kick",
  "throw-in",
  "goal-kick",
]);
const RESTARTS: ReadonlySet<EventCategory> = new Set([
  "throw-in",
  "corner",
  "free-kick",
  "goal-kick",
]);

/**
 * The events leading to a goal, oldest first, ending with the goal itself.
 *
 * Walks back from the goal while the scoring side keeps the ball. Stops (excluding the event)
 * at a period change, an earlier goal, out / foul / offside / substitution, an opponent pass,
 * restart or interception, a gap over 20 s or 60 s in total. A throw-in, corner, free kick or
 * goal kick by the scoring side starts the move (included). Opponent touches such as tackles,
 * clearances or aerials stay in. Penalties: the goal only. Own goals: the credited side's
 * build-up (the goal event's `side`).
 *
 * `goalId` is the play id (= the summary key event id). If it is missing from `events`, `at`
 * (period + clock) picks the nearest goal within a minute instead.
 */
export function goalBuildup(
  events: MatchEvent[],
  goalId: string,
  at?: { period: number; clock: number },
): MatchEvent[] {
  let index = events.findIndex((event) => event.id === goalId && GOALS.has(event.category));
  if (index < 0 && at) {
    let best = BUILDUP_MAX_SECONDS + 1;
    events.forEach((event, i) => {
      const distance = Math.abs(event.clock - at.clock);
      if (GOALS.has(event.category) && event.period === at.period && distance < best) {
        best = distance;
        index = i;
      }
    });
  }
  const goal = events[index];
  if (!goal) return [];
  if (goal.penalty || !goal.side) return [goal];

  const move: MatchEvent[] = [goal];
  let lastClock = goal.clock;
  for (let i = index - 1; i >= 0; i--) {
    const event = events[i]!;
    if (event.period !== goal.period) break;
    if (goal.clock - event.clock > BUILDUP_MAX_SECONDS) break;
    if (lastClock - event.clock > BUILDUP_MAX_GAP_SECONDS) break;
    if (GOALS.has(event.category) || STOPS.has(event.category)) break;
    if (!event.side) continue; // delays and other team-less markers
    if (event.side !== goal.side) {
      if (OPPONENT_POSSESSION.has(event.category)) break;
    } else if (RESTARTS.has(event.category)) {
      move.push(event);
      break;
    }
    move.push(event);
    lastClock = event.clock;
  }
  return move.reverse();
}
