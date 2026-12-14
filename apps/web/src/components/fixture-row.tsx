import type { Fixture, League } from "@fotmob/espn";
import { Show } from "solid-js";

import { TeamLogo } from "~/components/team-logo";
import { cx, focusRing } from "~/components/ui/cx";
import { useI18n } from "~/i18n";

export function StatusPill(props: { fixture: Fixture }) {
  const { t } = useI18n();
  return (
    <Show
      when={props.fixture.status.state === "in"}
      fallback={
        <span class="text-xs font-medium text-ink-subtle">
          {props.fixture.status.state === "post"
            ? props.fixture.status.detail || t("match.fullTime")
            : ""}
        </span>
      }
    >
      <span class="inline-flex items-center gap-1 text-xs font-bold text-live">
        <span class="size-1.5 animate-pulse rounded-full bg-live" />
        {props.fixture.minute ?? props.fixture.status.detail}
      </span>
    </Show>
  );
}

/** One match line: home — score or kickoff — away, linking to the match page. */
export function FixtureRow(props: { fixture: Fixture; league: League; compact?: boolean }) {
  const { t, formatDate } = useI18n();
  const f = () => props.fixture;
  const played = () => f().status.state !== "pre";
  const homeWon = () => played() && (f().homeScore ?? 0) > (f().awayScore ?? 0);
  const awayWon = () => played() && (f().awayScore ?? 0) > (f().homeScore ?? 0);
  return (
    <a
      href={`/match/${props.league}/${f().id}`}
      aria-label={t("fixture.label", {
        home: f().home.name,
        away: f().away.name,
        result: played()
          ? `${f().homeScore ?? 0}–${f().awayScore ?? 0}`
          : formatDate(new Date(f().date), {
              weekday: "short",
              hour: "2-digit",
              minute: "2-digit",
            }),
      })}
      class={cx(
        "group grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-control px-3 transition-colors hover:bg-surface-hover",
        props.compact ? "py-2" : "py-2.5",
        focusRing,
      )}
    >
      <span class="flex min-w-0 items-center justify-end gap-2 text-end">
        <span
          class={cx("truncate text-sm", homeWon() ? "font-semibold text-ink" : "text-ink-muted")}
        >
          {f().home.short}
        </span>
        <TeamLogo team={f().home} class="size-6" />
      </span>
      <span class="flex min-w-16 flex-col items-center">
        <Show
          when={played()}
          fallback={
            <span class="rounded-md bg-surface-sunken px-2 py-0.5 text-sm font-semibold tabular-nums text-ink">
              {formatDate(new Date(f().date), { hour: "2-digit", minute: "2-digit" })}
            </span>
          }
        >
          <span
            class={cx(
              "rounded-md px-2 py-0.5 text-sm font-bold tabular-nums",
              f().status.state === "in" ? "bg-live/10 text-live" : "bg-primary text-ink-inverse",
            )}
          >
            {f().homeScore ?? 0} – {f().awayScore ?? 0}
          </span>
        </Show>
        <StatusPill fixture={f()} />
      </span>
      <span class="flex min-w-0 items-center gap-2">
        <TeamLogo team={f().away} class="size-6" />
        <span
          class={cx("truncate text-sm", awayWon() ? "font-semibold text-ink" : "text-ink-muted")}
        >
          {f().away.short}
        </span>
      </span>
    </a>
  );
}
