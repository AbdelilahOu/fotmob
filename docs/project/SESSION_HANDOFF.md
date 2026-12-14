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
Issue:     #10 Live match Durable Object: push score and key events over WebSocket
Branch:    feat/10-live-match-do
PR:        https://github.com/AbdelilahOu/fotmob/pull/11 (ready for review, not merged)
Summary:   Added SQLite-backed LiveMatch Durable Object (LIVE_MATCH) and GET /api/live/:league/:id
           WebSocket route pushing snapshot/score/status/event/error JSON frames (+ ping→pong
           auto-response) from site.api.espn.com summary via shared Cache API fetcher with SHA-256
           short-circuit before parse. Documented split design in ADR-012, ARCHITECTURE, DEPLOYMENT
           and ACTIVE_WORK.
Checks:    bun run check / test / build / scripts tests: pass; local alarm fire + re-arm + idle
           stop verified under alchemy dev; throwaway spike-10 deployed, WebSocket snapshot + 400/426
           verified, then destroyed.
Decisions: ADR-012 (split design: DO pushes summary state; browser fetches plays per ADR-010)
Follow-ups:none
```

Not verified: a truly in-progress (`in`) live match on the deployed Worker (none in progress during
verification); removed key events (e.g. VAR reversals) are not pushed as diff removals (reconnecting
clients receive the exact state via `snapshot`).
