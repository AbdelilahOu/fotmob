import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

import { cx } from "./cx";

/** A routed page: one `h1`, optional description and actions, then content. */
export function Page(props: {
  title: string;
  description?: string;
  actions?: JSX.Element;
  children?: JSX.Element;
  class?: string;
}) {
  return (
    <div class={cx("mx-auto flex w-full max-w-page flex-col gap-8", props.class)}>
      <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div class="flex flex-col gap-1.5">
          <h1 class="text-display font-semibold tracking-tight text-ink">{props.title}</h1>
          <Show when={props.description}>
            <p class="max-w-prose text-ink-muted">{props.description}</p>
          </Show>
        </div>
        <Show when={props.actions}>
          <div class="flex shrink-0 flex-wrap gap-2">{props.actions}</div>
        </Show>
      </header>
      {props.children}
    </div>
  );
}

/** A titled block within a page. */
export function Section(props: {
  title: string;
  description?: string;
  children: JSX.Element;
  class?: string;
}) {
  return (
    <section class={cx("flex flex-col gap-4", props.class)}>
      <div class="flex flex-col gap-1">
        <h2 class="text-heading font-semibold text-ink">{props.title}</h2>
        <Show when={props.description}>
          <p class="text-sm text-ink-muted">{props.description}</p>
        </Show>
      </div>
      {props.children}
    </section>
  );
}

/** A quiet surface for grouped content. */
export function Card(props: { children: JSX.Element; class?: string }) {
  return (
    <div
      class={cx("rounded-card border border-line bg-surface p-5 shadow-card sm:p-6", props.class)}
    >
      {props.children}
    </div>
  );
}

const gaps = { xs: "gap-1", sm: "gap-2", md: "gap-4", lg: "gap-6", xl: "gap-10" } as const;

/** Vertical (default) or horizontal stack with a token gap. */
export function Stack(props: {
  children: JSX.Element;
  gap?: keyof typeof gaps;
  direction?: "column" | "row";
  wrap?: boolean;
  align?: "start" | "center" | "end" | "stretch";
  class?: string;
}) {
  return (
    <div
      class={cx(
        "flex",
        props.direction === "row" ? "flex-row" : "flex-col",
        props.wrap && "flex-wrap",
        props.align &&
          {
            start: "items-start",
            center: "items-center",
            end: "items-end",
            stretch: "items-stretch",
          }[props.align],
        gaps[props.gap ?? "md"],
        props.class,
      )}
    >
      {props.children}
    </div>
  );
}
