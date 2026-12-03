# Lanternfall (text adventure)

Lanternfall is an original text adventure that plays in the site's terminal panel. The site-wide instructions in the repo-root `CLAUDE.md` cover Terraform, Ansible and CloudFront, which game work doesn't touch. These notes cover the game. Run every command from `personal-page-nextjs/`.

## Layout
- `lib/adventure/`: the engine, in plain TypeScript (parser, verbs, engine `step()`, saves, seeded RNG, `cli.ts`). A lint rule keeps React, Next and DOM imports out of it.
- `lib/adventure/worlds/lanternfall/`:
  - `data.ts` holds the structure (rooms, exits, items, points). It is GENERATED, so never hand-edit it. Edit `plans/10-text-adventure/world-design.json`, then run `python3 ../plans/10-text-adventure/tools/gen_skeleton.py <design.json> <data.ts> <walkthrough.txt>`.
  - `prose.ts` holds the text, `hooks.ts` the puzzle logic, and `walkthrough.txt` the golden path to 150/150.
- `lib/adventure/__tests__/`: tests are named by subject. Engine and fixture worlds: `parser`, `engine`, `verbs`, `save`, `determinism`, `respawn`, `hooks`, `walkthrough`. Lanternfall: `lanternfall-commands` (what the player can type), `lanternfall-puzzles` (puzzle and hook behaviour by puzzle), `lanternfall-light` (light, dark and falls), `lanternfall-text` (text follows state), `lanternfall-lint` (world data). `lanternfall-support.ts` and `helpers.ts` hold the shared setup (`litAt`, `startAt`, `say`, `stateBefore`, `lanternLeftBehind`). A regression test goes into its subject's file with the ledger number in the name, never into a new file named for a round.
- `app/components/AdventureConsole/`: the React console, the manual window and autosave. `app/components/windowing/` has the shared window-dragging hook.
- The design rules live in `plans/10-text-adventure/world.md`, including its numbered amendments, which are binding. The playtest ledger is `plans/10-text-adventure/m5-findings.md`, and the dev diary is `devlog/text-adventure.md`.

## Checks
Run the fast checks while working, then the full gate once before merging.

| Command | What it proves | Time |
|---|---|---|
| `npm run -s test:adventure` | engine, world and window-hook unit tests | ~1 min |
| `npm run -s check:seeds` | the walkthrough wins at 150/150 on seeds 1-100 | ~10 s |
| `npm run -s check:phrasing` | every phrase the game prints parses back to the thing it names | ~40 s |
| `KEEPING_SHARD=$shard/8 npm run -s check:keepings` | every keeping stays scorable (174k configurations) | 6-13 min per shard |
| `LIGHT_SHARD=$shard/8 npm run -s check:light` | a usable light is always reachable (839k configurations) | 17-22 min per shard |
| `LD_LIBRARY_PATH=$HOME/.cache/playwright-syslibs npm run -s test:adventure:e2e` | the console and the manual in the browser (desktop and Pixel 7) | ~1 min |

- **Shards:** they are 0-based (`0/8` to `7/8`). Run them in the background, one check at a time, and never alongside Playwright.
- **When to run the exhaustive checks:** run `check:keepings` and `check:light` only when hooks, world data or light/fuel rules change. A console or CSS change doesn't need them.
- **Gate before merging:** `npm run -s typecheck && npm run -s lint && npm test`, then the full Playwright suite (`npx playwright test`), then the terminal-only build (`bash scripts/e2e-terminal-only.sh`).

## Rules
- **Bump the world version.** Any change to world data or behaviour after a release needs the world `version` raised in `worlds/lanternfall/index.ts`. Without that, old autosaves get restored into a world that has changed.
- **Fix the class of bug, not the instance.** When a playtest finds a second bug of the same kind, build or extend a machine check first, then fix. Each check must be shown to fail when its bug is put back.
- **Keep it original.** None of Colossal Cave's rooms, treasures, creatures, magic words or branding.
- **Releasing.** Merging to `main` deploys the whole site. Ship each release as an annotated tag (`v3.x.y`), with the user's OK.
