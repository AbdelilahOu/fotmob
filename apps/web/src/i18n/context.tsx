import {
  createContext,
  createMemo,
  createSignal,
  untrack,
  useContext,
  type ParentProps,
} from "solid-js";

import {
  isLocale,
  LOCALE_STORAGE_KEY,
  localeDirection,
  type Direction,
  type Locale,
} from "./locales";
import { resolveLocale } from "./resolve";
import {
  createTranslator,
  formatDate,
  formatList,
  formatNumber,
  type Translate,
} from "./translate";

export interface I18n {
  locale: () => Locale;
  dir: () => Direction;
  setLocale: (locale: Locale) => void;
  t: Translate;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatDate: (value: Date | number, options?: Intl.DateTimeFormatOptions) => string;
  formatList: (values: string[], options?: Intl.ListFormatOptions) => string;
}

const I18nContext = createContext<I18n>();

function readStoredLocale(): string | null {
  try {
    return localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** The locale the app starts with: stored choice → browser languages → `en`. */
export function initialLocale(): Locale {
  if (typeof navigator === "undefined") return resolveLocale({});
  return resolveLocale({ stored: readStoredLocale(), languages: navigator.languages });
}

function applyToDocument(locale: Locale) {
  document.documentElement.lang = locale;
  document.documentElement.dir = localeDirection(locale);
}

export function I18nProvider(props: ParentProps<{ locale: Locale }>) {
  const [locale, setLocaleSignal] = createSignal<Locale>(untrack(() => props.locale));
  const translator = createMemo(() => createTranslator(locale()));
  applyToDocument(untrack(locale));

  const i18n: I18n = {
    locale,
    dir: () => localeDirection(locale()),
    setLocale(next) {
      if (!isLocale(next)) return;
      try {
        localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch {
        // Storage can be disabled; the choice then lasts for this page only.
      }
      applyToDocument(next);
      setLocaleSignal(next);
    },
    t: ((key, ...params) => translator()(key, ...params)) as Translate,
    formatNumber: (value, options) => formatNumber(locale(), value, options),
    formatDate: (value, options) => formatDate(locale(), value, options),
    formatList: (values, options) => formatList(locale(), values, options),
  };

  return <I18nContext value={i18n}>{props.children}</I18nContext>;
}

export function useI18n(): I18n {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error("useI18n() needs an <I18nProvider> above it");
  return i18n;
}
