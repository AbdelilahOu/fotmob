import type { MatchEvent, MatchSummary, Point } from "@fotmob/espn";
import { createMemo, Show } from "solid-js";

import { TeamLogo } from "~/components/team-logo";
import { useI18n } from "~/i18n";
import { matchPaints, type TeamPaint } from "~/lib/colors";

import { PitchPlayerMarker, PitchSvg } from "./pitch-svg";
import { isGoalCategory, isShotCategory } from "./timeline";

function lerpPoint(a: Point, b: Point, progress: number): Point {
  const t = Math.min(1, Math.max(0, progress));
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function shortLabel(name: string | undefined, fallback?: string): string {
  const raw = name || fallback || "";
  if (!raw) return "";
  const parts = raw.trim().split(/\s+/);
  return parts[parts.length - 1] ?? raw;
}

export function ReplayPitch(props: {
  summary: MatchSummary;
  event?: MatchEvent;
  /** 0..1 interpolation progress of the ball along start → end. */
  progress: number;
  goalMoveActive?: boolean;
}) {
  const { t } = useI18n();
  const paints = createMemo(() =>
    matchPaints(props.summary.header.home, props.summary.header.away),
  );

  const paintForSide = (side: "home" | "away" | undefined): TeamPaint =>
    side === "away" ? paints().away : paints().home;

  const actor = createMemo(() => {
    const ev = props.event;
    if (!ev?.start) return undefined;
    const player = ev.playerId ? props.summary.players[ev.playerId] : undefined;
    // Own goal: the player who put it in belongs to the opposite side of `ev.side`.
    const side =
      player?.side ?? (ev.ownGoal && ev.side ? (ev.side === "home" ? "away" : "home") : ev.side);
    const label = player?.lastName || shortLabel(ev.playerName);
    if (!player && !label) return undefined;
    return { point: ev.start, player, label, paint: paintForSide(side) };
  });

  const receiver = createMemo(() => {
    const ev = props.event;
    if (!ev?.end || (!ev.receiverId && !ev.receiverName)) return undefined;
    const player = ev.receiverId ? props.summary.players[ev.receiverId] : undefined;
    const label = player?.lastName || shortLabel(ev.receiverName);
    if (!player && !label) return undefined;
    return {
      point: ev.end,
      player,
      label,
      paint: paintForSide(player?.side ?? ev.side),
      inferred: ev.receiverInferred === true,
    };
  });

  const ballPoint = createMemo<Point | undefined>(() => {
    const ev = props.event;
    if (!ev?.start) return undefined;
    if (!ev.end) return ev.start;
    return lerpPoint(ev.start, ev.end, props.progress);
  });

  const isGoal = () => (props.event ? isGoalCategory(props.event.category) : false);
  const isShot = () => (props.event ? isShotCategory(props.event.category) : false);
  const isCard = () => props.event?.category === "yellow" || props.event?.category === "red";

  const shotTarget = createMemo<Point | undefined>(() => {
    const ev = props.event;
    if (!ev || !isShot()) return undefined;
    if (ev.end) return ev.end;
    if (!ev.start || !ev.side) return undefined;
    // Home attacks x=105, away attacks x=0.
    return { x: ev.side === "home" ? 105 : 0, y: 34 };
  });

  const categoryText = () => {
    const ev = props.event;
    if (!ev) return "";
    return t(`match.replay.categories.${ev.category === "other" ? "play" : ev.category}`);
  };

  const trajectory = createMemo(() => {
    const start = props.event?.start;
    const target = isShot() ? shotTarget() : props.event?.end;
    if (!start || !target) return undefined;
    const current = isShot() ? lerpPoint(start, target, props.progress) : (ballPoint() ?? target);
    return { start, target, current };
  });

  return (
    <div class="flex flex-col overflow-hidden rounded-card bg-stage text-white shadow-raised">
      {/* Direction strip: home attacks →, away attacks ← */}
      <div class="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2 text-xs">
        <div class="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            class="size-2.5 shrink-0 rounded-full ring-1 ring-white/50"
            style={{ background: paints().home.fill }}
          />
          <TeamLogo team={props.summary.header.home} class="size-5" />
          <span class="truncate font-semibold">{props.summary.header.home.short}</span>
          <span aria-hidden="true" class="text-white/50">
            →
          </span>
        </div>

        <Show when={props.goalMoveActive}>
          <span class="rounded-full bg-goal/20 px-2.5 py-0.5 text-[0.7rem] font-bold text-goal">
            {t("match.replay.goalMove")}
          </span>
        </Show>

        <div class="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" class="text-white/50">
            ←
          </span>
          <span class="truncate font-semibold">{props.summary.header.away.short}</span>
          <TeamLogo team={props.summary.header.away} class="size-5" />
          <span
            aria-hidden="true"
            class="size-2.5 shrink-0 rounded-full ring-1 ring-white/50"
            style={{ background: paints().away.fill }}
          />
        </div>
      </div>

      {/* 2D Pitch */}
      <div class="relative p-2 sm:p-3">
        <PitchSvg label={t("match.replay.pitchLabel")}>
          {/* Ball trajectory line */}
          <Show when={trajectory()}>
            {(tr) => (
              <g>
                {/* Full intended path (faint) */}
                <line
                  x1={tr().start.x}
                  y1={tr().start.y}
                  x2={tr().target.x}
                  y2={tr().target.y}
                  stroke={
                    isGoal() ? "var(--color-goal)" : isShot() ? "#ffffff" : "rgba(255,255,255,0.45)"
                  }
                  stroke-width={isShot() ? "0.65" : "0.45"}
                  stroke-dasharray={isShot() ? undefined : "1.4 1.1"}
                  opacity={isShot() ? 0.45 : 0.65}
                />
                {/* Active trail up to ball */}
                <line
                  x1={tr().start.x}
                  y1={tr().start.y}
                  x2={tr().current.x}
                  y2={tr().current.y}
                  stroke={isGoal() ? "var(--color-goal)" : "#ffffff"}
                  stroke-width={isShot() ? "0.85" : "0.55"}
                  stroke-linecap="round"
                />
              </g>
            )}
          </Show>

          {/* Goal flash rings */}
          <Show when={isGoal() && (shotTarget() ?? props.event?.start)}>
            {(pt) => (
              <g>
                <circle
                  cx={pt().x}
                  cy={pt().y}
                  r={4.2 + props.progress * 3.5}
                  fill="var(--color-goal)"
                  opacity={Math.max(0.15, 0.55 - props.progress * 0.35)}
                />
                <circle
                  cx={pt().x}
                  cy={pt().y}
                  r={2.8 + props.progress * 5}
                  fill="none"
                  stroke="var(--color-goal)"
                  stroke-width="0.7"
                  opacity={Math.max(0.2, 0.9 - props.progress * 0.6)}
                />
              </g>
            )}
          </Show>

          {/* Receiver at event end when known */}
          <Show when={receiver()}>
            {(rec) => (
              <PitchPlayerMarker
                point={rec().point}
                paint={rec().paint}
                label={rec().label}
                player={rec().player}
                subtle={rec().inferred}
              />
            )}
          </Show>

          {/* Acting player on the ball */}
          <Show when={actor()}>
            {(act) => (
              <g>
                <PitchPlayerMarker
                  point={act().point}
                  paint={act().paint}
                  label={act().label}
                  player={act().player}
                  highlight={
                    isGoal()
                      ? "var(--color-goal)"
                      : props.event?.category === "yellow"
                        ? "var(--color-card-yellow)"
                        : props.event?.category === "red"
                          ? "var(--color-card-red)"
                          : undefined
                  }
                />
                {/* Card badge next to player */}
                <Show when={isCard()}>
                  <rect
                    x={act().point.x + 2.4}
                    y={act().point.y - 3.0}
                    width="2.1"
                    height="3.0"
                    rx="0.35"
                    fill={
                      props.event?.category === "red"
                        ? "var(--color-card-red)"
                        : "var(--color-card-yellow)"
                    }
                    stroke="#0f172a"
                    stroke-width="0.25"
                  />
                </Show>
              </g>
            )}
          </Show>

          {/* Ball */}
          <Show when={ballPoint()}>
            {(pt) => (
              <g>
                <circle cx={pt().x} cy={pt().y + 0.3} r="1.35" fill="rgba(0,0,0,0.35)" />
                <circle
                  cx={pt().x}
                  cy={pt().y}
                  r="1.3"
                  fill={isGoal() ? "var(--color-goal)" : "#ffffff"}
                  stroke="#0f172a"
                  stroke-width="0.35"
                />
              </g>
            )}
          </Show>
        </PitchSvg>
      </div>

      {/* Current play HUD */}
      <div class="flex min-h-11 items-center justify-between gap-3 border-t border-white/10 bg-stage-raised/70 px-4 py-2 text-xs">
        <Show
          when={props.event}
          fallback={<span class="text-white/60">{t("match.replay.noLocation")}</span>}
        >
          {(ev) => (
            <>
              <div class="flex min-w-0 items-center gap-2.5">
                <span class="rounded bg-white/10 px-1.5 py-0.5 font-bold tabular-nums text-white">
                  {ev().minute}
                </span>
                <span
                  class={
                    isGoal() ? "truncate font-bold text-goal" : "truncate font-medium text-white"
                  }
                >
                  {ev().feed || ev().text}
                </span>
              </div>
              <span class="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[0.7rem] font-medium text-white/80 capitalize">
                {categoryText()}
              </span>
            </>
          )}
        </Show>
      </div>
    </div>
  );
}
