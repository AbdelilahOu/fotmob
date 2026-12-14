# Roadmap

The product is a full-match app ([PRODUCT_OVERVIEW](PRODUCT_OVERVIEW.md)). First steps, in order
(one GitHub issue each):

1. **Scaffold** (#1, done): reference structure, cleanup (ADR-009), docs rewritten, CI green.
2. **ESPN feed spike** (#2, done in PR #7): live data confirmed locally and from a deployed
   Worker; trimmed fixtures (scoreboard, summary, all plays pages) for one match per league,
   with an own goal and penalties. From a deployed Worker the plays host answers 403
   ([DATA_SOURCES](DATA_SOURCES.md)), so the browser fetches plays directly (ADR-010).
3. **Proxy Worker** (#3): `/api/espn/:league/{scoreboard,summary,standings}`, league + id + date
   allow-list, compressed upstream requests streamed through unparsed, Cache API (60 s for
   today and live data, hours for past days and finished matches, 10 min for standings).
4. **`packages/espn`** (#4): parse fixtures, calendar, standings, match header, lineups
   (formation slots) and the whole match timeline (every ball event in one absolute pitch frame),
   plus a goal-buildup helper.
5. **Web** (#5): home with the five leagues and their logos → league page (fixtures by
   matchday, table) → match page with the full-match 2D replay: pitch, event feed, timeline with
   play/pause, speed-up (1×–60×) and key-event jumps; lineups tab. Staged loading: summary
   first, plays page 1, the rest in the background; live matches poll the last plays page.

## Goal-buildup rule (for "play this goal", refine in #4)

Walk back from the goal while the scoring team keeps the ball. Stop at a period change, an
earlier goal, `out` / `foul` / `offside` / `substitution`, an opponent pass or interception, a
gap over 20 s, or 60 s in total. A throw-in, corner, free kick or goal kick by the scoring team
starts the move. Opponent touches or tackles do not end it. Penalties: the shot only. Match
summary goals to plays by id, falling back to period + clock.

## Later

Heatmaps and other match statistics; more languages; a custom domain if wanted; tests again
once the first version stands (ADR-011).
