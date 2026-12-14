# Active work

Update when an issue starts, is blocked, opens a PR or is merged. Keep only open items.

Done: [#1](https://github.com/AbdelilahOu/fotmob/issues/1) scaffold (PR #6, deployed to `prod`),
[#2](https://github.com/AbdelilahOu/fotmob/issues/2) ESPN feed spike (PR #7, plays host 403 from
Workers → browser fetches plays, ADR-010), [#3](https://github.com/AbdelilahOu/fotmob/issues/3)
proxy Worker routes (PR #8), [#4](https://github.com/AbdelilahOu/fotmob/issues/4) `packages/espn`
parsers (PR #9) — all merged on `main` on 2026-12-14.

| Issue                                                  | Title                                                        | Status              | Branch / session         | Notes                          |
| ------------------------------------------------------ | ------------------------------------------------------------ | ------------------- | ------------------------ | ------------------------------ |
| [#10](https://github.com/AbdelilahOu/fotmob/issues/10) | Live match Durable Object: push score and key events over WS | PR ready for review | `feat/10-live-match-do`  | PR #11; split design (ADR-012) |
| [#5](https://github.com/AbdelilahOu/fotmob/issues/5)   | Web: leagues, fixtures, table, full-match replay             | In progress         | `claude/5-web-ui-799a17` | Uses #3, #4, #10               |
