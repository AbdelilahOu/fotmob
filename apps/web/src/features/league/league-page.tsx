import type { Fixture, League, StandingRow } from "@fotmob/espn";
import { Title } from "@solidjs/meta";
import { useSearchParams } from "@solidjs/router";
import { useQuery } from "@tanstack/solid-query";
import {
  createEffect,
  createMemo,
  createSignal,
  Errored,
  For,
  lazy,
  Loading,
  Show,
} from "solid-js";

import { FixtureRow } from "~/components/fixture-row";
import { TeamLogo } from "~/components/team-logo";
import { Button } from "~/components/ui/button";
import { cx } from "~/components/ui/cx";
import { IconCalendar, IconChevronEnd, IconChevronStart, IconTrophy } from "~/components/ui/icons";
import { Card } from "~/components/ui/layout";
import { EmptyState, ErrorState, Skeleton } from "~/components/ui/states";
import { Tabs, TabsList, TabsPanel, TabsTab } from "~/components/ui/tabs";

const Select = lazy(() => import("~/components/ui/select").then((m) => ({ default: m.Select })));
import { useI18n } from "~/i18n";
import { daysQuery, scoreboardQuery, standingsQuery } from "~/lib/api";
import { leagueCountry, leagueLogo, leagueName } from "~/lib/leagues";
import { currentRound, groupRounds, todayIso, type Round } from "~/lib/rounds";

type LeagueTab = "fixtures" | "table";

