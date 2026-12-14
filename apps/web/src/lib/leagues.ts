import { LEAGUES, type League } from "@fotmob/espn";

const LOGO_IDS: Record<League, number> = {
  "eng.1": 23,
  "esp.1": 15,
  "ita.1": 12,
  "ger.1": 10,
  "fra.1": 9,
};

/** ESPN's league logo, the same image the scoreboard feed links to. */
export const leagueLogo = (league: League, dark = false) =>
  `https://a.espncdn.com/i/leaguelogos/soccer/${dark ? "500-dark" : "500"}/${LOGO_IDS[league]}.png`;

export const leagueName = (league: League) =>
  LEAGUES.find((entry) => entry.slug === league)?.name ?? league;

export const leagueCountry = (league: League) =>
  LEAGUES.find((entry) => entry.slug === league)?.country ?? "";
