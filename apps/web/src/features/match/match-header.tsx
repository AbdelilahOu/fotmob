import type { KeyEvent, League, MatchSummary } from "@fotmob/espn";
import { createMemo, For, Show } from "solid-js";

import { TeamLogo } from "~/components/team-logo";
import { cx, focusRing } from "~/components/ui/cx";
import { IconChevronStart, IconPlay } from "~/components/ui/icons";
import { useI18n } from "~/i18n";
import { leagueName } from "~/lib/leagues";
import type { LiveOverlay } from "~/lib/live";

const GOAL_KINDS = new Set<KeyEvent["kind"]>(["goal", "own-goal", "penalty-goal"]);

export function MatchHeader(props: {
  league: League;
  summary: MatchSummary;
  live: LiveOverlay;
  liveConnected: boolean;
  onPlayGoal?: (goal: KeyEvent) => void;
}) {
  const { t, formatDate } = useI18n();
  const header = () => props.summary.header;
  const status = () => props.live.status ?? header().status;
  const homeScore = () => props.live.homeScore ?? header().homeScore;
  const awayScore = () => props.live.awayScore ?? header().awayScore;
  const played = () => status().state !== "pre";
  const isLive = () => status().state === "in";
  const clockLabel = () => props.live.clock ?? status().detail;

  const goals = createMemo(() => {
    const map = new Map<string, KeyEvent>();
    for (const ev of props.summary.keyEvents) {
      if (GOAL_KINDS.has(ev.kind)) map.set(ev.id, ev);
    }
    for (const ev of props.live.keyEvents ?? []) {
      if (GOAL_KINDS.has(ev.kind)) map.set(ev.id, ev);
    }
    return [...map.values()].sort((a, b) => a.period - b.period || a.clock - b.clock);
  });

  const homeGoals = createMemo(() => goals().filter((g) => g.side === "home"));
  const awayGoals = createMemo(() => goals().filter((g) => g.side === "away"));

  return (
    <header class="rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <a
          href={`/league/${props.league}`}
          class={cx(
            "inline-flex items-center gap-1 rounded-control px-1.5 py-1 font-medium text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink",
            focusRing,
          )}
        >
          <IconChevronStart class="size-4 rtl:-scale-x-100" />
          <span>{t("match.backToLeague", { league: leagueName(props.league) })}</span>
        </a>
        <div class="flex items-center gap-2">
          <span>
            {formatDate(new Date(header().date), {
              weekday: "short",
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
          <Show when={isLive() && props.liveConnected}>
            <span
              class="inline-flex items-center gap-1.5 rounded-full bg-live/10 px-2 py-0.5 font-semibold text-live"
              title={t("match.liveConnected")}
            >
              <span class="size-1.5 animate-pulse rounded-full bg-live" />
              {t("match.live")}
            </span>
          </Show>
        </div>
      </div>

      <h1 class="sr-only">
        {header().home.name} – {header().away.name}
      </h1>
      <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
        <div class="flex min-w-0 flex-col items-end gap-1.5 text-end sm:flex-row sm:items-center sm:justify-end sm:gap-3">
          <span class="truncate text-base font-bold text-ink sm:text-xl">
            {header().home.short}
          </span>
          <TeamLogo team={header().home} class="size-10 sm:size-12" />
        </div>

        <div class="flex flex-col items-center gap-1">
          <Show
            when={played()}
            fallback={
              <span class="rounded-lg bg-surface-sunken px-3 py-1 text-lg font-bold tabular-nums text-ink sm:text-xl">
                {formatDate(new Date(header().date), { hour: "2-digit", minute: "2-digit" })}
              </span>
            }
          >
            <span class="rounded-lg bg-stage px-3.5 py-1 text-2xl font-bold tracking-tight tabular-nums text-white sm:text-3xl">
              {homeScore() ?? 0} – {awayScore() ?? 0}
            </span>
          </Show>
          <Show
            when={isLive()}
            fallback={
              <span class="text-xs font-semibold text-ink-subtle">
                {status().state === "post" ? status().detail || t("match.fullTime") : ""}
              </span>
            }
          >
            <span class="inline-flex items-center gap-1.5 text-xs font-bold text-live">
              <span class="size-1.5 animate-pulse rounded-full bg-live" />
              {clockLabel()}
            </span>
          </Show>
        </div>

        <div class="flex min-w-0 flex-col-reverse items-start gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <TeamLogo team={header().away} class="size-10 sm:size-12" />
          <span class="truncate text-base font-bold text-ink sm:text-xl">
            {header().away.short}
          </span>
        </div>
      </div>

      <Show when={homeGoals().length > 0 || awayGoals().length > 0}>
        <div class="mt-4 grid grid-cols-2 gap-4 border-t border-line/70 pt-3 text-xs">
          <ul class="flex flex-col items-end gap-1 text-end">
            <For each={homeGoals()}>
              {(goal) => <GoalScorerItem goal={goal} onPlay={props.onPlayGoal} />}
            </For>
          </ul>
          <ul class="flex flex-col items-start gap-1 text-start">
            <For each={awayGoals()}>
              {(goal) => <GoalScorerItem goal={goal} onPlay={props.onPlayGoal} />}
            </For>
          </ul>
        </div>
      </Show>
    </header>
  );
}

function GoalScorerItem(props: { goal: KeyEvent; onPlay?: (goal: KeyEvent) => void }) {
  const { t } = useI18n();
  const g = () => props.goal;
  const suffix = () =>
    g().kind === "own-goal"
      ? ` (${t("match.ownGoalShort")})`
      : g().kind === "penalty-goal"
        ? ` (${t("match.penaltyShort")})`
        : "";
  const scorer = () => g().playerName ?? g().text;

  return (
    <li>
      <Show
        when={props.onPlay}
        fallback={
          <span class="text-ink-muted">
            <span class="font-medium text-ink">{scorer()}</span>
            {suffix()} <span class="tabular-nums text-ink-subtle">{g().minute}</span>
          </span>
        }
      >
        {(play) => (
          <button
            type="button"
            onClick={() => play()(g())}
            aria-label={t("match.playGoalLabel", { scorer: scorer(), minute: g().minute })}
            class={cx(
              "inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink",
              focusRing,
            )}
          >
            <IconPlay class="size-3 shrink-0 text-primary" />
            <span class="font-medium text-ink">{scorer()}</span>
            {suffix()}
            <span class="tabular-nums text-ink-subtle">{g().minute}</span>
          </button>
        )}
      </Show>
    </li>
  );
}
