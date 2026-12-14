import { goalBuildup, parsePlays, type KeyEvent, type League, type MatchEvent } from "@fotmob/espn";
import { Title } from "@solidjs/meta";
import { useSearchParams } from "@solidjs/router";
import { useQuery, useQueryClient } from "@tanstack/solid-query";
import {
  createEffect,
  createMemo,
  createSignal,
  Errored,
  lazy,
  Loading,
  onCleanup,
  Show,
} from "solid-js";

import { Button } from "~/components/ui/button";
import { IconBall } from "~/components/ui/icons";
import { EmptyState, ErrorState, Skeleton } from "~/components/ui/states";
import { Tabs, TabsList, TabsPanel, TabsTab } from "~/components/ui/tabs";
import { useI18n } from "~/i18n";
import { fetchPlaysPage, summaryQuery } from "~/lib/api";
import { createLiveMatch } from "~/lib/live";

import { EventFeed } from "./event-feed";
import { MatchHeader } from "./match-header";
import type { EventFilter, Speed } from "./replay-controls";
import { ReplayPitch } from "./replay-pitch";
import { buildTimeline, indexAtTime } from "./timeline";

const LineupsView = lazy(() => import("./lineups-view").then((m) => ({ default: m.LineupsView })));
const ReplayControls = lazy(() =>
  import("./replay-controls").then((m) => ({ default: m.ReplayControls })),
);

type MatchTab = "replay" | "lineups";

