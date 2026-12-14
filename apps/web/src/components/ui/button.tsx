import { Button as UiButton } from "@ui-sdk/solid/button";
import { omit, type ComponentProps } from "solid-js";

import { cx, focusRing } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "icon" | "icon-sm";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-ink-inverse shadow-card hover:bg-primary-hover",
  secondary: "border border-line-strong bg-surface text-ink shadow-card hover:bg-surface-hover",
  ghost: "text-ink-muted hover:bg-surface-hover hover:text-ink",
  danger: "bg-danger text-ink-inverse shadow-card hover:bg-danger-hover",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-3 text-sm",
  md: "h-10 gap-2 px-4 text-sm",
  icon: "size-10 justify-center",
  "icon-sm": "size-7 justify-center",
};

/** Classes for anything that should look like a button, such as a link. */
export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md") {
  return cx(
    "inline-flex shrink-0 items-center justify-center rounded-control font-medium whitespace-nowrap transition-colors select-none",
    "disabled:pointer-events-none disabled:opacity-50 data-disabled:opacity-50 data-pending:cursor-progress data-pending:opacity-70",
    focusRing,
    variants[variant],
    sizes[size],
  );
}

type UiButtonProps = ComponentProps<typeof UiButton>;
export type ButtonProps = Omit<UiButtonProps, "class"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  class?: string;
};

/** UI SDK Button (native button, pending state, focusable-when-disabled) with design tokens. */
export function Button(props: ButtonProps) {
  const rest = omit(props, "variant", "size", "class");
  return <UiButton {...rest} class={cx(buttonClass(props.variant, props.size), props.class)} />;
}
