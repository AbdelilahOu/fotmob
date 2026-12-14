import { Hono } from "hono";
import { describe, expect, it } from "vite-plus/test";

import {
  API_CSP_VALUE,
  API_HSTS_VALUE,
  API_PERMISSIONS_POLICY,
  securityHeaders,
} from "./security-headers";

function makeApp() {
  const app = new Hono();
  app.use("*", securityHeaders());
  app.get("/api/health", (c) => c.text("OK"));
  app.get("/api/strict", () => {
    return new Response("{}", {
      headers: { "content-security-policy": "default-src 'none'; sandbox" },
    });
  });
  return app;
}

describe("securityHeaders", () => {
  it("applies default security headers and HSTS on HTTPS responses", async () => {
    const res = await makeApp().request("https://app.example.test/api/health");

    expect(res.status).toBe(200);
    expect(res.headers.get("content-security-policy")).toBe(API_CSP_VALUE);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    expect(res.headers.get("permissions-policy")).toBe(API_PERMISSIONS_POLICY);
    expect(res.headers.get("strict-transport-security")).toBe(API_HSTS_VALUE);
  });

  it("omits HSTS on plain HTTP local dev requests", async () => {
    const res = await makeApp().request("http://localhost:3000/api/health");

    expect(res.headers.get("strict-transport-security")).toBeNull();
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("keeps headers a route already set", async () => {
    const res = await makeApp().request("https://app.example.test/api/strict");

    expect(res.headers.get("content-security-policy")).toBe("default-src 'none'; sandbox");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });
});
