import type { KeyEvent, League, MatchStatus } from "@fotmob/espn";
import { createEffect, createSignal } from "solid-js";

// TODO(#10): import these from `@fotmob/espn` once the live Durable Object protocol lands there.
export type LiveMessage =
  | {
      type: "snapshot";
      status: MatchStatus;
      clock: string;
      home: { score: number };
      away: { score: number };
      keyEvents: KeyEvent[];
    }
  | { type: "score"; home: number; away: number }
  | { type: "status"; status: MatchStatus; clock: string }
  | { type: "event"; event: KeyEvent }
  | { type: "error"; reason: string };

export interface LiveState {
  status?: MatchStatus;
  clock?: string;
  homeScore?: number;
  awayScore?: number;
  keyEvents?: KeyEvent[];
}

const MAX_ATTEMPTS = 3;

function parse(data: unknown): LiveMessage | undefined {
  if (typeof data !== "string") return undefined;
  try {
    const message = JSON.parse(data) as { type?: unknown };
    return typeof message.type === "string" ? (message as LiveMessage) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Live updates for an in-progress match over `/api/live/:league/:id`. Connects only while
 * `active()` is true. Fails quietly: `connected()` stays false when the endpoint is missing.
 */
export function createLiveMatch(options: {
  league: () => League;
  id: () => string;
  active: () => boolean;
  onEvent?: (event: KeyEvent) => void;
}) {
  const [connected, setConnected] = createSignal(false);
  const [state, setState] = createSignal<LiveState>({});

  createEffect(
    () => (options.active() ? `${options.league()}/${options.id()}` : undefined),
    (path) => {
      if (!path || typeof WebSocket === "undefined") return;
      let socket: WebSocket | undefined;
      let attempts = 0;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let disposed = false;

      const connect = () => {
        attempts += 1;
        const scheme = location.protocol === "https:" ? "wss" : "ws";
        try {
          socket = new WebSocket(`${scheme}://${location.host}/api/live/${path}`);
        } catch {
          return;
        }
        socket.onopen = () => {
          attempts = 0;
          setConnected(true);
        };
        socket.onmessage = (message) => {
          const data = parse(message.data);
          if (!data) return;
          switch (data.type) {
            case "snapshot":
              setState({
                status: data.status,
                clock: data.clock,
                homeScore: data.home.score,
                awayScore: data.away.score,
                keyEvents: data.keyEvents,
              });
              break;
            case "score":
              setState((s) => ({ ...s, homeScore: data.home, awayScore: data.away }));
              break;
            case "status":
              setState((s) => ({ ...s, status: data.status, clock: data.clock }));
              break;
            case "event":
              setState((s) => ({
                ...s,
                keyEvents: [
                  ...(s.keyEvents ?? []).filter((e) => e.id !== data.event.id),
                  data.event,
                ],
              }));
              options.onEvent?.(data.event);
              break;
            case "error":
              break;
          }
        };
        socket.onclose = () => {
          setConnected(false);
          if (!disposed && attempts < MAX_ATTEMPTS) timer = setTimeout(connect, 2_000 * attempts);
        };
      };

      connect();
      return () => {
        disposed = true;
        clearTimeout(timer);
        socket?.close();
        setConnected(false);
      };
    },
  );

  return { connected, state };
}
