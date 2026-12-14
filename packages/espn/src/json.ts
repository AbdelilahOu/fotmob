/**
 * Tiny readers for ESPN's untyped JSON. The feed has no contract, so every field is read
 * defensively: a missing or wrongly typed value becomes `undefined`, never a throw.
 */

export type Obj = Record<string, unknown>;

export function obj(value: unknown): Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Obj) : {};
}

export function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function str(value: unknown): string | undefined {
  if (typeof value === "string" && value !== "") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

export function num(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

/** Walks `path` through nested objects/arrays (`get(x, "a", 0, "b")`). */
export function get(value: unknown, ...path: (string | number)[]): unknown {
  let current = value;
  for (const key of path) {
    if (typeof key === "number") current = arr(current)[key];
    else current = obj(current)[key];
    if (current === undefined) return undefined;
  }
  return current;
}

/** The numeric id at the end of a core-API `$ref` (`…/athletes/238262?lang=en` → `238262`). */
export function refId(ref: unknown, kind: "teams" | "athletes"): string | undefined {
  const match = typeof ref === "string" ? new RegExp(`/${kind}/(\\d+)`).exec(ref) : null;
  return match?.[1];
}

/** First logo `href` of a `logos[]` array (prefers the default, non-dark one). */
export function logoOf(logos: unknown): string | undefined {
  const list = arr(logos).map(obj);
  const preferred = list.find((logo) => !arr(logo.rel).includes("dark")) ?? list[0];
  return str(preferred?.href);
}
