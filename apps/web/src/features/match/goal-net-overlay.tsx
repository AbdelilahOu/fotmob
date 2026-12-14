import type { MatchEvent, Point } from "@fotmob/espn";
import { createMemo, createUniqueId, For, Show } from "solid-js";

import { useI18n } from "~/i18n";
import type { TeamPaint } from "~/lib/colors";

const PITCH_LENGTH = 105;
const GOAL_MIN_Y = 30.34;
const GOAL_WIDTH_Y = 7.32;

const NET_LEFT = 22;
const NET_RIGHT = 218;
const NET_TOP = 14;
const NET_BOTTOM = 94;
const NET_WIDTH = NET_RIGHT - NET_LEFT;
const NET_HEIGHT = NET_BOTTOM - NET_TOP;

const BACK_LEFT = 36;
const BACK_RIGHT = 204;
const BACK_TOP = 24;
const BACK_BOTTOM = 88;

const BACK_COLS = Array.from({ length: 15 }, (_, i) => i);
const BACK_ROWS = Array.from({ length: 7 }, (_, i) => i);

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Resolves where the ball entered the goal mouth from the shooter's view:
 * `x`: 0 (left post) → 1 (right post), `y`: 0 (crossbar) → 1 (ground).
 * Prefers ESPN's `goalMouth` (`goalPositionY` / `goalPositionZ`), falling back
 * to `end.y` across the goal mouth and commentary text cues.
 */
export function resolveGoalMouthPosition(event: MatchEvent): Point {
  if (event.goalMouth) {
    return {
      x: clamp(event.goalMouth.x, 0.06, 0.94),
      y: clamp(event.goalMouth.y, 0.08, 0.92),
    };
  }

  const text = (event.text || "").toLowerCase();
  let x: number | undefined;

  if (event.end && event.side) {
    const atGoalLine = event.side === "home" ? event.end.x >= PITCH_LENGTH - 1 : event.end.x <= 1;
    if (atGoalLine) {
      const fromTop = (event.end.y - GOAL_MIN_Y) / GOAL_WIDTH_Y;
      // Home attacks → (shooter's left = top y=30.34); away attacks ← (shooter's left = bottom y=37.66).
      x = event.side === "home" ? fromTop : 1 - fromTop;
    }
  }

  if (x === undefined) {
    if (/\bleft\b/.test(text)) x = 0.18;
    else if (/\bright\b/.test(text)) x = 0.82;
    else x = 0.5;
  }

  let y = 0.52;
  if (/\b(top|high|upper)\b/.test(text)) y = 0.22;
  else if (/\b(bottom|low)\b/.test(text)) y = 0.82;

  return {
    x: clamp(x, 0.06, 0.94),
    y: clamp(y, 0.08, 0.92),
  };
}

