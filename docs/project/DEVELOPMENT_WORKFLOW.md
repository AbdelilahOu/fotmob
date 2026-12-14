# Development workflow

## Roles

- **Main session (orchestrator):** plans, creates issues, starts implementation sessions,
  reviews and merges PRs. Keeps its context small; does not implement features.
- **Implementation session:** one issue, one worktree, one branch, one PR. Never merges. Only one
  implementation session at a time when issues touch the same module.

## Steps

1. **Issue** exists on GitHub with scope and acceptance criteria.
2. **Branch** from `main` in its own worktree: `feat|fix|refactor|docs/<issue>-<slug>`.
3. **Read** [AGENTS.md](../../AGENTS.md) and only the docs the issue needs.
4. **Implement** within scope. Unrelated problems become follow-up notes, not edits.
5. **Verify:**
   ```bash
   bun install
   bun run check      # vp check (lint + fmt) + type checks across the workspace
   bun run test       # vp test in every package
   bun run build
   ```
   Keep `vp fmt` changes.
6. **Commit** with a conventional prefix (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`,
   `chore:`), push.
7. **PR** against `main`. Body: `Closes #<issue>`, summary, checks run, acceptance-criteria
   checklist, open decisions.
8. **Hand off:** update [ACTIVE_WORK](ACTIVE_WORK.md) and leave a short report
   ([SESSION_HANDOFF](SESSION_HANDOFF.md)).
9. **Review and merge** by the main session only.

## Useful commands

| Command                    | Purpose                                                 |
| -------------------------- | ------------------------------------------------------- |
| `bun run dev:server`       | `alchemy dev`: Worker + built web app on `:3000`        |
| `bun run dev:web`          | `vp dev` on `:3001` with HMR, proxies `/api` to `:3000` |
| `bun run check`            | Lint, format check, type check                          |
| `bun run test`             | All unit test suites (`vp test` per package)            |
| `bunx vp test run scripts` | Bundle-size guard tests                                 |
| `bun run format`           | `vp fmt`                                                |
| `bun run env:generate`     | Regenerate varlock `env.ts` files                       |
| `bun run deploy`           | Alchemy deploy (main session / CI only)                 |

## Testing ESPN code

Never call the live feed from tests. Capture a response once (see
[DATA_SOURCES](DATA_SOURCES.md)), trim it to what the test needs, save it under
`packages/espn/test/fixtures/` and note the league, event id and capture date in the test.
