/**
 * The leagues this app covers: ESPN's slugs for the top five European leagues
 * (docs/project/DATA_SOURCES.md). The proxy Worker refuses any other slug, so it is not an
 * open proxy.
 */
export const LEAGUES = [
  { slug: "eng.1", name: "Premier League", country: "England" },
  { slug: "esp.1", name: "LaLiga", country: "Spain" },
  { slug: "ita.1", name: "Serie A", country: "Italy" },
  { slug: "ger.1", name: "Bundesliga", country: "Germany" },
  { slug: "fra.1", name: "Ligue 1", country: "France" },
] as const;

export type League = (typeof LEAGUES)[number]["slug"];

const SLUGS: ReadonlySet<string> = new Set(LEAGUES.map((league) => league.slug));

export function isLeague(value: unknown): value is League {
  return typeof value === "string" && SLUGS.has(value);
}
