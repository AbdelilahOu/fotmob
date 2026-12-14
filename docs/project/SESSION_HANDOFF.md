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

- **[#1](https://github.com/AbdelilahOu/fotmob/issues/1) Scaffold** (`feat/1-scaffold`, pushed,
  no PR yet): skeleton from the reference, cleanup per ADR-009, static SPA + one Worker
  (ADR-004), docs rewritten. `bun run check`, `bun run test`, `bun run build` pass locally. Not
  verified: `alchemy dev` / deploy.
- **[#2](https://github.com/AbdelilahOu/fotmob/issues/2) Feed spike**, partial: the live feed works from this machine for 2026-12-13. Next: a
  deployed Worker check and saved fixtures.
