import type { EventCategory, MatchEvent } from "@fotmob/espn";

const PERIOD_BASE: Record<number, number> = {
  1: 0,
  2: 2700,
  3: 5400,
  4: 6300,
  5: 7200,
};

const PERIOD_LENGTH: Record<number, number> = {
  1: 2700,
  2: 2700,
  3: 900,
  4: 900,
};

export interface PeriodSpan {
  period: number;
  start: number;
  end: number;
}

export interface ReplayTimeline {
  events: MatchEvent[];
  /** Monotonic replay timestamp (seconds) for each event, aligned with `events`. */
  times: number[];
  /** Total replay duration in seconds (at least 1). */
  duration: number;
  /** Monotonic time where the second half starts, if present. */
  halfTimeAt?: number;
  periods: PeriodSpan[];
}

export function isGoalCategory(category: EventCategory): boolean {
  return category === "goal" || category === "own-goal" || category === "penalty";
}

export function isShotCategory(category: EventCategory): boolean {
  return (
    category === "shot" ||
    category === "shot-on-target" ||
    category === "goal" ||
    category === "own-goal" ||
    category === "penalty"
  );
}

/**
 * Maps each play to a monotonic replay timestamp per period.
 * ESPN stamps 1st-half added time with `clock > 2700`, later than 2nd-half kickoff (`2700`).
 */
export function buildTimeline(events: MatchEvent[]): ReplayTimeline {
  if (events.length === 0) {
    return { events, times: [], duration: 1, periods: [] };
  }

  const times: number[] = [];
  const periods: PeriodSpan[] = [];
  let currentPeriod = -1;
  let periodStart = 0;
  let lastTime = 0;
  let halfTimeAt: number | undefined;

  for (let i = 0; i < events.length; i++) {
    const event = events[i]!;
    if (event.period !== currentPeriod) {
      if (currentPeriod !== -1) {
        const minLen = PERIOD_LENGTH[currentPeriod] ?? 0;
        const periodEnd = Math.max(lastTime, periodStart + minLen);
        periods[periods.length - 1]!.end = periodEnd;
        periodStart = periodEnd;
        if (currentPeriod === 1 && event.period === 2) halfTimeAt = periodStart;
      } else {
        periodStart = 0;
      }
      currentPeriod = event.period;
      periods.push({ period: currentPeriod, start: periodStart, end: periodStart });
    }

    const base = PERIOD_BASE[event.period] ?? 7200;
    const within = Math.max(0, event.clock - base);
    const t = Math.max(lastTime, periodStart + within);
    times.push(t);
    lastTime = t;
  }

  if (periods.length > 0) {
    periods[periods.length - 1]!.end = lastTime;
  }

  return {
    events,
    times,
    duration: Math.max(lastTime, 1),
    halfTimeAt,
    periods,
  };
}

/** Last index whose replay time is `<= t` (or `0` when `t` is before the first event). */
export function indexAtTime(times: number[], t: number): number {
  if (times.length === 0) return -1;
  if (t <= times[0]!) return 0;
  let lo = 0;
  let hi = times.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (times[mid]! <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** Formats a monotonic replay timestamp into football clock notation, e.g. `45+2'`, `67:14`. */
export function formatReplayClock(t: number, timeline: ReplayTimeline): string {
  const clamped = Math.max(0, t);
  const span =
    timeline.periods.find((p, idx) => clamped < p.end || idx === timeline.periods.length - 1) ??
    timeline.periods[0];

  if (!span) {
    const mins = Math.floor(clamped / 60);
    const secs = Math.floor(clamped % 60);
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }

  const base = PERIOD_BASE[span.period] ?? 7200;
  const nominal = PERIOD_LENGTH[span.period];
  const within = Math.max(0, clamped - span.start);

  if (nominal && within > nominal) {
    const baseMin = Math.floor((base + nominal) / 60);
    const extra = within - nominal;
    const extraMin = Math.floor(extra / 60);
    const extraSec = Math.floor(extra % 60);
    return `${baseMin}+${extraMin}:${String(extraSec).padStart(2, "0")}`;
  }

  const total = base + within;
  const mins = Math.floor(total / 60);
  const secs = Math.floor(total % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
