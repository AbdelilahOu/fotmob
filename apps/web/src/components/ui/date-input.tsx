import { DateInput as UiDateInput } from "@ui-sdk/solid/date-input";
import { omit, type ComponentProps } from "solid-js";

import { cx } from "./cx";

/*
 * UI SDK Date Input: one small input per part, ordered as `locale` writes dates (dd/mm/yyyy in
 * en-GB). The value is an ISO date or `null` while empty or partly typed.
 * Name it with a Field: <Field><FieldLabel/><DateInput locale="en-GB"/></Field>.
 */
export function DateInput(
  props: Omit<ComponentProps<typeof UiDateInput>, "class" | "children"> & { class?: string },
) {
  const rest = omit(props, "class");
  return (
    <UiDateInput
      {...rest}
      class={cx(
        "flex h-10 w-full items-center gap-0.5 rounded-control border border-line-strong bg-surface px-3 text-sm text-ink shadow-card transition-colors hover:border-ink-subtle",
        "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus",
        "aria-invalid:border-danger data-invalid:border-danger data-disabled:cursor-not-allowed data-disabled:opacity-60",
        "[&_[data-type=literal]]:text-ink-subtle",
        "[&_input]:w-[3ch] [&_input[data-type=year]]:w-[5ch] [&_input]:rounded-sm [&_input]:bg-transparent [&_input]:text-center [&_input]:tabular-nums [&_input]:outline-none [&_input]:placeholder:text-ink-subtle [&_input:focus]:bg-primary-soft [&_input:focus]:text-primary",
        props.class,
      )}
    />
  );
}
