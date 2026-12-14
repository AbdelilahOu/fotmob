/**
 * Plural forms keyed by `Intl.PluralRules` category. `other` is required;
 * English uses `one` and `other`, other languages may need `zero`, `two`, `few`, `many`.
 */
export interface PluralForms {
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}

export type MessageValue = string | PluralForms;

export interface MessageTree {
  [key: string]: MessageValue | MessageTree;
}

/** The shape every locale must implement, derived from the source (`en`) dictionary. */
export type DictionaryShape<T> = T extends string
  ? string
  : T extends { other: string }
    ? PluralForms
    : { [K in keyof T]: DictionaryShape<T[K]> };

/** Dotted paths to every message (`auth.signIn.title`). */
export type MessageKey<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends string | { other: string }
    ? `${Prefix}${K}`
    : MessageKey<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

export type MessageAt<T, P extends string> = P extends `${infer Head}.${infer Rest}`
  ? Head extends keyof T
    ? MessageAt<T[Head], Rest>
    : never
  : P extends keyof T
    ? T[P]
    : never;

type Placeholders<S> = S extends `${string}{${infer Name}}${infer Rest}`
  ? Name | Placeholders<Rest>
  : never;

type ParamValue = string | number;

/** Params a message needs: its `{placeholders}`, plus `count` for plural messages. */
export type MessageParams<M> = M extends string
  ? { [K in Placeholders<M>]: ParamValue }
  : M extends { other: string }
    ? { [K in Placeholders<M[Exclude<keyof M, "other">] | M["other"]>]: ParamValue } & {
        count: number;
      }
    : never;

/** Rest-args tuple: params are optional when the message has no placeholders. */
export type ParamsArg<M> = keyof MessageParams<M> extends never
  ? [params?: {}]
  : [params: MessageParams<M>];
