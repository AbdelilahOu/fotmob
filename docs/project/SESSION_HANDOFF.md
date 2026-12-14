# Session handoff

How to end a session so the next one (or the orchestrator) can continue without the transcript.

## Report template

Put this in the PR body or final message. Keep it under ~20 lines.

```text
Issue:     #<n> <title>
Branch:    <type>/<n>-<slug>
PR:        <url> (not merged)
Summary:   <2–3 sentences: what changed and why>
Checks:    bun run check / test / build — pass/fail
Decisions: <anything needing orchestrator approval, or "none">
Follow-ups:<out-of-scope problems found, or "none">
```

## Before handing off

- Update [ACTIVE_WORK](ACTIVE_WORK.md) if the issue's status changed.
- Record lasting choices in [DECISIONS](DECISIONS.md); architecture changes in
  [ARCHITECTURE](ARCHITECTURE.md); feed findings in [DATA_SOURCES](DATA_SOURCES.md).
- State plainly what was not done or not verified.

## Latest handoff

```text
Issue:     #5 Web: leagues, fixtures, table and full-match replay
Branch:    feat/5-web-ui
PR:        open against main (ready for review, not merged)
Summary:   Built the Home, League (/league/:slug: Fixtures by matchday + Table), and Match
           (/match/:league/:id: live header, 2D SVG pitch replay with rAF ball movement,
           monotonic per-period timeline, speed/filter/goal-buildup controls, kill feed, and
           Lineups formation diagram) screens using Solid 2, UI SDK wrappers, and @fotmob/espn
           parsers + live WebSocket protocol.
Checks:    vp check, vp run -r check-types, vp run -r test, vp test run scripts, vp run -r build,
           and scripts/web-bundle-size.ts all pass.
Decisions: Lazy-loaded Select, LineupsView, and ReplayControls + direct UI module imports to keep
           entry (69.0 kB gz) and route chunks (48.5 kB gz) well within bundle budgets.
Follow-ups:Full browser / visual verification on prod after merge (partial local Lightpanda check
           ran on /, /league/eng.1, /league/esp.1, and /match/eng.1/401878746 before skipping per
           user request; fixed a live-signal TDZ caught on /match).
```
