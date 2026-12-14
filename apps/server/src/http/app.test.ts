import { describe, expect, it } from "vite-plus/test";

import { createApp } from "./app";

describe("createApp", () => {
  it("answers the health check", async () => {
    const res = await createApp().request("http://localhost:3000/api/health");

    expect(res.status).toBe(200);
    expect(await res.text()).toBe("OK");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("returns JSON 404 for unknown API paths", async () => {
    const res = await createApp().request("http://localhost:3000/api/nope");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not_found" });
  });
});
