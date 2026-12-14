import { describe, expect, it } from "vite-plus/test";

import { isLeague, LEAGUES } from "./leagues";

describe("leagues", () => {
  it("covers exactly the top five European leagues", () => {
    expect(LEAGUES.map((league) => league.slug)).toEqual([
      "eng.1",
      "esp.1",
      "ita.1",
      "ger.1",
      "fra.1",
    ]);
  });

  it("accepts only those slugs", () => {
    expect(isLeague("eng.1")).toBe(true);
    for (const value of ["eng.2", "usa.1", "ENG.1", "eng.1 ", "", null, 1]) {
      expect(isLeague(value)).toBe(false);
    }
  });
});
