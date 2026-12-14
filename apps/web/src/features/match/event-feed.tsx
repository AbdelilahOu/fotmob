import type { EventCategory, MatchEvent, MatchSummary } from "@fotmob/espn";
import { createMemo, For, Show } from "solid-js";

import { cx, focusRing } from "~/components/ui/cx";
import { IconBall, IconPlay } from "~/components/ui/icons";
import { useI18n } from "~/i18n";
import { matchPaints } from "~/lib/colors";

import type { EventFilter } from "./replay-controls";
import { isGoalCategory } from "./timeline";

export function EventFeed(props: {
  summary: MatchSummary;
  events: MatchEvent[];
  currentIndex: number;
  filter: EventFilter;
  onSelect: (index: number) => void;
  onPlayGoal: (goal: MatchEvent) => void;
}) {
  const { t } = useI18n();
  const paints = createMemo(() =>
    matchPaints(props.summary.header.home, props.summary.header.away),
  );

  // Newest on top, retaining the original index into `props.events` for instant jump.
  const rows = createMemo(() => {
    const items: { event: MatchEvent; index: number }[] = [];
    for (let i = props.events.length - 1; i >= 0; i--) {
      const event = props.events[i]!;
      if (props.filter === "key" && !event.isKey) continue;
      items.push({ event, index: i });
    }
    return items;
  });

  const barColor = (event: MatchEvent) => {
    if (event.side === "home") return paints().home.fill;
    if (event.side === "away") return paints().away.fill;
    return "var(--color-line-strong)";
  };

  return (
    <section
      aria-labelledby="match-feed-heading"
      class="flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card lg:max-h-[38rem]"
    >
      <div class="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 id="match-feed-heading" class="text-sm font-semibold text-ink">
          {t("match.replay.feedHeading")}
        </h2>
        <span class="text-xs font-medium tabular-nums text-ink-subtle">{rows().length}</span>
      </div>

      <Show
        when={rows().length > 0}
        fallback={
          <p class="px-4 py-8 text-center text-sm text-ink-muted">{t("match.replay.feedEmpty")}</p>
        }
      >
        <ul class="flex flex-1 flex-col divide-y divide-line/60 overflow-y-auto">
          <For each={rows()}>
            {({ event, index }) => {
              const active = () => index === props.currentIndex;
              const future = () => props.currentIndex >= 0 && index > props.currentIndex;
              const goal = () => isGoalCategory(event.category);
              const categoryLabel = () =>
                t(
                  `match.replay.categories.${event.category === "other" ? "play" : event.category}`,
                );

              return (
                <li
                  class={cx(
                    "flex items-center gap-2 border-s-4 pe-2 transition-colors",
                    active() && "bg-primary-soft/80",
                    !active() && "hover:bg-surface-hover",
                    future() && "opacity-55",
                  )}
                  style={{ "border-inline-start-color": barColor(event) }}
                >
                  <button
                    type="button"
                    onClick={() => props.onSelect(index)}
                    aria-current={active() ? "true" : undefined}
                    aria-label={t("match.replay.eventJump", {
                      minute: event.minute,
                      text: event.feed || event.text,
                    })}
                    class={cx(
                      "flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2 text-start text-xs",
                      focusRing,
                    )}
                  >
                    <span class="w-9 shrink-0 font-semibold tabular-nums text-ink-subtle">
                      {event.minute}
                    </span>
                    <CategoryBadge category={event.category} />
                    <span class="min-w-0 flex-1 truncate">
                      <span class={cx(goal() ? "font-bold text-ink" : "font-medium text-ink")}>
                        {event.feed || event.text}
                      </span>
                      <span class="text-ink-subtle"> · {categoryLabel()}</span>
                    </span>
                  </button>

                  <Show when={goal()}>
                    <button
                      type="button"
                      onClick={() => props.onPlayGoal(event)}
                      aria-label={t("match.playGoalLabel", {
                        scorer: event.playerName ?? event.feed,
                        minute: event.minute,
                      })}
                      class={cx(
                        "inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-soft px-2 py-1 text-[0.7rem] font-semibold text-primary transition-colors hover:bg-primary hover:text-ink-inverse",
                        focusRing,
                      )}
                    >
                      <IconPlay class="size-3" />
                      <span>{t("match.playGoal")}</span>
                    </button>
                  </Show>
                </li>
              );
            }}
          </For>
        </ul>
      </Show>
    </section>
  );
}

function CategoryBadge(props: { category: EventCategory }) {
  const c = () => props.category;
  return (
    <span aria-hidden="true" class="flex size-5 shrink-0 items-center justify-center">
      {c() === "goal" || c() === "own-goal" || c() === "penalty" ? (
        <IconBall class="size-4 text-primary" />
      ) : c() === "yellow" ? (
        <span class="h-3.5 w-2.5 rounded-[2px] bg-card-yellow ring-1 ring-black/15" />
      ) : c() === "red" ? (
        <span class="h-3.5 w-2.5 rounded-[2px] bg-card-red ring-1 ring-black/15" />
      ) : c() === "sub" ? (
        <svg
          viewBox="0 0 16 16"
          class="size-4 text-success"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
        >
          <path
            d="M4 11V4m0 0L2 6m2-2 2 2M12 5v7m0 0-2-2m2 2 2-2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      ) : c() === "shot" || c() === "shot-on-target" ? (
        <svg
          viewBox="0 0 16 16"
          class="size-4 text-info"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
        >
          <circle cx="8" cy="8" r="5" />
          <circle cx="8" cy="8" r="1.5" fill="currentColor" />
        </svg>
      ) : c() === "save" ? (
        <svg
          viewBox="0 0 16 16"
          class="size-4 text-info"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
        >
          <path
            d="M8 2.5 13 4.5v3.5c0 3-2 4.8-5 5.5-3-.7-5-2.5-5-5.5V4.5z"
            stroke-linejoin="round"
          />
        </svg>
      ) : c() === "foul" || c() === "offside" ? (
        <svg
          viewBox="0 0 16 16"
          class="size-4 text-pending"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
        >
          <path d="M8 3.5v5.5M8 12h.01" stroke-linecap="round" />
          <circle cx="8" cy="8" r="6" />
        </svg>
      ) : c() === "corner" || c() === "free-kick" || c() === "throw-in" || c() === "goal-kick" ? (
        <svg
          viewBox="0 0 16 16"
          class="size-4 text-ink-muted"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
        >
          <path d="M4 13V3l7 2.5L4 8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      ) : c() === "pass" || c() === "cross" ? (
        <svg
          viewBox="0 0 16 16"
          class="size-3.5 text-ink-subtle"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
        >
          <path d="M3 8h9m0 0-3-3m3 3-3 3" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      ) : (
        <span class="size-1.5 rounded-full bg-ink-subtle/60" />
      )}
    </span>
  );
}
