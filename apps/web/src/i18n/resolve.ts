import { DEFAULT_LOCALE, isLocale, type Locale } from "./locales";

/** Maps a language tag (`en-US`, `EN`) to a supported locale, if any. */
export function matchLocale(tag: string | null | undefined): Locale | undefined {
  if (!tag) return undefined;
  const base = tag.trim().toLowerCase().split(/[-_]/)[0];
  return isLocale(base) ? base : undefined;
}

export interface LocaleInputs {
  /** An explicit, remembered choice (`localStorage`). */
  stored?: string | null;
  /** The browser's preferred languages, most preferred first (`navigator.languages`). */
  languages?: readonly string[];
}

/** Resolves the UI locale in the browser: stored choice → browser languages → `en`. */
export function resolveLocale(inputs: LocaleInputs): Locale {
  if (isLocale(inputs.stored)) return inputs.stored;
  for (const tag of inputs.languages ?? []) {
    const match = matchLocale(tag);
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}
