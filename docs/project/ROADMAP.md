# Roadmap

First steps, in order (one GitHub issue each):

1. **Scaffold:** reference structure, cleanup (ADR-009), docs rewritten, CI green.
2. **ESPN feed spike:** confirm live data for yesterday's matches locally _and from a deployed
   Worker_; save trimmed fixtures (scoreboard, summary, all plays pages) for at least one match
   per league, plus a penalty and, when available, an own goal. Done 2026-12-14: fixtures saved; from a
   deployed Worker the plays host answers 403 ([DATA_SOURCES](DATA_SOURCES.md)).
3. **Proxy Worker:** `/api/espn/*` routes, league + numeric-id allow-list, compressed upstream
   requests streamed through unparsed, Cache API (short TTL for today, longer for finished
   matches), tests with stubbed `fetch` and cache.
4. **`packages/espn`:** parse matches, goals (scorer, assister, own goal, penalty), plays,
   coordinates (scale detection, team flip) and the buildup rule, with fixture tests.
5. **Web:** date picker → matches → goals → 2D pitch replay of the buildup.

## Suggested buildup rule (untested, refine in #4)

Walk back from the goal while the scoring team keeps the ball. Stop at a period change, an
earlier goal, `out` / `foul` / `offside` / `substitution`, an opponent pass or interception, a
gap over 20 s, or 60 s in total. A throw-in, corner, free kick or goal kick by the scoring team
starts the move. Opponent touches or tackles do not end it. Penalties: the shot only. Match
summary goals to plays by id, falling back to period + clock.

## Later

Heatmaps and other match statistics; more languages; a custom domain if wanted.
