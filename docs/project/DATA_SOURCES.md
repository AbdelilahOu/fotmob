# Data sources

## ESPN public JSON feed

**Unofficial.** No key, no documented contract, no SLA; ESPN can change or block it without
notice. Keep request volume low (cache, never poll in a loop) and make parsing fail visibly.

League slugs (allow-list in `packages/espn/src/leagues.ts`): `eng.1`, `esp.1`, `ita.1`, `ger.1`,
`fra.1`. Event and competition ids are numeric (for league matches the two ids are equal).

### 1. Matches by date

`https://site.api.espn.com/apis/site/v2/sports/soccer/{league}/scoreboard?dates=YYYYMMDD`

`events[]`: `id`, `name`, `status.type.name` (`STATUS_FULL_TIME`, …),
`competitions[0].competitors[]` with `score`.

### 2. Match summary

`https://site.api.espn.com/apis/site/v2/sports/soccer/{league}/summary?event={id}`

- `keyEvents[]` with `scoringPlay: true` are goals. `participants[0]` is the scorer,
  `participants[1]` (when present) the assister; the `text` also says "Assisted by …".
  `type.type` distinguishes `goal`, `goal---header`, `penalty---scored`, …; `ownGoal` and
  `penaltyKick` flags exist (both `null` in the sample).
- Own goals: `type.type` is `own-goal` (not a `goal` type); `participants[0]` is the player who
  put it in (from the conceding team) and there is no assister; `team` is the side **credited**
  with the goal. `ownGoal` / `penaltyKick` are `null` in summaries even for own goals and
  penalties: use `type.type` (`own-goal`, `penalty---scored`) or the plays' flags, which are set.
- `rosters[]` maps athlete id to name and shirt number.
- Large (~430 kB uncompressed): request it compressed.

### 3. Play-by-play (needed for the buildup)

`https://sports.core.api.espn.com/v2/sports/soccer/leagues/{league}/events/{id}/competitions/{id}/plays?limit=1000&page=N`

- Paged: read `pageCount` and fetch every page (a 90-minute match had 1463 plays on 2 pages).
- Each play: `id`, `type.type`, `clock.value` (seconds since kickoff, continuous across halves:
  2nd half starts at 2700), `period.number`, `team.$ref`, `participants[].athlete.$ref`
  (id at the end of the URL), `fieldPositionX/Y` (start), `fieldPosition2X/Y` (end),
  `scoringPlay`, `ownGoal`, `penaltyKick`, `text`.
- Plays came sorted by period, then clock. Goal plays carry the same `id` as the summary's
  `keyEvents` goal.
- Types seen: `pass`, `cross`, `ball-touch`, `out`, `clear`, `throw-in`, `aerial`, `tackle`,
  `attempted-tackle`, `take-on`, `foul`, `free-kick`, `goal-kick`, `corner-awarded`,
  `interception`, `dispossessed`, `blocked-pass`, `save`, `punch`, `shot-off-target`,
  `shot-on-target`, `shot-blocked`, `shot-hit-woodwork`, `assists-shot`, `assist`, `offside`,
  `substitution`, `kickoff`, `halftime`, `start-2nd-half`, `start-delay`, `end-delay`,
  `deleted-after-review`, `var---referee-decision-cancelled`, `goal`, `goal---header`,
  `penalty---scored`. `through-ball` not seen yet.
- Also seen (2026-12-13 fixtures): `own-goal`, `goal---free-kick`, `penalty---saved`, `claim`,
  `smother`, `keeper-sweeper`, `drop-of-ball`, `handball`, `foul-throw-in`, `shield-ball-opp`,
  `yellow-card`, `red-card`, `end-regular-time`. **There is no `through-ball` play type** in
  7,300 plays of 5 matches: a through ball appears only in the shot/goal `text` ("Assisted by …
  with a through ball"); the pass itself is a plain `pass`.
- Plays flags are booleans: `ownGoal: true` on own-goal plays, `penaltyKick: true` on penalties.
  The own-goal play's `team` is the credited side, while its scorer participant carries the
  conceding team's `team.$ref`; its coordinates are in the credited team's frame (x ≈ 92 to 98).
- Participants are typed: `participants[].type` is `scorer` / `assister` on goal plays.
- `possessionId` is set on goal plays only (null on the plays before), so it cannot drive the
  buildup.
- A penalty play can lack `fieldPosition2X/Y` (`eng.1` 401878746, 56421625); the start is always
  the spot (88.5, 50).
- If a player ref is missing, the text reads like `Name (Team) Pass at 35'`.
- Uncompressed page 1 is ~940 kB and slow; gzip brings it to ~75 kB in about 1 s. Always send
  `Accept-Encoding: gzip`.

### Coordinates

- Each play is from the **acting team's** view, attacking towards x = 100. Opponent plays must be
  flipped (`100 - x`, `100 - y`) into the scoring team's frame. Confirmed in the sample: an
  opponent `clear` right before a goal sits at x ≈ 8, i.e. in front of its own goal.
- `y = 100` appears to be the attacker's left (inference, to verify against video).
- `(0, 0)` or missing means no location. Values slightly outside 0–100 occur for `out`
  (e.g. `101.2`, `-1.6`).
- Two scales were reported: 0–100, and fractions in summaries where `X100 = 100 - 50·x`,
  `Y100 = 100 - 100·y`. **The fraction scale was not seen**: in all 5 fixture matches
  (2026-12-13, one per league) plays and summary `keyEvents` were 0–100. Values below 1 do occur
  but are touchline positions on the 0–100 scale (e.g. a cross from `y = 0.5`), so "any value
  below 1" is not a valid scale test. The parser should still detect the scale defensively.
- Own goals: confirmed (`esp.1` 401882776, `eng.1` 401878744): `team` is the credited side and the
  location is already in its attacking frame, so no flip is needed for the goal itself.

## Verification log

| Date       | From                 | Result                                                                                                                                                                                                                                                                                                                                                                |
| ---------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-14 | Local machine (curl) | Scoreboards for 2026-12-13: all 5 leagues HTTP 200, 20 matches `STATUS_FULL_TIME`. Summary of `eng.1` 401878746 (Arsenal 4–1 Bournemouth): 5 goals, assisters on 2. Plays: 1463 on 2 pages, all 5 goal ids present, passes before each.                                                                                                                               |
| 2026-12-14 | Deployed Worker      | Throwaway stage `spike-2` (colo MAD, two runs, then destroyed). `site.api.espn.com` scoreboard 200 (61.6 kB, JSON, gzip) and summary 200 (426 kB, JSON, gzip). **`sports.core.api.espn.com` plays pages 1 and 2: HTTP 403, 118-byte `text/html`** on both runs, while the same URL returned 200 from the local machine a minute later. Not worked around (see below). |

**Plays are blocked from Cloudflare Workers (2026-12-14).** The proxy design (#3) assumed the
Worker fetches all three endpoints; it can fetch scoreboard and summary but not plays. Both
hosts answer `Access-Control-Allow-Origin: *` to a browser-style request, which may matter for
the decision, but choosing a route is an orchestrator/ADR decision, not part of #2.

## References

- github.com/cunners/espn-football
- github.com/tekneeq/eeesoc
- github.com/sportsdataverse/sportsdataverse-py
