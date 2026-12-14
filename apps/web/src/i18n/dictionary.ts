import { en } from "./dictionaries/en";
import type { Locale } from "./locales";
import type { DictionaryShape, MessageKey } from "./types";

/** English is the source of truth: keys and placeholders come from it. */
export type Source = typeof en;
/** What every locale dictionary must satisfy. A missing key is a type error. */
export type Dictionary = DictionaryShape<Source>;
export type TranslationKey = MessageKey<Source>;

export const dictionaries: Record<Locale, Dictionary> = { en };
