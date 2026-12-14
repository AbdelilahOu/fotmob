import {
  Tabs as UiTabs,
  TabsIndicator as UiTabsIndicator,
  TabsList as UiTabsList,
  TabsPanel as UiTabsPanel,
  TabsTab as UiTabsTab,
} from "@ui-sdk/solid/tabs";
import { omit, type ComponentProps } from "solid-js";

import { cx, focusRing } from "./cx";

type WithClass<T> = Omit<T, "class"> & { class?: string };

export function Tabs(props: WithClass<ComponentProps<typeof UiTabs>>) {
  const rest = omit(props, "class");
  return <UiTabs {...rest} class={cx("flex flex-col gap-4", props.class)} />;
}

/** Underlined tab row with a sliding marker. Name it with `aria-label`. */
export function TabsList(props: WithClass<ComponentProps<typeof UiTabsList>>) {
  const rest = omit(props, "class", "children");
  return (
    <UiTabsList
      {...rest}
      class={cx(
        "relative isolate flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]",
        props.class,
      )}
    >
      {props.children}
      {/* The indicator's variables are physical (left/width), so it stays a physical offset. */}
      <UiTabsIndicator class="absolute bottom-0 h-0.5 w-(--active-tab-width) rounded-full bg-primary transition-[left,width] duration-200 not-data-visible:hidden data-[activation-direction=none]:transition-none [left:var(--active-tab-left)]" />
    </UiTabsList>
  );
}

export function TabsTab(props: WithClass<ComponentProps<typeof UiTabsTab>>) {
  const rest = omit(props, "class");
  return (
    <UiTabsTab
      {...rest}
      class={cx(
        "-mb-px inline-flex h-11 shrink-0 items-center gap-2 rounded-t-control px-3 text-sm font-semibold text-ink-muted transition-colors hover:text-ink data-selected:text-ink data-disabled:opacity-50",
        focusRing,
        props.class,
      )}
    />
  );
}

export function TabsPanel(props: WithClass<ComponentProps<typeof UiTabsPanel>>) {
  const rest = omit(props, "class");
  return <UiTabsPanel {...rest} class={cx("outline-none", props.class)} />;
}
