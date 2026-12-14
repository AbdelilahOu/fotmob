# ESPN fixtures

Trimmed captures of ESPN's public JSON feed for the parser tests (#4). Captured with
`curl --compressed` on **2026-12-14**, all matches played on **2026-12-13** and finished
(`STATUS_FULL_TIME`). Never refresh them from tests; recapture by hand and update this file.

| Folder            | League | Event     | Match                          | Goals | Covers                                         |
| ----------------- | ------ | --------- | ------------------------------ | ----- | ---------------------------------------------- |
| `eng.1-401878746` | eng.1  | 401878746 | Arsenal 4–1 Bournemouth        | 5     | 2 penalties (one with no `fieldPosition2X/Y`), header, assisted goals |
| `esp.1-401882776` | esp.1  | 401882776 | Atlético Madrid 2–2 Valencia   | 4     | **own goal** (56418062), direct free kick, assist "with a through ball" |
| `ita.1-401875007` | ita.1  | 401875007 | Lazio 2–1 Roma                 | 3     | penalty, header                                |
| `ger.1-401884707` | ger.1  | 401884707 | Hoffenheim 3–1 Bayern Munich   | 4     | penalty, assisted goals                        |
| `fra.1-401876368` | fra.1  | 401876368 | Lyon 1–2 Marseille             | 3     | penalty                                        |

Each folder holds:

- `scoreboard.json`: `scoreboard?dates=20261213` for the league, `events[]` reduced to this one
  event; event keeps `id`, `name`, `date`, `status`, `competitions[0].competitors[]` (`id`,
  `homeAway`, `score`, `winner`, `team` id/names). Logos, links, odds, broadcasts, details,
  statistics, venue and the league calendar were dropped.
- `summary.json`: `summary?event=<id>` reduced to `header`, `keyEvents` (untouched) and `rosters`.
  `header` lost links, logos and records; roster entries keep `active`, `starter`, `jersey`,
  `subbedIn/Out`, `formationPlace`, `athlete` (id and names) and `position`, without stats,
  links and jersey images. Article, news, commentary, odds, videos, standings, boxscore,
  leaders, game info etc. were dropped.
- `plays-<n>.json`: one file per page of
  `plays?limit=1000&page=<n>`. `count`, `pageIndex`, `pageSize` and `pageCount` are the original
  values (so `items` is shorter than `count`). `items` keeps the first play (kickoff) plus, for
  every goal, the **30 plays before it and 2 after**, in feed order. Plays keep `id`, `type`,
  `text`, `shortText`, `alternativeText`, `period`, `clock`, `addedClock`, `team.$ref`,
  `participants[]` (`order`, `type`, `jersey`, `athlete.$ref`, `team.$ref`),
  `fieldPositionX/Y`, `fieldPosition2X/Y`, `goalPositionY/Z`, `scoringPlay`, `ownGoal`,
  `penaltyKick`, `shootout`, `possessionId`, `homeScore`, `awayScore`, `valid`; the play's own
  `$ref`, wallclock, modified dates, source, xG, shot info and participant positions were
  dropped. Some second pages are empty after trimming (all goals were on page 1); they are kept
  to exercise paging.

Two league-level captures sit at the top of the folder (captured 2026-12-14 with
`curl --compressed`):

- `scoreboard-eng.1-20261213.json`: the untrimmed-shape scoreboard (5 events) keeping league
  logos, the season `calendar`, team `logo` / `color` / `alternateColor`; links, odds, venue,
  broadcasts and statistics dropped.
- `standings-eng.1.json`: `apis/v2/.../standings`, all 20 entries with team (one logo), `note`
  and `stats`; links dropped.

Files are minified JSON as the feed sends them and excluded from `vp fmt`.