function parseTab(value: string | string[] | undefined): LeagueTab {
  return value === "table" ? "table" : "fixtures";
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function LeaguePage(props: { league: League }) {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = createSignal<LeagueTab>(parseTab(searchParams.tab));

  createEffect(
    () => parseTab(searchParams.tab),
    (next) => {
      setTab(next);
    },
  );

  const name = () => leagueName(props.league);
  const country = () => leagueCountry(props.league);

  function handleTabChange(next: string | null) {
    if (next !== "fixtures" && next !== "table") return;
    setTab(next);
    setSearchParams({ tab: next === "fixtures" ? undefined : next }, { replace: true });
  }

  return (
    <div class="mx-auto flex w-full max-w-page flex-col gap-6">
      <Title>
        {name()} · {t("app.name")}
      </Title>

      <header class="flex items-center gap-4 rounded-card border border-line bg-surface px-5 py-5 shadow-card sm:px-6">
        <img
          src={leagueLogo(props.league)}
          alt=""
          class="size-12 shrink-0 object-contain sm:size-14"
        />
        <div class="flex min-w-0 flex-col">
          <h1 class="truncate text-title font-bold tracking-tight text-ink sm:text-display">
            {name()}
          </h1>
          <Show when={country()}>
            <p class="text-sm text-ink-muted">{country()}</p>
          </Show>
        </div>
      </header>

      <Tabs value={tab()} onValueChange={handleTabChange}>
        <TabsList aria-label={t("league.tabsLabel")}>
          <TabsTab value="fixtures">
            <IconCalendar class="size-4" />
            {t("league.fixturesTab")}
          </TabsTab>
          <TabsTab value="table">
            <IconTrophy class="size-4" />
            {t("league.tableTab")}
          </TabsTab>
        </TabsList>

        <TabsPanel value="fixtures">
          <Errored
            fallback={(_err, reset) => (
              <ErrorState
                title={t("errors.feedTitle")}
                description={t("errors.feed")}
                action={
                  <Button variant="secondary" size="sm" onClick={reset}>
                    {t("common.retry")}
                  </Button>
                }
              />
            )}
          >
            <Loading fallback={<FixturesSkeleton />}>
              <FixturesTab league={props.league} />
            </Loading>
          </Errored>
        </TabsPanel>

        <TabsPanel value="table">
          <Errored
            fallback={(_err, reset) => (
              <ErrorState
                title={t("errors.feedTitle")}
                description={t("errors.feed")}
                action={
                  <Button variant="secondary" size="sm" onClick={reset}>
                    {t("common.retry")}
                  </Button>
                }
              />
            )}
          >
            <Loading fallback={<TableSkeleton />}>
              <TableTab league={props.league} />
            </Loading>
          </Errored>
        </TabsPanel>
      </Tabs>
    </div>
  );
}

function FixturesTab(props: { league: League }) {
  const { t, formatDate } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const board = useQuery(() => scoreboardQuery(props.league));
  const rounds = createMemo(() => groupRounds(board.data.calendar));
  const defaultRound = createMemo(() => currentRound(rounds(), todayIso()));

  const [selectedStart, setSelectedStart] = createSignal<string | undefined>(
    firstParam(searchParams.round),
  );

  // Reset round selection when navigating between leagues.
  createEffect(
    () => props.league,
    () => {
      setSelectedStart(firstParam(searchParams.round));
    },
  );

  const activeIndex = createMemo(() => {
    const list = rounds();
    if (list.length === 0) return -1;
    const picked = selectedStart();
    if (picked) {
      const idx = list.findIndex((r) => r.start === picked);
      if (idx >= 0) return idx;
    }
    const def = defaultRound();
    if (def) {
      const idx = list.findIndex((r) => r.start === def.start);
      if (idx >= 0) return idx;
    }
    return 0;
  });

  const activeRound = createMemo<Round | undefined>(() => {
    const idx = activeIndex();
    return idx >= 0 ? rounds()[idx] : undefined;
  });

  const roundRange = (round: Round) => {
    const start = formatDate(new Date(`${round.start}T12:00:00Z`), {
      month: "short",
      day: "numeric",
    });
    if (round.start === round.end) return start;
    const end = formatDate(new Date(`${round.end}T12:00:00Z`), {
      month: "short",
      day: "numeric",
    });
    return `${start}–${end}`;
  };

  const options = createMemo(() =>
    rounds().map((round, index) => ({
      value: round.start,
      label: `${t("league.matchdayLabel", { number: index + 1 })} · ${roundRange(round)}`,
    })),
  );

  function selectRound(start: string | null) {
    if (!start) return;
    setSelectedStart(start);
    setSearchParams({ round: start }, { replace: true });
  }

  function step(delta: -1 | 1) {
    const next = rounds()[activeIndex() + delta];
    if (next) selectRound(next.start);
  }

  return (
    <Show
      when={activeRound()}
      fallback={
        <EmptyState
          title={t("league.fixturesTab")}
          description={t("league.noFixtures")}
          icon={<IconCalendar class="size-6" />}
        />
      }
    >
      {(round) => (
        <div class="flex flex-col gap-4">
          <div class="flex flex-wrap items-end justify-between gap-3 rounded-card border border-line bg-surface p-3 shadow-card sm:px-4">
            <div class="flex items-center gap-2">
              <Button
                variant="secondary"
                size="icon"
                aria-label={t("league.prevMatchday")}
                disabled={activeIndex() <= 0}
                onClick={() => step(-1)}
              >
                <IconChevronStart class="size-4 rtl:-scale-x-100" />
              </Button>
              <Button
                variant="secondary"
                size="icon"
                aria-label={t("league.nextMatchday")}
                disabled={activeIndex() >= rounds().length - 1}
                onClick={() => step(1)}
              >
                <IconChevronEnd class="size-4 rtl:-scale-x-100" />
              </Button>
            </div>
            <Select
              label={t("league.selectMatchday")}
              options={options()}
              value={round().start}
              onValueChange={selectRound}
              class="min-w-56 flex-1 sm:max-w-xs"
            />
          </div>

          <Loading fallback={<FixturesSkeleton />}>
            <MatchdayFixtures league={props.league} days={round().days} />
          </Loading>
        </div>
      )}
    </Show>
  );
}

function MatchdayFixtures(props: { league: League; days: string[] }) {
  const { t, formatDate } = useI18n();
  const fixtures = useQuery(() => daysQuery(props.league, props.days));

  const grouped = createMemo(() => {
    const map = new Map<string, Fixture[]>();
    for (const fixture of fixtures.data) {
      const dayKey = fixture.date.slice(0, 10);
      const list = map.get(dayKey);
      if (list) list.push(fixture);
      else map.set(dayKey, [fixture]);
    }
    return [...map.entries()].map(([day, list]) => ({ day, list }));
  });

  return (
    <Show
      when={grouped().length > 0}
      fallback={
        <EmptyState
          title={t("league.fixturesTab")}
          description={t("league.noFixtures")}
          icon={<IconCalendar class="size-6" />}
        />
      }
    >
      <div class="flex flex-col gap-4">
        <For each={grouped()}>
          {(group) => (
            <Card class="p-2 sm:p-3">
              <h2 class="px-3 pb-2 text-xs font-semibold tracking-wide text-ink-subtle uppercase">
                {formatDate(new Date(`${group.day}T12:00:00Z`), {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </h2>
              <div class="flex flex-col divide-y divide-line/60">
                <For each={group.list}>
                  {(fixture) => <FixtureRow fixture={fixture} league={props.league} />}
                </For>
              </div>
            </Card>
          )}
        </For>
      </div>
    </Show>
  );
}

function TableTab(props: { league: League }) {
  const { t, formatNumber } = useI18n();
  const standings = useQuery(() => standingsQuery(props.league));

  const legend = createMemo(() => {
    const seen = new Map<string, string>();
    for (const row of standings.data) {
      if (row.note?.description && row.note.color && !seen.has(row.note.description)) {
        seen.set(row.note.description, row.note.color);
      }
    }
    return [...seen.entries()].map(([description, color]) => ({ description, color }));
  });

  const formatGd = (gd: number) => (gd > 0 ? `+${formatNumber(gd)}` : formatNumber(gd));

  return (
    <Show
      when={standings.data.length > 0}
      fallback={
        <EmptyState
          title={t("league.tableTab")}
          description={t("league.noTable")}
          icon={<IconTrophy class="size-6" />}
        />
      }
    >
      <div class="flex flex-col gap-3">
        <Card class="overflow-hidden p-0 sm:p-0">
          <div class="overflow-x-auto">
            <table class="w-full border-collapse text-sm">
              <caption class="sr-only">
                {t("league.table.caption", { league: leagueName(props.league) })}
              </caption>
              <thead>
                <tr class="border-b border-line bg-surface-sunken/60 text-xs font-semibold text-ink-subtle uppercase">
                  <th scope="col" class="w-10 py-3 ps-4 pe-2 text-start">
                    {t("league.table.rank")}
                  </th>
                  <th scope="col" class="py-3 pe-3 text-start">
                    {t("league.table.team")}
                  </th>
                  <th scope="col" class="px-2 py-3 text-end">
                    {t("league.table.played")}
                  </th>
                  <th scope="col" class="px-2 py-3 text-end">
                    {t("league.table.won")}
                  </th>
                  <th scope="col" class="px-2 py-3 text-end">
                    {t("league.table.drawn")}
                  </th>
                  <th scope="col" class="px-2 py-3 text-end">
                    {t("league.table.lost")}
                  </th>
                  <th scope="col" class="hidden px-2 py-3 text-end sm:table-cell">
                    {t("league.table.goalsFor")}
                  </th>
                  <th scope="col" class="hidden px-2 py-3 text-end sm:table-cell">
                    {t("league.table.goalsAgainst")}
                  </th>
                  <th scope="col" class="px-2 py-3 text-end">
                    {t("league.table.goalDifference")}
                  </th>
                  <th scope="col" class="py-3 ps-2 pe-4 text-end">
                    {t("league.table.points")}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-line/70">
                <For each={standings.data}>
                  {(row) => <StandingTableRow row={row} formatGd={formatGd} />}
                </For>
              </tbody>
            </table>
          </div>
        </Card>

        <Show when={legend().length > 0}>
          <ul class="flex flex-wrap gap-x-5 gap-y-1.5 px-1 text-xs text-ink-muted">
            <For each={legend()}>
              {(entry) => (
                <li class="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    class="size-2.5 shrink-0 rounded-full"
                    style={{ background: entry.color }}
                  />
                  <span>{entry.description}</span>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </div>
    </Show>
  );
}

function StandingTableRow(props: { row: StandingRow; formatGd: (gd: number) => string }) {
  const { formatNumber } = useI18n();
  const r = () => props.row;
  return (
    <tr class="transition-colors hover:bg-surface-hover">
      <td class="relative py-2.5 ps-4 pe-2 font-semibold tabular-nums text-ink-muted">
        <Show when={r().note?.color}>
          {(color) => (
            <span
              aria-hidden="true"
              class="absolute inset-y-1.5 start-0 w-1 rounded-e-full"
              style={{ background: color() }}
            />
          )}
        </Show>
        {formatNumber(r().rank)}
      </td>
      <td class="py-2.5 pe-3">
        <div class="flex min-w-0 items-center gap-2.5">
          <TeamLogo team={r().team} class="size-6" />
          <span class="truncate font-medium text-ink">{r().team.short}</span>
        </div>
      </td>
      <td class="px-2 py-2.5 text-end tabular-nums text-ink-muted">{formatNumber(r().played)}</td>
      <td class="px-2 py-2.5 text-end tabular-nums text-ink-muted">{formatNumber(r().won)}</td>
      <td class="px-2 py-2.5 text-end tabular-nums text-ink-muted">{formatNumber(r().drawn)}</td>
      <td class="px-2 py-2.5 text-end tabular-nums text-ink-muted">{formatNumber(r().lost)}</td>
      <td class="hidden px-2 py-2.5 text-end tabular-nums text-ink-muted sm:table-cell">
        {formatNumber(r().goalsFor)}
      </td>
      <td class="hidden px-2 py-2.5 text-end tabular-nums text-ink-muted sm:table-cell">
        {formatNumber(r().goalsAgainst)}
      </td>
      <td
        class={cx(
          "px-2 py-2.5 text-end tabular-nums",
          r().goalDifference > 0
            ? "text-success"
            : r().goalDifference < 0
              ? "text-ink-subtle"
              : "text-ink-muted",
        )}
      >
        {props.formatGd(r().goalDifference)}
      </td>
      <td class="py-2.5 ps-2 pe-4 text-end font-bold tabular-nums text-ink">
        {formatNumber(r().points)}
      </td>
    </tr>
  );
}

function FixturesSkeleton() {
  const { t } = useI18n();
  return (
    <div role="status" class="flex flex-col gap-3">
      <span class="sr-only">{t("common.loading")}</span>
      <Skeleton class="h-16 rounded-card" />
      <Card class="flex flex-col gap-2 p-3">
        <For each={[0, 1, 2, 3, 4, 5]}>{() => <Skeleton class="h-11" />}</For>
      </Card>
    </div>
  );
}

function TableSkeleton() {
  const { t } = useI18n();
  return (
    <Card class="flex flex-col gap-2 p-4">
      <div role="status" class="flex flex-col gap-2">
        <span class="sr-only">{t("common.loading")}</span>
        <For each={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]}>{() => <Skeleton class="h-9" />}</For>
      </div>
    </Card>
  );
}