function parseTab(value: string | string[] | undefined): MatchTab {
  return value === "lineups" ? "lineups" : "replay";
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function MatchPage(props: { league: League; id: string }) {
  const { t } = useI18n();

  return (
    <div class="mx-auto flex w-full max-w-page flex-col gap-6">
      <Errored
        fallback={(_err, reset) => (
          <ErrorState
            title={t("match.notFoundTitle")}
            description={t("match.notFoundDescription")}
            action={
              <Button variant="secondary" size="sm" onClick={reset}>
                {t("common.retry")}
              </Button>
            }
          />
        )}
      >
        <Loading fallback={<MatchSkeleton />}>
          <MatchContent league={props.league} id={props.id} />
        </Loading>
      </Errored>
    </div>
  );
}

function MatchContent(props: { league: League; id: string }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const summary = useQuery(() => summaryQuery(props.league, props.id));
  const [tab, setTab] = createSignal<MatchTab>(parseTab(searchParams.tab));

  createEffect(
    () => parseTab(searchParams.tab),
    (next) => {
      setTab(next);
    },
  );

  const isLive = () => {
    const state = live.state().status?.state ?? summary.data.header.status.state;
    return state === "in";
  };
  const isFinal = () => {
    const state = live.state().status?.state ?? summary.data.header.status.state;
    return state === "post";
  };
  const isPre = () => {
    const state = live.state().status?.state ?? summary.data.header.status.state;
    return state === "pre";
  };

  // Page-by-page plays loader (page 1 first, remaining pages in background).
  const [rawPages, setRawPages] = createSignal<unknown[]>([]);
  const [totalPages, setTotalPages] = createSignal(0);
  const [playsLoading, setPlaysLoading] = createSignal(false);
  const [playsError, setPlaysError] = createSignal(false);
  const [reloadToken, setReloadToken] = createSignal(0);

  let refreshLiveTail: (() => void) | undefined;

  const live = createLiveMatch({
    league: () => props.league,
    id: () => props.id,
    active: isLive,
    onEvent: () => refreshLiveTail?.(),
  });

  // Load page 1 immediately, then stream remaining pages in the background.
  createEffect(
    () =>
      isPre()
        ? undefined
        : `${props.league}:${props.id}:${isFinal() ? "post" : "in"}:${reloadToken()}`,
    (key) => {
      if (!key) return;
      let cancelled = false;
      const league = props.league;
      const id = props.id;
      const final = isFinal();

      setPlaysLoading(true);
      setPlaysError(false);

      const loadAll = async () => {
        try {
          const first = await fetchPlaysPage(queryClient, league, id, 1, { final });
          if (cancelled) return;
          const pages: unknown[] = [first.raw];
          setRawPages([...pages]);
          setTotalPages(first.pageCount);
          setPlaysLoading(false);

          for (let page = 2; page <= first.pageCount; page++) {
            const next = await fetchPlaysPage(queryClient, league, id, page, { final });
            if (cancelled) return;
            pages[page - 1] = next.raw;
            setTotalPages(Math.max(first.pageCount, next.pageCount));
            setRawPages([...pages]);
          }
        } catch {
          if (!cancelled) {
            setPlaysLoading(false);
            if (rawPages().length === 0) setPlaysError(true);
          }
        }
      };

      void loadAll();
      return () => {
        cancelled = true;
      };
    },
  );

  // Live matches only: refetch the last plays page on WS event or every 60s (paused when hidden).
  createEffect(
    () => (isLive() ? `${props.league}:${props.id}` : undefined),
    (key) => {
      if (!key) {
        refreshLiveTail = undefined;
        return;
      }
      let disposed = false;
      let inflight = false;
      const league = props.league;
      const id = props.id;

      const refetchTail = async () => {
        if (disposed || inflight) return;
        if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
        inflight = true;
        try {
          const currentTotal = Math.max(1, totalPages());
          const updated = await fetchPlaysPage(queryClient, league, id, currentTotal, {
            final: false,
            force: true,
          });
          if (disposed) return;
          setRawPages((prev) => {
            const copy = [...prev];
            copy[currentTotal - 1] = updated.raw;
            return copy;
          });
          if (updated.pageCount > currentTotal) {
            setTotalPages(updated.pageCount);
            for (let p = currentTotal + 1; p <= updated.pageCount; p++) {
              const extra = await fetchPlaysPage(queryClient, league, id, p, {
                final: false,
                force: true,
              });
              if (disposed) return;
              setRawPages((prev) => {
                const copy = [...prev];
                copy[p - 1] = extra.raw;
                return copy;
              });
            }
          }
        } catch {
          // Keep existing plays on transient live poll errors.
        } finally {
          inflight = false;
        }
      };

      refreshLiveTail = () => void refetchTail();

      const interval = setInterval(() => void refetchTail(), 60_000);
      const onVisibility = () => {
        if (document.visibilityState === "visible") void refetchTail();
      };
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", onVisibility);
      }

      return () => {
        disposed = true;
        refreshLiveTail = undefined;
        clearInterval(interval);
        if (typeof document !== "undefined") {
          document.removeEventListener("visibilitychange", onVisibility);
        }
      };
    },
  );

  const events = createMemo<MatchEvent[]>(() => {
    const pages = rawPages();
    if (pages.length === 0) return [];
    const data = summary.data;
    return parsePlays(pages, {
      homeTeamId: data.header.home.id,
      awayTeamId: data.header.away.id,
      players: data.players,
    });
  });

  const timeline = createMemo(() => buildTimeline(events()));

  // Replay playback state
  const [currentTime, setCurrentTime] = createSignal(0);
  const [playing, setPlaying] = createSignal(false);
  const [speed, setSpeed] = createSignal<Speed>(10);
  const [filter, setFilter] = createSignal<EventFilter>("all");
  const [goalEndAt, setGoalEndAt] = createSignal<number | undefined>(undefined);
  const [reducedMotion, setReducedMotion] = createSignal(false);

  createEffect(
    () => (typeof window !== "undefined" ? window : undefined),
    (win) => {
      if (!win?.matchMedia) return;
      const mq = win.matchMedia("(prefers-reduced-motion: reduce)");
      setReducedMotion(mq.matches);
      const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
  );

  // Reset playback position when switching matches.
  createEffect(
    () => `${props.league}:${props.id}`,
    () => {
      setPlaying(false);
      setCurrentTime(0);
      setGoalEndAt(undefined);
      setRawPages([]);
      setTotalPages(0);
    },
  );

  // Apply deep-link `?t=` or `?goal=` once plays arrive.
  let deepLinkApplied = false;
  createEffect(
    () => timeline().events.length,
    (count) => {
      if (deepLinkApplied || count === 0) return;
      const goalParam = firstParam(searchParams.goal);
      const timeParam = firstParam(searchParams.t);
      if (goalParam) {
        const match = timeline().events.find((e) => e.id === goalParam);
        if (match) {
          deepLinkApplied = true;
          playGoalEvent(match);
        }
      } else if (timeParam) {
        const secs = Number(timeParam);
        if (Number.isFinite(secs) && secs >= 0) {
          deepLinkApplied = true;
          setCurrentTime(Math.min(secs, timeline().duration));
        }
      }
    },
  );

  const currentIndex = createMemo(() => indexAtTime(timeline().times, currentTime()));
  const activeEvent = createMemo(() => {
    const idx = currentIndex();
    return idx >= 0 ? timeline().events[idx] : undefined;
  });

  // Ball interpolation progress [0, 1] along the current event's start → end.
  const ballProgress = createMemo(() => {
    if (reducedMotion()) return 1;
    const tl = timeline();
    const idx = currentIndex();
    if (idx < 0) return 1;
    const startT = tl.times[idx] ?? 0;
    const nextT = tl.times[idx + 1] ?? startT + 3;
    const span = Math.max(0.5, Math.min(3, nextT - startT || 1.5));
    return Math.min(1, Math.max(0, (currentTime() - startT) / span));
  });

  const nextKeyIndex = createMemo(() => {
    const evs = timeline().events;
    const idx = currentIndex();
    for (let i = Math.max(0, idx + 1); i < evs.length; i++) {
      if (evs[i]!.isKey) return i;
    }
    return -1;
  });

  // requestAnimationFrame playback loop
  createEffect(
    () => playing(),
    (isPlaying) => {
      if (!isPlaying) return;
      let raf = 0;
      let last = performance.now();
      let keyHold = 0;

      const tick = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        const tl = timeline();

        if (filter() === "key" && goalEndAt() === undefined) {
          keyHold += dt;
          const holdDuration = Math.max(0.5, 2.2 / Math.sqrt(speed()));
          if (keyHold >= holdDuration) {
            keyHold = 0;
            const nextIdx = nextKeyIndex();
            if (nextIdx >= 0) {
              setCurrentTime(tl.times[nextIdx] ?? tl.duration);
            } else {
              setPlaying(false);
              return;
            }
          }
        } else {
          const nextTime = currentTime() + dt * speed();
          const stopAt = goalEndAt();
          if (stopAt !== undefined && nextTime >= stopAt) {
            setCurrentTime(stopAt);
            setGoalEndAt(undefined);
            setPlaying(false);
            return;
          }
          if (nextTime >= tl.duration) {
            setCurrentTime(tl.duration);
            setPlaying(false);
            return;
          }
          setCurrentTime(nextTime);
        }

        raf = requestAnimationFrame(tick);
      };

      raf = requestAnimationFrame(tick);
      onCleanup(() => cancelAnimationFrame(raf));
    },
  );

  function handleTabChange(next: string | null) {
    if (next !== "replay" && next !== "lineups") return;
    setTab(next);
    setSearchParams({ tab: next === "replay" ? undefined : next }, { replace: true });
  }

  function jumpToIndex(index: number) {
    const tVal = timeline().times[index];
    if (tVal === undefined) return;
    setGoalEndAt(undefined);
    setCurrentTime(tVal);
  }

  function playGoalById(goalId: string, at?: { period: number; clock: number }) {
    const tl = timeline();
    if (tl.events.length === 0) return;
    const move = goalBuildup(tl.events, goalId, at);
    if (move.length === 0) return;
    const firstIdx = tl.events.findIndex((e) => e.id === move[0]!.id);
    const lastIdx = tl.events.findIndex((e) => e.id === move[move.length - 1]!.id);
    if (firstIdx < 0 || lastIdx < 0) return;

    if (tab() !== "replay") handleTabChange("replay");
    setFilter("all");
    if (speed() > 5) setSpeed(2);
    setCurrentTime(tl.times[firstIdx] ?? 0);
    setGoalEndAt(Math.min(tl.duration, (tl.times[lastIdx] ?? tl.duration) + 2));
    setPlaying(true);
  }

  function playGoalEvent(goal: MatchEvent) {
    playGoalById(goal.id, { period: goal.period, clock: goal.clock });
  }

  function playHeaderGoal(goal: KeyEvent) {
    playGoalById(goal.id, { period: goal.period, clock: goal.clock });
  }

  function togglePlay() {
    if (!playing() && currentTime() >= timeline().duration) {
      setCurrentTime(0);
    }
    setPlaying((p) => !p);
  }

  function restart() {
    setGoalEndAt(undefined);
    setCurrentTime(0);
    setPlaying(true);
  }

  function jumpNextKey() {
    const idx = nextKeyIndex();
    if (idx >= 0) jumpToIndex(idx);
  }

  const headerTitle = () =>
    `${summary.data.header.home.short} – ${summary.data.header.away.short} · ${t("app.name")}`;

  return (
    <>
      <Title>{headerTitle()}</Title>

      <MatchHeader
        league={props.league}
        summary={summary.data}
        live={live.state()}
        liveConnected={live.connected()}
        onPlayGoal={events().length > 0 ? playHeaderGoal : undefined}
      />

      <Tabs value={tab()} onValueChange={handleTabChange}>
        <TabsList aria-label={t("match.tabsLabel")}>
          <TabsTab value="replay">
            <IconBall class="size-4" />
            {t("match.replayTab")}
          </TabsTab>
          <TabsTab value="lineups">{t("match.lineupsTab")}</TabsTab>
        </TabsList>

        <TabsPanel value="replay">
          <Show
            when={!isPre()}
            fallback={
              <EmptyState
                title={t("match.notStartedTitle")}
                description={t("match.notStartedDescription")}
                icon={<IconBall class="size-6" />}
              />
            }
          >
            <Show
              when={!playsError()}
              fallback={
                <ErrorState
                  title={t("match.playsErrorTitle")}
                  description={t("match.playsErrorDescription")}
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setReloadToken((n) => n + 1)}
                    >
                      {t("common.retry")}
                    </Button>
                  }
                />
              }
            >
              <Show
                when={!playsLoading()}
                fallback={<ReplaySkeleton label={t("match.loadingPlays")} />}
              >
                <Show
                  when={events().length > 0}
                  fallback={
                    <EmptyState
                      title={t("match.noPlaysTitle")}
                      description={t("match.noPlaysDescription")}
                      icon={<IconBall class="size-6" />}
                    />
                  }
                >
                  <Show when={totalPages() > 1 && rawPages().length < totalPages()}>
                    <p role="status" class="mb-3 text-xs font-medium text-ink-muted">
                      {t("match.loadingMorePlays", {
                        loaded: rawPages().length,
                        total: totalPages(),
                      })}
                    </p>
                  </Show>

                  {/* Desktop: pitch + controls on left, kill feed on right. Mobile: pitch, feed, sticky controls. */}
                  <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_24rem]">
                    <div class="order-1 lg:col-start-1 lg:row-start-1">
                      <ReplayPitch
                        summary={summary.data}
                        event={activeEvent()}
                        progress={ballProgress()}
                        goalMoveActive={goalEndAt() !== undefined}
                      />
                    </div>

                    <div class="order-3 lg:col-start-1 lg:row-start-2">
                      <ReplayControls
                        timeline={timeline()}
                        currentTime={currentTime()}
                        playing={playing()}
                        speed={speed()}
                        filter={filter()}
                        hasNextKey={nextKeyIndex() >= 0}
                        onTogglePlay={togglePlay}
                        onRestart={restart}
                        onScrub={(next) => {
                          setGoalEndAt(undefined);
                          setCurrentTime(next);
                        }}
                        onNextKey={jumpNextKey}
                        onSpeedChange={setSpeed}
                        onFilterChange={setFilter}
                        onPlayGoal={playGoalEvent}
                      />
                    </div>

                    <div class="order-2 lg:col-start-2 lg:row-span-2 lg:row-start-1">
                      <EventFeed
                        summary={summary.data}
                        events={events()}
                        currentIndex={currentIndex()}
                        filter={filter()}
                        onSelect={jumpToIndex}
                        onPlayGoal={playGoalEvent}
                      />
                    </div>
                  </div>
                </Show>
              </Show>
            </Show>
          </Show>
        </TabsPanel>

        <TabsPanel value="lineups">
          <LineupsView summary={summary.data} />
        </TabsPanel>
      </Tabs>
    </>
  );
}

function MatchSkeleton() {
  const { t } = useI18n();
  return (
    <div role="status" class="flex flex-col gap-6">
      <span class="sr-only">{t("common.loading")}</span>
      <Skeleton class="h-36 rounded-card" />
      <Skeleton class="h-96 rounded-card" />
    </div>
  );
}

function ReplaySkeleton(props: { label: string }) {
  return (
    <div role="status" class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <span class="sr-only">{props.label}</span>
      <div class="flex flex-col gap-4">
        <Skeleton class="aspect-[105/68] rounded-card" />
        <Skeleton class="h-28 rounded-card" />
      </div>
      <Skeleton class="h-96 rounded-card" />
    </div>
  );
}