export function GoalNetOverlay(props: {
  event: MatchEvent;
  scorerLabel?: string;
  teamPaint: TeamPaint;
}) {
  const { t } = useI18n();
  const uid = createUniqueId();
  const ballClipId = `net-ball-clip-${uid}`;
  const ballGradId = `net-ball-grad-${uid}`;
  const glowGradId = `net-glow-${uid}`;

  const position = createMemo(() => resolveGoalMouthPosition(props.event));
  const impactX = () => NET_LEFT + position().x * NET_WIDTH;
  const impactY = () => NET_TOP + position().y * NET_HEIGHT;

  const title = () => {
    if (props.event.category === "own-goal") return t("match.replay.ownGoalOverlayTitle");
    if (props.event.category === "penalty") return t("match.replay.penaltyOverlayTitle");
    return t("match.replay.goalOverlayTitle");
  };

  return (
    <div
      data-testid="goal-net-overlay"
      data-goal-x={position().x.toFixed(2)}
      data-goal-y={position().y.toFixed(2)}
      class="pointer-events-none absolute inset-0 flex items-center justify-center p-3 sm:p-5"
    >
      <div class="goal-overlay-enter w-full max-w-[19rem] overflow-hidden rounded-2xl border border-white/15 bg-slate-950/85 shadow-overlay backdrop-blur-md sm:max-w-[23rem]">
        {/* Team color accent bar */}
        <div class="h-1 w-full" style={{ background: props.teamPaint.fill }} />

        {/* Broadcast header */}
        <div class="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2 text-xs">
          <div class="flex items-center gap-2">
            <span class="rounded-full bg-goal px-2 py-0.5 text-[0.68rem] font-extrabold tracking-wide text-slate-950">
              {title()}
            </span>
            <span class="font-bold tabular-nums text-white/85">{props.event.minute}</span>
          </div>

          <Show when={props.scorerLabel}>
            {(name) => (
              <div class="flex min-w-0 items-center gap-1.5">
                <span
                  aria-hidden="true"
                  class="size-2 shrink-0 rounded-full ring-1 ring-white/50"
                  style={{ background: props.teamPaint.fill }}
                />
                <span class="truncate font-semibold text-white">{name()}</span>
              </div>
            )}
          </Show>
        </div>

        {/* Front-view goal net SVG (fixed LTR spatial drawing) */}
        <div dir="ltr" class="px-2.5 pt-2 pb-2.5">
          <svg
            role="img"
            aria-label={t("match.replay.goalNetLabel")}
            viewBox="0 0 240 112"
            class="block h-auto w-full select-none"
          >
            <defs>
              <radialGradient id={glowGradId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="var(--color-goal)" stop-opacity="0.45" />
                <stop offset="60%" stop-color="var(--color-goal)" stop-opacity="0.12" />
                <stop offset="100%" stop-color="var(--color-goal)" stop-opacity="0" />
              </radialGradient>
              <clipPath id={ballClipId}>
                <circle cx="0" cy="0" r="9.2" />
              </clipPath>
              <radialGradient id={ballGradId} cx="35%" cy="30%" r="70%">
                <stop offset="0%" stop-color="#ffffff" />
                <stop offset="65%" stop-color="#f1f5f9" />
                <stop offset="100%" stop-color="#cbd5e1" />
              </radialGradient>
            </defs>

            {/* Turf strip + white goal line */}
            <rect x="6" y="88" width="228" height="20" rx="4" fill="var(--color-pitch-deep)" />
            <rect x="6" y="88" width="228" height="9" fill="var(--color-pitch)" opacity="0.55" />
            <line
              x1="10"
              y1="94"
              x2="230"
              y2="94"
              stroke="rgba(255,255,255,0.75)"
              stroke-width="1.6"
              stroke-linecap="round"
            />

            {/* Back net interior shade */}
            <polygon
              points={`${NET_LEFT},${NET_TOP} ${NET_RIGHT},${NET_TOP} ${NET_RIGHT},${NET_BOTTOM} ${NET_LEFT},${NET_BOTTOM}`}
              fill="rgba(15, 23, 42, 0.45)"
            />

            {/* Perspective side & top net panels */}
            <g stroke="rgba(255,255,255,0.18)" stroke-width="0.7" fill="none">
              {/* Roof diagonals */}
              <line x1={NET_LEFT} y1={NET_TOP} x2={BACK_LEFT} y2={BACK_TOP} />
              <line x1={NET_RIGHT} y1={NET_TOP} x2={BACK_RIGHT} y2={BACK_TOP} />
              {/* Floor diagonals */}
              <line x1={NET_LEFT} y1={NET_BOTTOM} x2={BACK_LEFT} y2={BACK_BOTTOM} />
              <line x1={NET_RIGHT} y1={NET_BOTTOM} x2={BACK_RIGHT} y2={BACK_BOTTOM} />
              {/* Back frame */}
              <rect
                x={BACK_LEFT}
                y={BACK_TOP}
                width={BACK_RIGHT - BACK_LEFT}
                height={BACK_BOTTOM - BACK_TOP}
                stroke="rgba(255,255,255,0.24)"
              />
            </g>

            {/* Back net mesh */}
            <g stroke="rgba(255,255,255,0.16)" stroke-width="0.6">
              <For each={BACK_COLS}>
                {(i) => {
                  const tCol = (i + 1) / (BACK_COLS.length + 1);
                  const bx = BACK_LEFT + tCol * (BACK_RIGHT - BACK_LEFT);
                  const fx = NET_LEFT + tCol * NET_WIDTH;
                  return (
                    <>
                      <line x1={bx} y1={BACK_TOP} x2={bx} y2={BACK_BOTTOM} />
                      <line x1={fx} y1={NET_TOP} x2={bx} y2={BACK_TOP} opacity="0.75" />
                    </>
                  );
                }}
              </For>
              <For each={BACK_ROWS}>
                {(i) => {
                  const tRow = (i + 1) / (BACK_ROWS.length + 1);
                  const by = BACK_TOP + tRow * (BACK_BOTTOM - BACK_TOP);
                  const fy = NET_TOP + tRow * NET_HEIGHT;
                  return (
                    <>
                      <line x1={BACK_LEFT} y1={by} x2={BACK_RIGHT} y2={by} />
                      <line x1={NET_LEFT} y1={fy} x2={BACK_LEFT} y2={by} opacity="0.75" />
                      <line x1={NET_RIGHT} y1={fy} x2={BACK_RIGHT} y2={by} opacity="0.75" />
                    </>
                  );
                }}
              </For>
            </g>

            {/* Goal posts & crossbar */}
            <g fill="none" stroke-linecap="round" stroke-linejoin="round">
              {/* Outer shadow */}
              <path
                d={`M ${NET_LEFT} ${NET_BOTTOM} L ${NET_LEFT} ${NET_TOP} L ${NET_RIGHT} ${NET_TOP} L ${NET_RIGHT} ${NET_BOTTOM}`}
                stroke="rgba(15, 23, 42, 0.65)"
                stroke-width="7.5"
              />
              {/* Crisp white woodwork */}
              <path
                d={`M ${NET_LEFT} ${NET_BOTTOM} L ${NET_LEFT} ${NET_TOP} L ${NET_RIGHT} ${NET_TOP} L ${NET_RIGHT} ${NET_BOTTOM}`}
                stroke="#f8fafc"
                stroke-width="5"
              />
              {/* Top specular highlight */}
              <path
                d={`M ${NET_LEFT} ${NET_BOTTOM} L ${NET_LEFT} ${NET_TOP} L ${NET_RIGHT} ${NET_TOP} L ${NET_RIGHT} ${NET_BOTTOM}`}
                stroke="#ffffff"
                stroke-width="1.6"
                opacity="0.9"
              />
            </g>

            {/* Impact glow + animated expanding rings + football */}
            <g transform={`translate(${impactX()} ${impactY()})`}>
              {/* Soft spotlight glow */}
              <circle cx="0" cy="0" r="28" fill={`url(#${glowGradId})`} />

              {/* Animated expanding impact rings */}
              <circle
                cx="0"
                cy="0"
                r="13"
                fill="none"
                stroke="var(--color-goal)"
                stroke-width="2"
                class="goal-impact-ring"
              />
              <circle
                cx="0"
                cy="0"
                r="13"
                fill="none"
                stroke="var(--color-goal)"
                stroke-width="1.6"
                class="goal-impact-ring goal-impact-ring-delay-1"
              />
              <circle
                cx="0"
                cy="0"
                r="13"
                fill="none"
                stroke="#ffffff"
                stroke-width="1.2"
                class="goal-impact-ring goal-impact-ring-delay-2"
              />

              {/* Grounded ball shadow */}
              <ellipse cx="0.8" cy="2.6" rx="9.2" ry="7.8" fill="rgba(0,0,0,0.42)" />

              {/* Crisp white-and-black Telstar football */}
              <g clip-path={`url(#${ballClipId})`}>
                <circle cx="0" cy="0" r="9.4" fill={`url(#${ballGradId})`} />
                <g stroke="#334155" stroke-width="0.85" stroke-linecap="round">
                  <line x1="0" y1="-3.5" x2="0" y2="-6.8" />
                  <line x1="3.3" y1="-1.1" x2="6.5" y2="-2.1" />
                  <line x1="2.1" y1="2.8" x2="4.0" y2="5.5" />
                  <line x1="-2.1" y1="2.8" x2="-4.0" y2="5.5" />
                  <line x1="-3.3" y1="-1.1" x2="-6.5" y2="-2.1" />
                </g>
                <polygon points="0,-3.5 3.3,-1.1 2.1,2.8 -2.1,2.8 -3.3,-1.1" fill="#111827" />
                <polygon points="0,-6.8 2.6,-8.6 2.1,-10.6 -2.1,-10.6 -2.6,-8.6" fill="#111827" />
                <polygon points="6.5,-2.1 9.0,-0.2 10.7,-1.3 9.4,-5.3 7.4,-5.1" fill="#111827" />
                <polygon points="4.0,5.5 3.0,8.5 4.5,9.9 7.9,7.3 7.1,5.5" fill="#111827" />
                <polygon points="-4.0,5.5 -3.0,8.5 -4.5,9.9 -7.9,7.3 -7.1,5.5" fill="#111827" />
                <polygon
                  points="-6.5,-2.1 -9.0,-0.2 -10.7,-1.3 -9.4,-5.3 -7.4,-5.1"
                  fill="#111827"
                />
              </g>
              <circle cx="0" cy="0" r="9.2" fill="none" stroke="#0f172a" stroke-width="1.4" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
