# Lanternfall roadmap

This is an original text adventure in the classic cave-crawl genre. It's featured on the site as `/projects/lanternfall` and played in the terminal panel.

- Spec: `openspec/changes/add-text-adventure/` (proposal, design, spec, tasks)
- Devlog: `devlog/text-adventure.md`

## Where it lives
The game lives in this repo, not in a separate one. The engine is pure TypeScript in `personal-page-nextjs/lib/adventure/`, and lint enforces that it has no React or DOM imports. Moving it to its own repo later means copying that folder.

## Originality
The title, map, puzzles, creatures, magic words and prose are all original. The game reuses no Colossal Cave Adventure rooms, treasures, creatures, words (XYZZY, PLUGH and so on) or branding.

## Milestones
Each milestone has one goal, plus exit criteria that can be checked by machine. A milestone is done once the orchestrator has verified it against the spec. The only user gate is M6 (merge, tag and deploy).

| # | Milestone | Goal | Exit criteria | Check-in deliverable |
|---|---|---|---|---|
| M0 | Spec & scaffolding | The repo is ready to build the game | Branch; OpenSpec `--strict`; roadmap and devlog; Vitest with `npm test` in CI; ESLint boundary rule proven; Playwright baseline recorded | Spec and roadmap sign-off |
| M1 | Engine + 5-room slice | A tiny game plays end to end in the CLI | Parser and verb tests pass; the slice walkthrough wins; the same seed gives the same output; a save/restore round trip works; typecheck and lint are clean | CLI transcript |
| M2 | World design | A complete, solvable design | 3 designs → judge → `world.md` covering the map, puzzle dependency graph, score table and fuel budget (≥ walkthrough turns +25%); originality review | Map and puzzle summary |
| M3 | World build | The full game wins at max score | The golden walkthrough gets max score; graph lint; consumable-item test; fuel-margin test; orchestrator prose review | Opening text, sample transcript, counts |
| M4 | Site integration | Playable on the site on desktop and mobile | Playwright on chromium and mobile: open the node, type, `look`/`n`/`i`/`quit`, close, `/#play`, the `NEXT_PUBLIC_FSN=0` build; existing suite still green | Screenshots |
| M5 | Adversarial playtest | No new confirmed bugs | Playtest → verify → fix, repeated until two rounds in a row find nothing new. *Amended 2026-12-02 (user decision): tighter bar for phrasing misses, capped at round 9; closed at the cap with minor-only late rounds (see m5-findings.md).* | Findings/fixes table |
| M6 | Release | Ready to ship | Full suite green; devlog; handoff; PR open | User OK → merge, tag `v3.2.0`, deploy, verify live |

Later (not v1):
- a dedicated `/adventure/` route (needs `trailingSlash` or an nginx `try_files` change, plus a `curl -I` through Cloudflare → CloudFront → nginx)
- transcript download
- achievements

## How each milestone runs
1. The advisor reviews the approach before any code is written.
2. A self-paced goal loop runs. Each pass is one small Workflow (build → adversarial verify → fix), after which the orchestrator rechecks the exit criteria. The loop stops when the goal holds, or after 3 failed passes on the same criterion.
3. The orchestrator verifies the work itself by reading the diff, running the tests, and taking screenshots for UI work.
4. The advisor reviews the finished milestone, and its findings get fixed.
5. Write an agent-only post-mortem to `.claude/diary/text-adventure/M<n>-postmortem.md` (gitignored). Cover what went wrong, what worked and notes for the next milestone. Read the previous one before starting a milestone.
6. The orchestrator checks the milestone against the spec and exit criteria, ticks its "Orchestrator verification" task in `tasks.md`, makes a local commit on `feat/text-adventure` (no AI attribution, never pushed), and moves on to the next milestone. There are no per-milestone user check-ins; the user changed this on 2026-12-01. The next milestone starts only once that task is ticked.

Nothing reaches `main` or production without the user's explicit OK at M6. To roll back, redeploy `v3.1.0`.
