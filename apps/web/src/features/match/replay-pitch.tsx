import type { MatchEvent, MatchSummary, Point } from "@fotmob/espn";
import { createMemo, Show } from "solid-js";

import { TeamLogo } from "~/components/team-logo";
import { useI18n } from "~/i18n";
import { matchPaints, type TeamPaint } from "~/lib/colors";

import { GoalNetOverlay } from "./goal-net-overlay";
import { PitchBall, PitchPlayerMarker, PitchSvg } from "./pitch-svg";
import { isGoalCategory, isShotCategory } from "./timeline";

const PITCH_LENGTH = 105;
const GOAL_MIN_Y = 30.34;
const GOAL_MAX_Y = 37.66;
const GOAL_CENTER_Y = 34;
const GOAL_DEPTH = 2.4;
const GOAL_NET_DEPTH = 1.2;
const GOAL_BALL_PAD_Y = 1.1;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lerpPoint(a: Point, b: Point, progress: number): Point {
  const t = clamp(progress, 0, 1);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function attackingSide(ev: MatchEvent): "home" | "away" | undefined {
  if (ev.side) return ev.side;
  if (ev.start) return ev.start.x >= PITCH_LENGTH / 2 ? "home" : "away";
  return undefined;
}

/**
 * Target point inside the attacked goal square for any goal event (open play, header,
 * free kick, own goal, penalty). Preserves `ev.end.y` inside the goal mouth when `ev.end`
 * is at or inside the goal line and distinct from `ev.start`; otherwise aims for center net.
 */
export function resolveGoalTarget(ev: MatchEvent): Point | undefined {
  const side = attackingSide(ev);
  if (!side) return ev.end;

  const isHome = side === "home";
  const defaultNetX = isHome ? PITCH_LENGTH + GOAL_NET_DEPTH : -GOAL_NET_DEPTH;
  const end = ev.end;
  const endDistinctFromStart =
    end !== undefined && (!ev.start || end.x !== ev.start.x || end.y !== ev.start.y);

  const alreadyInGoal =
    endDistinctFromStart &&
    (isHome
      ? end.x > PITCH_LENGTH && end.x <= PITCH_LENGTH + GOAL_DEPTH
      : end.x < 0 && end.x >= -GOAL_DEPTH);

  const atGoalLine = endDistinctFromStart && (isHome ? end.x >= PITCH_LENGTH - 1 : end.x <= 1);

  const x = alreadyInGoal ? end.x : defaultNetX;
  const y =
    alreadyInGoal || atGoalLine
      ? clamp(end.y, GOAL_MIN_Y + GOAL_BALL_PAD_Y, GOAL_MAX_Y - GOAL_BALL_PAD_Y)
      : GOAL_CENTER_Y;

  return { x, y };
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
  playing?: boolean;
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

  const isGoal = () => (props.event ? isGoalCategory(props.event.category) : false);
  const isShot = () => (props.event ? isShotCategory(props.event.category) : false);
  const isCard = () => props.event?.category === "yellow" || props.event?.category === "red";
  const showGoalOverlay = () => isGoal() && (!props.playing || props.progress >= 0.55);
  const goalScorerLabel = () => {
    const ev = props.event;
    if (!ev) return undefined;
    const player = ev.playerId ? props.summary.players[ev.playerId] : undefined;
    return player?.lastName || shortLabel(ev.playerName) || undefined;
  };

  const targetPoint = createMemo<Point | undefined>(() => {
    const ev = props.event;
    if (!ev) return undefined;
    if (isGoal()) return resolveGoalTarget(ev);
    if (isShot()) {
      if (ev.end) return ev.end;
      const side = attackingSide(ev);
      if (!ev.start || !side) return undefined;
      return { x: side === "home" ? PITCH_LENGTH : 0, y: GOAL_CENTER_Y };
    }
    return ev.end;
  });

  const ballPoint = createMemo<Point | undefined>(() => {
    const ev = props.event;
    const target = targetPoint();
    if (!ev?.start) return isGoal() ? target : undefined;
    if (!target) return ev.start;
    return lerpPoint(ev.start, target, props.progress);
  });

  const categoryText = () => {
    const ev = props.event;
    if (!ev) return "";
    return t(`match.replay.categories.${ev.category === "other" ? "play" : ev.category}`);
  };

  const trajectory = createMemo(() => {
    const start = props.event?.start;
    const target = targetPoint();
    if (!start || !target) return undefined;
    const current = lerpPoint(start, target, props.progress);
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
          <Show when={isGoal() && (targetPoint() ?? props.event?.start)}>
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
          <Show when={ballPoint()}>{(pt) => <PitchBall point={pt()} goal={isGoal()} />}</Show>
        </PitchSvg>

        {/* Front-view goal net overlay showing shot placement */}
        <Show when={showGoalOverlay() && props.event}>
          {(ev) => (
            <GoalNetOverlay
              event={ev()}
              scorerLabel={goalScorerLabel()}
              teamPaint={paintForSide(ev().side)}
            />
          )}
        </Show>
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
