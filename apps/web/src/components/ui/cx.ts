/** Joins class names, skipping falsy entries. Tiny on purpose: no class-merging dependency. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/** The focus ring every interactive control shares (tokens: `--color-focus`). */
export const focusRing =
  "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Popup surface used by Select, Combobox, Menu: ui-sdk leaves border/padding/background to us. */
export const popupSurface =
  "m-0 min-w-(--anchor-width) max-h-(--available-height) overflow-auto rounded-popup border border-line bg-surface p-1 text-sm text-ink shadow-overlay outline-none transition-[opacity,scale] duration-150 origin-(--transform-origin) data-starting-style:scale-97 data-starting-style:opacity-0 data-ending-style:scale-97 data-ending-style:opacity-0";

/** A list option inside a popup. */
export const popupItem =
  "flex min-h-9 cursor-default items-center gap-2 rounded-lg px-2.5 py-1.5 text-start outline-none select-none data-highlighted:bg-surface-hover data-disabled:opacity-50";
