import { LEAGUES, type League } from "@fotmob/espn";
import { useQuery } from "@tanstack/solid-query";
import { createMemo, Errored, For, Loading, Show } from "solid-js";

import { FixtureRow } from "~/components/fixture-row";
import { cx, focusRing } from "~/components/ui/cx";
import { IconChevronEnd } from "~/components/ui/icons";
import { Skeleton } from "~/components/ui/states";
import { useI18n } from "~/i18n";
import { daysQuery, scoreboardQuery } from "~/lib/api";
import { leagueLogo } from "~/lib/leagues";
import { currentRound, groupRounds, todayIso } from "~/lib/rounds";

const PREVIEW = 6;

export function HomePage() {
  const { t } = useI18n();
  return (
    <div class="mx-auto flex w-full max-w-page flex-col gap-8">
      <header class="relative overflow-hidden rounded-card bg-stage px-6 py-8 text-white sm:px-10 sm:py-10">
        <PitchMotif />
        <div class="relative flex max-w-xl flex-col gap-2">
          <h1 class="text-display font-bold tracking-tight">{t("app.name")}</h1>
          <p class="text-white/75">{t("home.description")}</p>
        </div>
      </header>
      <section aria-labelledby="home-leagues" class="flex flex-col gap-4">
        <h2 id="home-leagues" class="text-heading font-semibold">
          {t("home.leagues")}
        </h2>
        <ul class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <For each={LEAGUES}>
            {(league) => (
              <li class="flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card">
                <a
                  href={`/league/${league.slug}`}
                  class={cx(
                    "flex items-center gap-3 border-b border-line px-4 py-3 transition-colors hover:bg-surface-hover",
                    focusRing,
                  )}
                >
                  <img src={leagueLogo(league.slug)} alt="" class="size-9 object-contain" />
                  <span class="flex flex-1 flex-col">
                    <span class="font-semibold text-ink">{league.name}</span>
                    <span class="text-xs text-ink-subtle">{league.country}</span>
                  </span>
                  <IconChevronEnd class="size-4 text-ink-subtle rtl:-scale-x-100" />
                </a>
                <div class="p-1.5">
                  <Errored
                    fallback={
                      <p class="px-3 py-6 text-center text-sm text-ink-muted">{t("errors.feed")}</p>
                    }
                  >
                    <Loading fallback={<PreviewSkeleton />}>
                      <LatestFixtures league={league.slug} />
                    </Loading>
                  </Errored>
                </div>
              </li>
            )}
          </For>
        </ul>
      </section>
    </div>
  );
}

function LatestFixtures(props: { league: League }) {
  const board = useQuery(() => scoreboardQuery(props.league));
  const round = createMemo(() => currentRound(groupRounds(board.data.calendar), todayIso()));
  return (
    <Show when={round()} fallback={<NoMatches />}>
      {(r) => <RoundPreview league={props.league} days={r().days} />}
    </Show>
  );
}

function RoundPreview(props: { league: League; days: string[] }) {
  const { t } = useI18n();
  const fixtures = useQuery(() => daysQuery(props.league, props.days));
  // Live first, then the latest results, then what is next.
  const picked = createMemo(() => {
    const all = fixtures.data;
    const live = all.filter((f) => f.status.state === "in");
    const done = all.filter((f) => f.status.state === "post").reverse();
    const next = all.filter((f) => f.status.state === "pre");
    return [...live, ...done, ...next].slice(0, PREVIEW);
  });
  return (
    <Show when={picked().length > 0} fallback={<NoMatches />}>
      <div class="flex flex-col">
        <For each={picked()}>
          {(fixture) => <FixtureRow fixture={fixture} league={props.league} compact />}
        </For>
        <Show when={fixtures.data.length > PREVIEW}>
          <a
            href={`/league/${props.league}`}
            class={cx(
              "mt-1 rounded-control px-3 py-2 text-center text-xs font-semibold text-primary hover:bg-surface-hover",
              focusRing,
            )}
          >
            {t("home.allFixtures", { count: fixtures.data.length })}
          </a>
        </Show>
      </div>
    </Show>
  );
}

function NoMatches() {
  const { t } = useI18n();
  return <p class="px-3 py-6 text-center text-sm text-ink-muted">{t("home.noMatches")}</p>;
}

function PreviewSkeleton() {
  const { t } = useI18n();
  return (
    <div role="status" class="flex flex-col gap-1 p-1.5">
      <span class="sr-only">{t("common.loading")}</span>
      <For each={[0, 1, 2, 3]}>{() => <Skeleton class="h-9" />}</For>
    </div>
  );
}

function PitchMotif() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 105 68"
      class="pointer-events-none absolute inset-y-0 end-0 h-full w-auto opacity-20"
      fill="none"
      stroke="white"
      stroke-width="0.5"
    >
      <rect x="0.5" y="0.5" width="104" height="67" />
      <path d="M52.5 0.5v67M0.5 13.84h16.5v40.32H0.5M104.5 13.84H88v40.32h16.5" />
      <circle cx="52.5" cy="34" r="9.15" />
    </svg>
  );
}
