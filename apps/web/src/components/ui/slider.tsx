import {
  Slider as UiSlider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/solid/slider";
import type { JSX } from "@solidjs/web";
import { omit, type ComponentProps } from "solid-js";

import { cx } from "./cx";

export type SliderProps = Omit<ComponentProps<typeof UiSlider>, "class" | "children"> & {
  /** Names the thumb for screen readers. */
  label: string;
  /** Drawn inside the track, behind the thumb (e.g. timeline markers). */
  track?: JSX.Element;
  class?: string;
  tone?: "light" | "dark";
};

/** Single-value slider. Keyboard: arrows, Page Up/Down, Home/End. */
export function Slider(props: SliderProps) {
  const rest = omit(props, "label", "track", "class", "tone");
  const dark = () => props.tone === "dark";
  return (
    <UiSlider {...rest} class={cx("w-full touch-none select-none", props.class)}>
      <SliderControl class="group flex h-7 cursor-pointer items-center">
        <SliderTrack
          class={cx(
            "relative h-1.5 w-full rounded-full",
            dark() ? "bg-white/15" : "bg-surface-sunken",
          )}
        >
          {props.track}
          <SliderIndicator class={cx("rounded-full", dark() ? "bg-white/70" : "bg-primary")} />
          <SliderThumb
            aria-label={props.label}
            class={cx(
              "size-4 rounded-full border-2 shadow-raised transition-transform data-dragging:scale-125 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus",
              dark() ? "border-white bg-pitch-deep" : "border-primary bg-surface",
            )}
          />
        </SliderTrack>
      </SliderControl>
    </UiSlider>
  );
}
