import {
  SegmentedControl as UiSegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/solid/segmented-control";
import { For, omit, type ComponentProps } from "solid-js";

import { cx, focusRing } from "./cx";

export interface Segment {
  value: string;
  label: string;
  /** Accessible name when `label` is terse, like "60×". */
  ariaLabel?: string;
}

export type SegmentedProps = Omit<
  ComponentProps<typeof UiSegmentedControl>,
  "class" | "children"
> & {
  items: Segment[];
  class?: string;
  tone?: "light" | "dark";
};

/** One-of-a-few picker (a radio group). Name it with `aria-label`. */
export function Segmented(props: SegmentedProps) {
  const rest = omit(props, "items", "class", "tone");
  const dark = () => props.tone === "dark";
  return (
    <UiSegmentedControl
      {...rest}
      class={cx(
        "relative isolate inline-flex rounded-full p-0.5",
        dark() ? "bg-white/10" : "bg-surface-sunken",
        props.class,
      )}
    >
      {/* The indicator's variables are physical offsets, measured by ui-sdk. */}
      <SegmentedControlIndicator
        class={cx(
          "absolute -z-10 h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-full shadow-card transition-[left,width] duration-200 not-data-visible:hidden data-[activation-direction=none]:transition-none [left:var(--segmented-control-indicator-left)] [top:var(--segmented-control-indicator-top)]",
          dark() ? "bg-white" : "bg-surface",
        )}
      />
      <For each={props.items}>
        {(item) => (
          <SegmentedControlItem
            value={item.value}
            aria-label={item.ariaLabel}
            class={cx(
              "h-7 min-w-8 rounded-full px-2.5 text-xs font-semibold tabular-nums transition-colors",
              dark()
                ? "text-white/70 hover:text-white data-checked:text-pitch-deep"
                : "text-ink-muted hover:text-ink data-checked:text-ink",
              focusRing,
            )}
          >
            {item.label}
          </SegmentedControlItem>
        )}
      </For>
    </UiSegmentedControl>
  );
}
