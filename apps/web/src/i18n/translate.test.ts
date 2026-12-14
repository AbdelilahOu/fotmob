import { describe, expect, it } from "vite-plus/test";

import { dictionaries } from "./dictionary";
import { createTranslator, formatDate, formatNumber, interpolate, selectPlural } from "./translate";
import type { MessageTree } from "./types";

describe("interpolate", () => {
  it("replaces placeholders and leaves unknown ones", () => {
    expect(interpolate("Hello {name}, {missing}", { name: "Ada" })).toBe("Hello Ada, {missing}");
  });
});

describe("createTranslator", () => {
  it("translates a key", () => {
    expect(createTranslator("en")("app.name")).toBe(dictionaries.en.app.name);
  });

  it("falls back to English, then to the key, and reports the miss", () => {
    const missing: string[] = [];
    const partial: MessageTree = { app: { name: "Partial" } };
    const t = createTranslator("en", {
      dictionaries: { en: partial },
      onMissing: (key) => missing.push(key),
    });
    expect(t("app.name")).toBe("Partial");
    expect(t("common.loading")).toBe("common.loading");
    expect(missing).toEqual(["common.loading"]);
  });
});

describe("selectPlural", () => {
  it("picks English plural forms and an explicit zero", () => {
    const forms = { zero: "no goals", one: "{count} goal", other: "{count} goals" };
    expect(selectPlural("en", forms, 0)).toBe("no goals");
    expect(selectPlural("en", forms, 1)).toBe("{count} goal");
    expect(selectPlural("en", forms, 3)).toBe("{count} goals");
  });
});

describe("formatting", () => {
  it("formats numbers and dates with Intl", () => {
    expect(formatNumber("en", 1234.5)).toBe("1,234.5");
    const date = Date.UTC(2026, 11, 13);
    expect(formatDate("en", date, { dateStyle: "long", timeZone: "UTC" })).toBe("13 December 2026");
  });
});
