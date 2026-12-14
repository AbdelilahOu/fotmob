import type { Player, Point } from "@fotmob/espn";
import type { JSX } from "@solidjs/web";
import { createUniqueId, For, Show } from "solid-js";

import type { TeamPaint } from "~/lib/colors";

const STRIPES = Array.from({ length: 10 }, (_, i) => i);

/**
 * Shared 2D SVG pitch in fixed absolute coordinates (105 × 68 m, home attacks left → right).
 * Always `dir="ltr"` because the pitch is a spatial drawing, never mirrored for RTL.
 */
export function PitchSvg(props: { label: string; children?: JSX.Element; class?: string }) {
  return (
    <div dir="ltr">
      <svg
        role="img"
        aria-label={props.label}
        viewBox="-4 -4 113 76"
        class={props.class ?? "block h-auto w-full select-none"}
      >
        {/* Surrounding turf margin */}
        <rect x="-4" y="-4" width="113" height="76" rx="2.5" fill="var(--color-pitch-deep)" />

        {/* Mowing stripes */}
        <g>
          <For each={STRIPES}>
            {(i) => (
              <rect
                x={i * 10.5}
                y={0}
                width={10.5}
                height={68}
                fill={i % 2 === 0 ? "var(--color-pitch)" : "var(--color-pitch-stripe)"}
              />
            )}
          </For>
        </g>

        {/* White pitch markings */}
        <g
          fill="none"
          stroke="var(--color-pitch-line)"
          stroke-width="0.35"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          {/* Outer boundary */}
          <rect x="0" y="0" width="105" height="68" />
          {/* Halfway line & centre circle */}
          <line x1="52.5" y1="0" x2="52.5" y2="68" />
          <circle cx="52.5" cy="34" r="9.15" />
          <circle cx="52.5" cy="34" r="0.4" fill="var(--color-pitch-line)" />

          {/* Left penalty & 6-yard boxes */}
          <rect x="0" y="13.84" width="16.5" height="40.32" />
          <rect x="0" y="24.84" width="5.5" height="18.32" />
          <circle cx="11" cy="34" r="0.38" fill="var(--color-pitch-line)" />
          <path d="M 16.5 26.69 A 9.15 9.15 0 0 1 16.5 41.31" />

          {/* Right penalty & 6-yard boxes */}
          <rect x="88.5" y="13.84" width="16.5" height="40.32" />
          <rect x="99.5" y="24.84" width="5.5" height="18.32" />
          <circle cx="94" cy="34" r="0.38" fill="var(--color-pitch-line)" />
          <path d="M 88.5 26.69 A 9.15 9.15 0 0 0 88.5 41.31" />

          {/* Corner arcs */}
          <path d="M 0 1 A 1 1 0 0 0 1 0" />
          <path d="M 1 68 A 1 1 0 0 0 0 67" />
          <path d="M 104 0 A 1 1 0 0 0 105 1" />
          <path d="M 105 67 A 1 1 0 0 0 104 68" />

          {/* Goals */}
          <rect x="-2.4" y="30.34" width="2.4" height="7.32" fill="rgba(255,255,255,0.12)" />
          <rect x="105" y="30.34" width="2.4" height="7.32" fill="rgba(255,255,255,0.12)" />
        </g>

        {props.children}
      </svg>
    </div>
  );
}

/** Player circle with team colour, shirt number (or headshot), and name pill above. */
export function PitchPlayerMarker(props: {
  point: Point;
  paint: TeamPaint;
  label: string;
  player?: Player;
  radius?: number;
  subtle?: boolean;
  highlight?: string;
}) {
  const clipId = createUniqueId();
  const r = () => props.radius ?? 2.7;
  const jersey = () => props.player?.jersey || "";
  const headshot = () => props.player?.headshot;
  const labelY = () => (props.point.y < 8 ? props.point.y + r() + 2.8 : props.point.y - r() - 1.5);
  const labelWidth = () => Math.max(8, Math.min(22, props.label.length * 1.45 + 2.4));

  return (
    <g opacity={props.subtle ? 0.78 : 1}>
      <Show when={props.highlight}>
        {(color) => (
          <circle
            cx={props.point.x}
            cy={props.point.y}
            r={r() + 1.5}
            fill="none"
            stroke={color()}
            stroke-width="0.65"
            opacity="0.9"
          />
        )}
      </Show>

      {/* Drop shadow */}
      <circle cx={props.point.x} cy={props.point.y + 0.35} r={r()} fill="rgba(0,0,0,0.3)" />

      {/* Main circle */}
      <circle
        cx={props.point.x}
        cy={props.point.y}
        r={r()}
        fill={props.paint.fill}
        stroke={props.subtle ? "rgba(255,255,255,0.65)" : "#ffffff"}
        stroke-width={props.subtle ? "0.35" : "0.45"}
        stroke-dasharray={props.subtle ? "0.9 0.6" : undefined}
      />

      <Show
        when={headshot()}
        fallback={
          <text
            x={props.point.x}
            y={props.point.y + 0.85}
            text-anchor="middle"
            font-size="2.35"
            font-weight="700"
            fill={props.paint.ink}
          >
            {jersey()}
          </text>
        }
      >
        {(src) => (
          <>
            <defs>
              <clipPath id={clipId}>
                <circle cx={props.point.x} cy={props.point.y} r={r() - 0.25} />
              </clipPath>
            </defs>
            <image
              href={src()}
              x={props.point.x - r()}
              y={props.point.y - r()}
              width={r() * 2}
              height={r() * 2}
              preserveAspectRatio="xMidYMid slice"
              clip-path={`url(#${clipId})`}
            />
          </>
        )}
      </Show>

      {/* Name pill */}
      <Show when={props.label}>
        <rect
          x={props.point.x - labelWidth() / 2}
          y={labelY() - 2.15}
          width={labelWidth()}
          height={3.0}
          rx={1.5}
          fill="rgba(15, 23, 42, 0.82)"
        />
        <text
          x={props.point.x}
          y={labelY()}
          text-anchor="middle"
          font-size="2.15"
          font-weight="600"
          fill="#ffffff"
        >
          {props.label.length > 14 ? `${props.label.slice(0, 13)}…` : props.label}
        </text>
      </Show>
    </g>
  );
}
