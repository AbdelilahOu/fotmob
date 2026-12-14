import {
  parseScoreboard,
  parseStandings,
  parseSummary,
  type League,
  type MatchSummary,
  type Scoreboard,
  type StandingRow,
} from "@fotmob/espn";
import { queryOptions, type QueryClient } from "@tanstack/solid-query";

export class FeedError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function getJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal, headers: { accept: "application/json" } });
  if (!response.ok) throw new FeedError(response.status, `${response.status} ${url}`);
  return response.json();
}

const DAY = 86_400_000;
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** `YYYY-MM-DD` → `YYYYMMDD`, the proxy's `dates` format. */
const compact = (day: string) => day.replaceAll("-", "");

export const scoreboardQuery = (league: League) =>
  queryOptions({
    queryKey: ["scoreboard", league],
    queryFn: async ({ signal }): Promise<Scoreboard> =>
      parseScoreboard(await getJson(`/api/espn/${league}/scoreboard`, signal)),
    staleTime: 60_000,
  });

/** All fixtures on the given days (a matchday spans several), sorted by kickoff. */
export const daysQuery = (league: League, days: string[]) => {
  const today = isoDay(new Date());
  const settled = days.every((day) => Date.parse(day) < Date.parse(today) - DAY);
  return queryOptions({
    queryKey: ["days", league, days],
    queryFn: async ({ signal }) => {
      const boards = await Promise.all(
        days.map(async (day) =>
          parseScoreboard(
            await getJson(`/api/espn/${league}/scoreboard?dates=${compact(day)}`, signal),
          ),
        ),
      );
      const seen = new Set<string>();
      return boards
        .flatMap((board) => board.fixtures)
        .filter((fixture) => !seen.has(fixture.id) && seen.add(fixture.id))
        .sort((a, b) => a.date.localeCompare(b.date));
    },
    staleTime: settled ? Number.POSITIVE_INFINITY : 60_000,
    refetchInterval: settled ? false : 60_000,
  });
};

export const standingsQuery = (league: League) =>
  queryOptions({
    queryKey: ["standings", league],
    queryFn: async ({ signal }): Promise<StandingRow[]> =>
      parseStandings(await getJson(`/api/espn/${league}/standings`, signal)),
    staleTime: 10 * 60_000,
  });

const finished = (summary: MatchSummary | undefined) => summary?.header.status.state === "post";

export const summaryQuery = (league: League, id: string) =>
  queryOptions({
    queryKey: ["summary", league, id],
    queryFn: async ({ signal }): Promise<MatchSummary> =>
      parseSummary(await getJson(`/api/espn/${league}/summary?event=${id}`, signal)),
    staleTime: (query) => (finished(query.state.data) ? Number.POSITIVE_INFINITY : 30_000),
    // Polling keeps a live header fresh even without the live socket (#10).
    refetchInterval: (query) => (query.state.data?.header.status.state === "in" ? 60_000 : false),
  });

/** One raw plays page, fetched by the browser straight from ESPN (ADR-010). */
export interface PlaysPageData {
  pageCount: number;
  raw: unknown;
}

const playsUrl = (league: League, id: string, page: number) =>
  `https://sports.core.api.espn.com/v2/sports/soccer/leagues/${league}/events/${id}/competitions/${id}/plays?limit=1000&page=${page}`;

export function fetchPlaysPage(
  client: QueryClient,
  league: League,
  id: string,
  page: number,
  options: { final: boolean; force?: boolean },
): Promise<PlaysPageData> {
  const queryKey = ["plays", league, id, page] as const;
  if (options.force) void client.invalidateQueries({ queryKey, refetchType: "none" });
  return client.fetchQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const raw = await getJson(playsUrl(league, id, page), signal);
      const pageCount = Number((raw as { pageCount?: unknown }).pageCount) || 1;
      return { pageCount, raw };
    },
    // Finished matches never change: never refetch them.
    staleTime: options.final ? Number.POSITIVE_INFINITY : 20_000,
    gcTime: 30 * 60_000,
  });
}
