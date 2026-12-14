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
Issue:     #3 Proxy Worker: scoreboard, summary, standings routes + docs for browser-fetched plays
Branch:    feat/3-proxy-worker
PR:        see ACTIVE_WORK (not merged)
Summary:   /api/espn/:league/{scoreboard[?dates],summary?event,standings} stream site.api.espn.com
           through unparsed with Cache API TTLs (60 s live, 6 h past days / finished summaries,
           10 min standings); 400 outside the allow-list, 502 on upstream failure. ADR-010
           (plays fetched by the browser) and ADR-011 (tests optional); product docs widened.
Checks:    bun run check / test / build: pass; all routes curled under bun run dev:server
Decisions: none
Follow-ups:none
```

Not verified: the routes on a deployed Worker (prod deploys on merge); edge-cache hits there
(Cache API is per data center).
