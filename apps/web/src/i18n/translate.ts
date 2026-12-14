import { dictionaries, type Dictionary, type Source, type TranslationKey } from "./dictionary";
import { DEFAULT_LOCALE, INTL_LOCALE, type Locale } from "./locales";
import type { MessageAt, MessageTree, MessageValue, ParamsArg, PluralForms } from "./types";

export type Translate = <K extends TranslationKey>(
  key: K,
  ...params: ParamsArg<MessageAt<Source, K>>
) => string;

function lookup(tree: Dictionary | MessageTree, key: string): MessageValue | undefined {
  let node: unknown = tree;
  for (const part of key.split(".")) {
    if (node === null || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  if (typeof node === "string") return node;
  if (node && typeof node === "object" && typeof (node as PluralForms).other === "string") {
    return node as PluralForms;
  }
  return undefined;
}

/** Replaces `{name}` placeholders. Unknown placeholders are left as written. */
export function interpolate(template: string, params: Record<string, unknown> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

const pluralRulesCache = new Map<Locale, Intl.PluralRules>();
function pluralRules(locale: Locale): Intl.PluralRules {
  let rules = pluralRulesCache.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(INTL_LOCALE[locale]);
    pluralRulesCache.set(locale, rules);
  }
  return rules;
}

/** Picks the plural form for `count`. An explicit `zero` form wins for 0. */
export function selectPlural(locale: Locale, forms: PluralForms, count: number): string {
  if (count === 0 && forms.zero !== undefined) return forms.zero;
  const category = pluralRules(locale).select(count);
  return forms[category] ?? forms.other;
}

export interface TranslatorOptions {
  /** Dictionaries to read from; defaults to the bundled ones. Tests pass partial ones. */
  dictionaries?: Partial<Record<Locale, Dictionary | MessageTree>>;
  /** Called when a key is missing in `locale` (fallback to `en`, then to the key itself). */
  onMissing?: (key: string, locale: Locale) => void;
}

/**
 * Builds a `t()` function for one locale. A key missing at runtime falls back to
 * English, then to the key itself, so the UI never renders `undefined`.
 */
export function createTranslator(locale: Locale, options: TranslatorOptions = {}): Translate {
  const source = options.dictionaries ?? dictionaries;
  return ((key: string, params?: Record<string, unknown>) => {
    let message = source[locale] && lookup(source[locale], key);
    let messageLocale = locale;
    if (message === undefined) {
      options.onMissing?.(key, locale);
      const fallback = source[DEFAULT_LOCALE];
      message = fallback && lookup(fallback, key);
      messageLocale = DEFAULT_LOCALE;
    }
    if (message === undefined) return key;
    if (typeof message === "string") return interpolate(message, params);
    const count = Number(params?.count ?? 0);
    return interpolate(selectPlural(messageLocale, message, count), params);
  }) as Translate;
}

export function formatNumber(locale: Locale, value: number, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(INTL_LOCALE[locale], options).format(value);
}

export function formatDate(
  locale: Locale,
  value: Date | number,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
) {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], options).format(value);
}

export function formatList(locale: Locale, values: string[], options?: Intl.ListFormatOptions) {
  return new Intl.ListFormat(INTL_LOCALE[locale], options).format(values);
}
