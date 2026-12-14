/** Supported interface locales. English only for now; add one = a dictionary + an entry here. */
export const LOCALES = ["en"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** `localStorage` key that remembers an explicit locale choice. */
export const LOCALE_STORAGE_KEY = "locale";

export type Direction = "ltr" | "rtl";

const RTL_LOCALES: ReadonlySet<Locale> = new Set([]);

/** BCP 47 tags handed to `Intl`. */
export const INTL_LOCALE: Record<Locale, string> = {
  en: "en-GB",
};

/** Each locale's own name, for a future language switcher. */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function localeDirection(locale: Locale): Direction {
  return RTL_LOCALES.has(locale) ? "rtl" : "ltr";
}
