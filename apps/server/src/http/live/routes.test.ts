import { describe, expect, it } from "vite-plus/test";

import { createApp } from "../app";

/** A namespace stub that records every name it is asked for. */
function stubNamespace() {
  const names: string[] = [];
  const namespace = {
    idFromName: (name: string) => {
      names.push(name);
      return { name } as unknown as DurableObjectId;
    },
    get: () =>
      ({
        fetch: async (request: Request) => new Response(new URL(request.url).search),
      }) as unknown as DurableObjectStub,
  } as unknown as DurableObjectNamespace;
  return { names, namespace };
}

const upgrade = { headers: { upgrade: "websocket" } };

describe("/api/live/:league/:id", () => {
  it.each([
    ["/api/live/xyz.1/401", "league"],
    ["/api/live/eng.1/abc", "id"],
    ["/api/live/eng.1/1234567890123", "id"],
  ])("rejects %s with 400 before any Durable Object", async (path, reason) => {
    const { names, namespace } = stubNamespace();
    const app = createApp({ live: { namespace: () => namespace } });

    const res = await app.request(`http://localhost${path}`, upgrade);

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad_request", reason });
    expect(names).toEqual([]);
  });

  it("asks for a WebSocket upgrade", async () => {
    const { names, namespace } = stubNamespace();
    const app = createApp({ live: { namespace: () => namespace } });

    const res = await app.request("http://localhost/api/live/eng.1/740601");

    expect(res.status).toBe(426);
    expect(names).toEqual([]);
  });

  it("forwards to the object named league:id", async () => {
    const { names, namespace } = stubNamespace();
    const app = createApp({ live: { namespace: () => namespace } });

    const res = await app.request("http://localhost/api/live/esp.1/740601", upgrade);

    expect(names).toEqual(["esp.1:740601"]);
    expect(await res.text()).toBe("?league=esp.1&event=740601");
  });
});
