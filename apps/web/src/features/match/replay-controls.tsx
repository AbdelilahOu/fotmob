import type { MatchEvent } from "@fotmob/espn";
import { createMemo, For, Show } from "solid-js";

import { Button } from "~/components/ui/button";
import { cx, focusRing } from "~/components/ui/cx";
import { IconBall, IconPause, IconPlay, IconRestart, IconSkipNext } from "~/components/ui/icons";
import { Segmented } from "~/components/ui/segmented";
import { Slider } from "~/components/ui/slider";
import { useI18n } from "~/i18n";

import { formatReplayClock, isGoalCategory, type ReplayTimeline } from "./timeline";

export const SPEEDS = [1, 2, 5, 10, 30, 60] as const;
export type Speed = (typeof SPEEDS)[number];
export type EventFilter = "all" | "key";

export function ReplayControls(props: {
  timeline: ReplayTimeline;
  currentTime: number;
  playing: boolean;
  speed: Speed;
  filter: EventFilter;
  hasNextKey: boolean;
  onTogglePlay: () => void;
  onRestart: () => void;
  onScrub: (time: number) => void;
  onNextKey: () => void;
  onSpeedChange: (speed: Speed) => void;
  onFilterChange: (filter: EventFilter) => void;
  onPlayGoal: (goal: MatchEvent) => void;
}) {
  const { t } = useI18n();

  const markers = createMemo(() => {
    const dur = props.timeline.duration;
    const out: { id: string; pct: number; kind: "goal" | "yellow" | "red" | "sub" }[] = [];
    props.timeline.events.forEach((ev, i) => {
      if (!ev.isKey) return;
      const pct = Math.min(100, Math.max(0, ((props.timeline.times[i] ?? 0) / dur) * 100));
      const kind = isGoalCategory(ev.category)
        ? "goal"
        : ev.category === "red"
          ? "red"
          : ev.category === "yellow"
            ? "yellow"
            : "sub";
      out.push({ id: ev.id, pct, kind });
    });
    return out;
  });

  const goals = createMemo(() => props.timeline.events.filter((ev) => isGoalCategory(ev.category)));

  const halfTimePct = createMemo(() => {
    const ht = props.timeline.halfTimeAt;
    if (!ht) return undefined;
    return Math.min(100, Math.max(0, (ht / props.timeline.duration) * 100));
  });

  const speedItems = createMemo(() =>
    SPEEDS.map((s) => ({
      value: String(s),
      label: `${s}×`,
      ariaLabel: t("match.replay.speedOption", { speed: s }),
    })),
  );

  const filterItems = createMemo(() => [
    { value: "all", label: t("match.replay.filterAll") },
    { value: "key", label: t("match.replay.filterKey") },
  ]);

  return (
    <div class="sticky bottom-2 z-20 flex flex-col gap-3 rounded-card border border-stage-line bg-stage/95 p-3.5 text-white shadow-overlay backdrop-blur sm:p-4 lg:static lg:shadow-raised">
      {/* Timeline scrubber with key-event markers */}
      <div class="flex flex-col gap-1">
        <Slider
          tone="dark"
          label={t("match.replay.timelineLabel")}
          min={0}
          max={props.timeline.duration}
          step={1}
          value={Math.min(props.currentTime, props.timeline.duration)}
          onValueChange={(val) => {
            if (typeof val === "number") props.onScrub(val);
          }}
          track={
            <div class="pointer-events-none absolute inset-0" aria-hidden="true">
              <Show when={halfTimePct()}>
                {(pct) => (
                  <span
                    class="absolute -top-1 bottom-0 h-3.5 w-0.5 -translate-x-1/2 bg-white/40"
                    style={{ left: `${pct()}%` }}
                  />
                )}
              </Show>
              <For each={markers()}>
                {(m) => (
                  <span
                    class={cx(
                      "absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full",
                      m.kind === "goal" && "z-10 size-2.5 bg-goal ring-2 ring-stage",
                      m.kind === "red" && "h-3 w-1 bg-card-red",
                      m.kind === "yellow" && "h-2.5 w-1 bg-card-yellow",
                      m.kind === "sub" && "h-2 w-0.5 bg-white/55",
                    )}
                    style={{ left: `${m.pct}%` }}
                  />
                )}
              </For>
            </div>
          }
        />

        <div class="flex items-center justify-between text-[0.7rem] font-medium tabular-nums text-white/70">
          <span>{formatReplayClock(props.currentTime, props.timeline)}</span>
          <Show when={halfTimePct() !== undefined}>
            <span class="text-white/45">{t("match.replay.halfTimeMarker")}</span>
          </Show>
          <span>{formatReplayClock(props.timeline.duration, props.timeline)}</span>
        </div>
      </div>

      {/* Transport + speed + filter */}
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <div class="flex items-center gap-1.5">
          <Button
            variant="primary"
            size="icon"
            aria-label={props.playing ? t("match.replay.pause") : t("match.replay.play")}
            onClick={props.onTogglePlay}
            class="bg-white text-stage hover:bg-white/90"
          >
            <Show when={props.playing} fallback={<IconPlay class="size-4" />}>
              <IconPause class="size-4" />
            </Show>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("match.replay.restart")}
            onClick={props.onRestart}
            class="text-white/80 hover:bg-white/10 hover:text-white"
          >
            <IconRestart class="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={!props.hasNextKey}
            onClick={props.onNextKey}
            class="text-white/85 hover:bg-white/10 hover:text-white"
          >
            <IconSkipNext class="size-4 rtl:-scale-x-100" />
            <span class="hidden sm:inline">{t("match.replay.nextKey")}</span>
          </Button>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <Segmented
            tone="dark"
            aria-label={t("match.replay.speedLabel")}
            items={speedItems()}
            value={String(props.speed)}
            onValueChange={(val) => {
              const num = Number(val) as Speed;
              if (SPEEDS.includes(num)) props.onSpeedChange(num);
            }}
          />
          <Segmented
            tone="dark"
            aria-label={t("match.replay.filterLabel")}
            items={filterItems()}
            value={props.filter}
            onValueChange={(val) => {
              if (val === "all" || val === "key") props.onFilterChange(val);
            }}
          />
        </div>
      </div>

      {/* Quick goal buildup chips */}
      <Show when={goals().length > 0}>
        <div class="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2.5">
          <span class="me-1 text-[0.7rem] font-semibold tracking-wide text-white/60 uppercase">
            {t("match.replay.goalsHeading")}
          </span>
          <For each={goals()}>
            {(goal) => (
              <button
                type="button"
                onClick={() => props.onPlayGoal(goal)}
                class={cx(
                  "inline-flex items-center gap-1.5 rounded-full bg-goal/15 px-2.5 py-1 text-xs font-semibold text-goal transition-colors hover:bg-goal/25",
                  focusRing,
                )}
              >
                <IconBall class="size-3.5" />
                <span class="tabular-nums">{goal.minute}</span>
                <span class="max-w-28 truncate">{goal.playerName ?? goal.feed}</span>
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
