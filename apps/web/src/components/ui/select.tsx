import {
  Select as UiSelect,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
  type SelectProps as UiSelectProps,
} from "@ui-sdk/solid/select";
import { For, omit, Show } from "solid-js";

import { cx, focusRing, popupItem, popupSurface } from "./cx";
import { Field, FieldDescription, FieldError, FieldLabel } from "./field";
import { IconCheck, IconChevronDown } from "./icons";

export interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

export type SelectProps = Omit<UiSelectProps<string, false>, "items" | "children" | "multiple"> & {
  label: string;
  options: Option[];
  description?: string;
  /** A message from the app's own validation; marks the field invalid while set. */
  error?: string;
  class?: string;
};

/** Labelled single-value select. Keyboard: arrows, Home/End, typeahead, Enter, Escape. */
export function Select(props: SelectProps) {
  const rest = omit(props, "label", "options", "description", "error", "class", "placeholder");
  return (
    <Field class={props.class} invalid={props.error ? true : undefined}>
      <FieldLabel>{props.label}</FieldLabel>
      {/* `Omit` widens the single/multiple value union; the props are still single-value. */}
      <UiSelect {...(rest as UiSelectProps<string, false>)} items={props.options}>
        <SelectTrigger
          class={cx(
            "flex h-10 w-full items-center justify-between gap-2 rounded-control border border-line-strong bg-surface px-3 text-start text-sm text-ink shadow-card transition-colors hover:border-ink-subtle data-disabled:opacity-60 aria-invalid:border-danger",
            focusRing,
          )}
        >
          <SelectValue
            placeholder={props.placeholder}
            class="truncate data-placeholder:text-ink-subtle"
          />
          <IconChevronDown class="size-4 shrink-0 text-ink-subtle" />
        </SelectTrigger>
        <SelectContent sideOffset={6} class={popupSurface}>
          <For each={props.options}>
            {(option) => (
              <SelectItem value={option.value} disabled={option.disabled} class={popupItem}>
                <span class="flex-1">{option.label}</span>
                <SelectItemIndicator class="text-primary">
                  <IconCheck class="size-4" />
                </SelectItemIndicator>
              </SelectItem>
            )}
          </For>
        </SelectContent>
      </UiSelect>
      <Show when={props.description}>
        <FieldDescription>{props.description}</FieldDescription>
      </Show>
      <FieldError match={props.error ? true : undefined}>{props.error}</FieldError>
    </Field>
  );
}
