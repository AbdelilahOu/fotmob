import { describe, expect, it } from "vite-plus/test";

import { appWorkerName } from "./names";

describe("appWorkerName", () => {
  it("is fixed per stage", () => {
    expect(appWorkerName("prod")).toBe("fotmob-prod");
  });

  it("turns any stage into a workers.dev label", () => {
    expect(appWorkerName("dev_Some.User")).toBe("fotmob-dev-some-user");
    expect(appWorkerName(`x${"-".repeat(80)}y`)).toMatch(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/);
    expect(appWorkerName("a".repeat(100))).toHaveLength(63);
  });
});
