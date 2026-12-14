/**
 * ESPN's calendar lists the days that have matches, not matchdays. A matchday here is a run of
 * match days with gaps under two days, at most five days long; it can differ from the official
 * round when a weekend round runs straight into a midweek one.
 */
export interface Round {
  /** First day, `YYYY-MM-DD`; also the round's id in the URL. */
  start: string;
  end: string;
  days: string[];
}

const DAY = 86_400_000;
const time = (day: string) => Date.parse(`${day}T00:00:00Z`);

export function groupRounds(calendar: string[]): Round[] {
  const rounds: Round[] = [];
  for (const day of [...new Set(calendar)].sort()) {
    const last = rounds.at(-1);
    if (last && time(day) - time(last.end) < 2 * DAY && time(day) - time(last.start) < 5 * DAY) {
      last.days.push(day);
      last.end = day;
    } else {
      rounds.push({ start: day, end: day, days: [day] });
    }
  }
  return rounds;
}

/** The latest round that has started by `today`, or the first one before the season. */
export function currentRound(rounds: Round[], today: string): Round | undefined {
  let found: Round | undefined;
  for (const round of rounds) if (round.start <= today) found = round;
  return found ?? rounds[0];
}

export const todayIso = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};
