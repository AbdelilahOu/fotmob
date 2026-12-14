import {
  isLeague,
  LIVE_PING,
  LIVE_PONG,
  liveDiff,
  liveSnapshot,
  liveStateOf,
  parseSummary,
  summaryClock,
  type League,
  type LiveErrorReason,
  type LiveMessage,
  type LiveState,
} from "@fotmob/espn";
import { DurableObject } from "cloudflare:workers";
import { log } from "evlog";

import { fetchSummaryText } from "../http/espn/fetcher";
import { nextPollDelay } from "./schedule";

/**
 * One instance per match (`${league}:${id}`, #10, ADR-012). Browsers connect with a hibernatable
 * WebSocket; while at least one is open and the match is live, an alarm re-reads the summary
 * (through the edge cache shared with `/api/espn`) and pushes only what changed. Play-by-play is
 * not here: its host answers 403 to Workers and Durable Objects (ADR-010).
 */

/** Storage keys (SQLite-backed key-value API). */
const KEY = { match: "match", hash: "hash", state: "state" } as const;

type MatchRef = { league: League; event: string };

/** Per-socket attachment: whether the socket already has its snapshot. */
type SocketTag = { ready: boolean };

export type LiveMatchEnv = Record<string, unknown>;

export class LiveMatch extends DurableObject<LiveMatchEnv> {
  constructor(ctx: DurableObjectState, env: LiveMatchEnv) {
    super(ctx, env);
    // Answered by the runtime without waking the object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(LIVE_PING, LIVE_PONG));
  }

  /** Called by `/api/live/:league/:id` (already validated) with `?league=&event=`. */
  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const league = url.searchParams.get("league") ?? "";
    const event = url.searchParams.get("event") ?? "";
    if (!isLeague(league) || !/^\d{1,12}$/.test(event)) {
      return new Response("bad request", { status: 400 });
    }
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
      return new Response("expected a WebSocket upgrade", { status: 426 });
    }

    if (!(await this.ctx.storage.get<MatchRef>(KEY.match))) {
      await this.ctx.storage.put(KEY.match, { league, event } satisfies MatchRef);
    }

    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ ready: false } satisfies SocketTag);

    const state = await this.ctx.storage.get<LiveState>(KEY.state);
    const alarm = await this.ctx.storage.getAlarm();
    if (state && (state.status.state === "post" || alarm !== null)) {
      // Known state, and either final or already being polled: snapshot now, no fetch.
      this.sendSnapshots(state);
      if (state.status.state === "post") log.info({ live: { event, alarm: "none", why: "final" } });
    } else {
      // First socket (or polling had stopped): fetch now, then schedule.
      this.ctx.waitUntil(this.refresh());
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  override async alarm(): Promise<void> {
    await this.refresh();
  }

  override async webSocketMessage(): Promise<void> {
    // Clients send nothing that matters; "ping" is auto-answered.
  }

  override async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, "bye");
    } catch {
      // Already closed.
    }
    await this.stopIfIdle(ws);
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.stopIfIdle(ws);
  }

  private openSockets(except?: WebSocket): WebSocket[] {
    return this.ctx
      .getWebSockets()
      .filter((ws) => ws !== except && ws.readyState === WebSocket.OPEN);
  }

  private async stopIfIdle(closing: WebSocket): Promise<void> {
    if (this.openSockets(closing).length > 0) return;
    if ((await this.ctx.storage.getAlarm()) === null) return;
    await this.ctx.storage.deleteAlarm();
    const match = await this.ctx.storage.get<MatchRef>(KEY.match);
    log.info({ live: { event: match?.event, alarm: "stopped", why: "idle" } });
  }

  /** Fetch, diff, broadcast, then decide the next alarm. */
  private async refresh(): Promise<void> {
    const match = await this.ctx.storage.get<MatchRef>(KEY.match);
    if (!match) return;
    if (this.openSockets().length === 0) {
      await this.ctx.storage.deleteAlarm();
      log.info({ live: { event: match.event, alarm: "stopped", why: "idle" } });
      return;
    }

    const before = await this.ctx.storage.get<LiveState>(KEY.state);
    const result = await fetchSummaryText(match.league, match.event);
    if (!result.ok) {
      this.fail(before, result.reason);
      await this.schedule(match, before, true);
      return;
    }

    const hash = await sha256(result.body);
    let state = before;
    if (!before || hash !== (await this.ctx.storage.get<string>(KEY.hash))) {
      let next: LiveState;
      try {
        const json: unknown = JSON.parse(result.body);
        const summary = parseSummary(json);
        if (summary.header.id !== match.event) throw new Error("event mismatch");
        next = liveStateOf(
          summary.header,
          summary.keyEvents,
          summaryClock(json, summary.header.status),
        );
      } catch (error) {
        const name = error instanceof Error ? error.name : "unknown";
        log.warn({ live: { event: match.event, upstream: "bad_data", error: name } });
        this.fail(before, "bad_upstream_data");
        await this.schedule(match, before, true);
        return;
      }
      if (before) this.broadcast(liveDiff(before, next));
      await this.ctx.storage.put({ [KEY.state]: next, [KEY.hash]: hash });
      state = next;
    }

    if (state) this.sendSnapshots(state);
    await this.schedule(match, state, false);
  }

  /** Error to every socket; sockets still waiting get the last known state first, if any. */
  private fail(state: LiveState | undefined, reason: LiveErrorReason): void {
    if (state) this.sendSnapshots(state);
    const frame = JSON.stringify({ type: "error", reason } satisfies LiveMessage);
    for (const ws of this.openSockets()) safeSend(ws, frame);
  }

  /** Diff messages go only to sockets that already have a snapshot. */
  private broadcast(messages: LiveMessage[]): void {
    if (messages.length === 0) return;
    const frames = messages.map((message) => JSON.stringify(message));
    for (const ws of this.openSockets()) {
      if (!(ws.deserializeAttachment() as SocketTag | null)?.ready) continue;
      for (const frame of frames) safeSend(ws, frame);
    }
  }

  private sendSnapshots(state: LiveState): void {
    let frame: string | undefined;
    for (const ws of this.openSockets()) {
      if ((ws.deserializeAttachment() as SocketTag | null)?.ready) continue;
      frame ??= JSON.stringify(liveSnapshot(state));
      safeSend(ws, frame);
      ws.serializeAttachment({ ready: true } satisfies SocketTag);
    }
  }

  private async schedule(
    match: MatchRef,
    state: LiveState | undefined,
    failed: boolean,
  ): Promise<void> {
    const sockets = this.openSockets().length;
    const delay = nextPollDelay(state, failed, sockets, Date.now());
    if (delay === null) {
      await this.ctx.storage.deleteAlarm();
      const why = sockets === 0 ? "idle" : "final";
      log.info({ live: { event: match.event, alarm: "stopped", why } });
      return;
    }
    await this.ctx.storage.setAlarm(Date.now() + delay);
    log.info({
      live: { event: match.event, alarm: "set", inMs: delay, state: state?.status.state },
    });
  }
}

function safeSend(ws: WebSocket, frame: string): void {
  try {
    ws.send(frame);
  } catch {
    // Closing socket: its close handler cleans up.
  }
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
