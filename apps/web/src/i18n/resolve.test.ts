import { describe, expect, it } from "vite-plus/test";

import { localeDirection } from "./locales";
import { matchLocale, resolveLocale } from "./resolve";

describe("matchLocale", () => {
  it("maps region tags to the base locale", () => {
    expect(matchLocale("en-US")).toBe("en");
    expect(matchLocale("EN")).toBe("en");
  });
  it("ignores unsupported or empty tags", () => {
    expect(matchLocale("es-ES")).toBeUndefined();
    expect(matchLocale(undefined)).toBeUndefined();
  });
});

describe("resolveLocale", () => {
  it("prefers a stored choice, then the browser languages", () => {
    expect(resolveLocale({ stored: "en", languages: ["de"] })).toBe("en");
    expect(resolveLocale({ stored: "xx", languages: ["de-DE", "en-US"] })).toBe("en");
  });
  it("falls back to English", () => {
    expect(resolveLocale({})).toBe("en");
    expect(resolveLocale({ languages: ["fr"] })).toBe("en");
  });
});

describe("localeDirection", () => {
  it("is left to right for English", () => {
    expect(localeDirection("en")).toBe("ltr");
  });
});
