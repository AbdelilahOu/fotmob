import {
  Field as UiField,
  FieldDescription as UiFieldDescription,
  FieldError as UiFieldError,
  FieldLabel as UiFieldLabel,
  FieldLegend as UiFieldLegend,
  FieldSet as UiFieldSet,
} from "@ui-sdk/solid/field";
import { Input as UiInput } from "@ui-sdk/solid/input";
import { Textarea as UiTextarea } from "@ui-sdk/solid/textarea";
import { omit, type ComponentProps } from "solid-js";

import { cx, focusRing } from "./cx";

/*
 * Field wires label, description and error to its control (ids, aria-describedby, validity).
 * Compose: <Field><FieldLabel/><Input/><FieldDescription/><FieldError/></Field>.
 */

type WithClass<T> = Omit<T, "class"> & { class?: string };

export function Field(props: WithClass<ComponentProps<typeof UiField>>) {
  const rest = omit(props, "class");
  return <UiField {...rest} class={cx("flex flex-col gap-1.5", props.class)} />;
}

export function FieldLabel(props: WithClass<ComponentProps<typeof UiFieldLabel>>) {
  const rest = omit(props, "class");
  return (
    <UiFieldLabel
      {...rest}
      class={cx("text-sm font-medium text-ink data-disabled:opacity-60", props.class)}
    />
  );
}

export function FieldDescription(props: WithClass<ComponentProps<typeof UiFieldDescription>>) {
  const rest = omit(props, "class");
  return <UiFieldDescription {...rest} class={cx("text-sm text-ink-muted", props.class)} />;
}

export function FieldError(props: WithClass<ComponentProps<typeof UiFieldError>>) {
  const rest = omit(props, "class");
  return <UiFieldError {...rest} class={cx("text-sm text-danger", props.class)} />;
}

/** A native `<fieldset>`: its legend names the group (checkbox groups, related fields). */
export function FieldSet(props: WithClass<ComponentProps<typeof UiFieldSet>>) {
  const rest = omit(props, "class");
  return (
    <UiFieldSet {...rest} class={cx("m-0 flex min-w-0 flex-col gap-3 border-0 p-0", props.class)} />
  );
}

export function FieldLegend(props: WithClass<ComponentProps<typeof UiFieldLegend>>) {
  const rest = omit(props, "class");
  return (
    <UiFieldLegend {...rest} class={cx("mb-1 p-0 text-sm font-medium text-ink", props.class)} />
  );
}

/** Shared look for single- and multi-line text controls. */
export const controlClass = cx(
  "w-full rounded-control border border-line-strong bg-surface px-3 text-sm text-ink shadow-card",
  "placeholder:text-ink-subtle transition-colors hover:border-ink-subtle",
  "data-disabled:cursor-not-allowed data-disabled:opacity-60 data-readonly:bg-surface-sunken",
  "aria-invalid:border-danger",
  focusRing,
);

export function Input(props: WithClass<ComponentProps<typeof UiInput>>) {
  const rest = omit(props, "class");
  return <UiInput {...rest} class={cx(controlClass, "h-10", props.class)} />;
}

export function Textarea(props: WithClass<ComponentProps<typeof UiTextarea>>) {
  const rest = omit(props, "class");
  return <UiTextarea {...rest} class={cx(controlClass, "min-h-24 py-2", props.class)} />;
}
