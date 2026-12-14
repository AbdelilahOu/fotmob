import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";

import { cx } from "./cx";
import { IconAlert, IconCompass } from "./icons";

/** Nothing here yet (or not built yet). Pass a real action only if it works. */
export function EmptyState(props: {
  title: string;
  description: string;
  icon?: JSX.Element;
  /** Small label above the title, like "Coming soon". */
  eyebrow?: string;
  action?: JSX.Element;
  children?: JSX.Element;
  class?: string;
}) {
  return (
    <div
      class={cx(
        "flex flex-col items-center gap-4 rounded-card border border-dashed border-line-strong bg-surface px-6 py-12 text-center",
        props.class,
      )}
    >
      <div class="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
        {props.icon ?? <IconCompass class="size-6" />}
      </div>
      <div class="flex max-w-prose flex-col items-center gap-1.5">
        <Show when={props.eyebrow}>
          <span class="rounded-full bg-pending-soft px-2.5 py-0.5 text-xs font-medium text-pending">
            {props.eyebrow}
          </span>
        </Show>
        <h2 class="text-heading font-semibold text-ink">{props.title}</h2>
        <p class="text-sm text-ink-muted">{props.description}</p>
      </div>
      {props.children}
      <Show when={props.action}>
        <div class="flex flex-wrap justify-center gap-2">{props.action}</div>
      </Show>
    </div>
  );
}

/** Something failed. Red is reserved for this. Offer a retry only when it can work. */
export function ErrorState(props: {
  title: string;
  description: string;
  action?: JSX.Element;
  class?: string;
}) {
  return (
    <div
      role="alert"
      class={cx(
        "flex flex-col gap-3 rounded-card border border-danger/30 bg-danger-soft p-5 sm:flex-row sm:items-start",
        props.class,
      )}
    >
      <IconAlert class="size-5 shrink-0 text-danger" />
      <div class="flex flex-1 flex-col gap-1">
        <h2 class="font-semibold text-ink">{props.title}</h2>
        <p class="text-sm text-ink-muted">{props.description}</p>
      </div>
      <Show when={props.action}>
        <div class="shrink-0">{props.action}</div>
      </Show>
    </div>
  );
}

/** Placeholder block while content loads. Decorative: pair it with an accessible status. */
export function Skeleton(props: { class?: string }) {
  return (
    <div aria-hidden="true" class={cx("animate-pulse rounded-lg bg-surface-sunken", props.class)} />
  );
}

/** Lines of skeleton text; with `label`, also a screen-reader status. */
export function SkeletonText(props: { lines?: number; label?: string; class?: string }) {
  const widths = ["w-full", "w-11/12", "w-4/5", "w-2/3", "w-3/4"];
  return (
    <div role={props.label ? "status" : undefined} class={cx("flex flex-col gap-2.5", props.class)}>
      <Show when={props.label}>
        <span class="sr-only">{props.label}</span>
      </Show>
      <For each={Array.from({ length: props.lines ?? 3 }, (_, index) => index)}>
        {(index) => <Skeleton class={cx("h-3.5", widths[index % widths.length])} />}
      </For>
    </div>
  );
}
