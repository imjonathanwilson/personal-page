# Devlog: Lanternfall (text adventure)

## 2026-12-01 — M0 spec and scaffolding
- Decided to keep the game in this repo. The engine goes in `personal-page-nextjs/lib/adventure/`, outside `app/` so it doesn't turn into a route.
- The game stays on the `/` route, with a `/#play` deep link. A dedicated route would need changes to nginx `try_files` and `trailingSlash`, so that's deferred.
- Created branch `feat/text-adventure` from `main` 35f00c1 (`v3.1.0`).
- OpenSpec change `add-text-adventure` validates with `--strict`.
- Playwright baseline before any changes: 81 passed, 19 skipped (1.1 min).
- Import style: engine files use relative imports with explicit `.ts` extensions. With that, Node 24 runs them directly (`node lib/adventure/cli.ts`), and `tsc` and `next build` accept them. I checked this with a throwaway probe and then deleted it. Supporting changes:
  - `tsconfig.json` gained `allowImportingTsExtensions` and `erasableSyntaxOnly`, so no enums or namespaces.
  - `lib/adventure/package.json` sets `"type": "module"`.
- Tooling:
  - Vitest 5.1.2, with `npm test` running `vitest run` and only collecting `lib/**/*.test.ts`.
  - `vitest.config.mts`.
  - A CI step called "Unit tests".
- ESLint boundary for `lib/adventure/**`:
  - It bans react, next, three, the `@/` alias and Node built-ins.
  - It bans the browser globals window, document, localStorage, sessionStorage and navigator.
  - `cli.ts` and the tests may use Node built-ins.
  - `__tests__/boundary.test.ts` checks the rule through the ESLint API. It has 9 tests, and 4 of them fail when the rule is removed.
- In the root `.gitignore`, `lib/` became `/lib/`. The Python template entry had been ignoring `personal-page-nextjs/lib/`.
- There's no YAML parser on this machine, so I checked the `ci.yml` diff by eye. It's a four-line step that matches the indentation of the steps around it.

## 2026-12-01 — M1 engine and 5-room slice
- I wrote the contract in `lib/adventure/types.ts`. It makes `GameState` plain JSON and keeps the rng inside it (mulberry32). Saves are tagged with the world id and version. Hosts handle save, restore and quit through effects. Hooks are pure and run room, then direct item, then indirect item, then world.
- Agents built the engine, parser, verbs, scoring, saves, transcript runner and CLI. Two agents worked in parallel: one implemented, while the other wrote tests from the contract only, without reading the code.
- Slice world (a permanent test fixture): 5 rooms, a lantern with fuel, a locked tin box, two keys for the ambiguity case, and one treasure. The golden walkthrough wins with 15/15 in 18 turns.
- Second pass:
  - The engine's own state moved out of `flags` into typed fields: `containers`, `moved` and `verbose`.
  - Worlds can now add their own verbs, magic words and `say` text.
  - Added 17 placeholder verbs with neutral default responses.
  - Added a hook fixture world.
- Determinism lint: engine files may not use `Math.random`, `Date`, `performance`, `process`, timers or `globalThis`.
- Mutation check: of 12 deliberate bugs, 10 were caught at first. Two slipped through: a `wait` that changed its input state, and treasure points awarded every turn. Both are now caught. I added a sweep test that runs every verb against a frozen state at 8 points in the walkthrough. It catches a planted change to the input state in `throw`.
- Result: 285 tests pass, and tsc and lint are clean.
- CLI: `node lib/adventure/cli.ts --world slice [--script FILE] [--json]`. It also runs commands piped on stdin, or interactively in a terminal.

## 2026-12-01 — M2 world design
- Three agents each produced a full world design as structured data, one puzzle-first, one place-first and one systems-first. A script checked each against the rules: every exit leads somewhere, every room is reachable, no puzzle depends on itself, the points add up, and there's enough fuel. All three passed.
- A judge picked place-first, the "Wickwrights" restoration story, scoring it 37 against 33 and 27. It then grafted in fuel warnings and lit refuge rooms from the systems design, and an instant sluice drain plus 400 fuel from the puzzle design.
- A verifier compared the result against Colossal Cave Adventure using sources it looked up (Wikipedia and the Universal350 list). Its verdict was "minor echoes", all of them genre conventions or already reworked. It also found five ways a player could die or get stuck unfairly, which I resolved in the amendments.
- My binding decisions are in `plans/10-text-adventure/world.md`, with the full data in `world-design.json`:
  - Dark rooms can't be entered from a lit room without a lit light.
  - A fall in the dark sends you back to Lantern Hall instead of ending the game.
  - Each light has its own fuel warnings.
  - Treasure points are permanent once delivered.
  - The rat can't take lights or treasures, and the light can't be shut inside a container.
  - The mirror's starting direction is defined, and there's a clue for HOMEWARD.
  - Noun rules prevent clashes such as "lamp".
- The game has 46 rooms, 11 keepings, 150 points and a 120-command golden walkthrough.
- The spec gained four requirements: light guard, soft death, per-light warnings and a fair rat.

## 2026-12-01 — M3 world build
- Lanternfall is fully playable in the CLI: 46 rooms, 38 items, 11 keepings, 150 points. The 120-command walkthrough wins 150/150 on every seed from 1 to 100.
- I filled the engine gaps before writing any world code: soft death with respawn, per-light fuel warnings, a helper API for world authors, and world verbs that take adjectives. Each one got tests and a mutation check.
- A generator script builds the world skeleton from the design JSON. Separate agents then wrote the prose, the hooks and the tests from the same design.
- Two adversarial playtesters found two ways to get permanently stuck, and both are fixed:
  - A lit lantern dropped in the dark is now returned to you when you respawn.
  - Players whose lights have died can walk from a self-lit room into the dark at the risk of a fall. Lantern Hall keeps the strict guard, since its vat refills the lantern. These are amendments 16 and 17.
- Parser improvements:
  - Mentioned scenery answers "just part of the scenery".
  - "Which do you mean?" and "What do you want to unlock?" can be answered with a single word.
  - `again`/`g` repeats the last command.
- Tests: 508 unit tests. The world tests caught 16 of 17 deliberate mutations; the one that survived is behaviourally equivalent.

## 2026-12-01 — M4 site integration
- Lanternfall is a file at `/projects/lanternfall` in the 3D navigator. Opening it runs the game in the terminal panel. `/#play` deep-links straight into the game, and the "Play Lanternfall" link in the terminal does the same in the terminal-only build.
- The engine and world load on first open, in their own chunk. If that download fails, an error boundary shows a retry message inside the panel and the rest of the site keeps working.
- Progress autosaves to browser storage after every command, so closing the panel, quitting or reloading resumes where you were. `save`/`restore` use a separate slot.
- Keyboard handlers across the site now ignore keys typed into text inputs, so typing `n` or Escape in the game doesn't move the navigator.
- On mobile the log is shorter, so the input stays on screen. The log stays pinned to the newest line, even when a late font load makes the text reflow.
- `lanternfall` replaced the `monitoring-dashboard` placeholder, so the projects grid keeps four files.
- Tests:
  - 35 new Playwright tests per project, covering opening, typing isolation, history, quit and resume, the deep link, restart, save and restore, lazy loading, the failed-download path and auto-scroll.
  - Full suite: 116 passed, 20 skipped, including the original 81/19.
  - The terminal-only build has its own script, `scripts/e2e-terminal-only.sh`: 30 passed, 6 skipped. The skips are navigator-only tests.

## 2026-12-01 — Manual
- The game has a ten-page instruction manual in a window styled like the navigator's Motif chrome: teal title bar, bevelled grey buttons, cream paper. It covers the story, how to talk to the parser, commands, light, keepings, saving and mapping, with no puzzle spoilers.
- The art is ASCII (the Great Lamp, a lantern, a moth, a surface map) plus three 1-bit pixel plates drawn as SVG: a storm lantern, the Windward Pass, and a glim moth.
- Open it with the Manual button next to the prompt, or by typing `manual` or `man`. Opening it costs no turn and doesn't touch the autosave. Every new game prints a one-line hint pointing to it.
- On desktop the window can be dragged by its title bar (kept on screen) and rolled up. On a phone it fills the screen, and its buttons are 44px tap targets.
- It behaves as a modal dialog. Tab stays inside it, the arrow keys turn pages, and Escape closes only the manual and puts the cursor back in the game. Keys pressed in the manual never reach the navigator's shortcuts. It reopens on the last page you read.
- Tests: 20 new Playwright tests per project. The test writer found two bugs, and both are fixed: focus was lost after choosing a page from Contents (Escape then closed the whole game), and the close button was 36px tall on mobile.

## 2026-12-02 — M5 adversarial playtest
- Each round ran three finders in parallel (a blind CLI player, a systems breaker, a UI tester), then a verifier that reproduced every finding before fixing it. Every finding, including rejected ones, is a row in `plans/10-text-adventure/m5-findings.md` (104 rows).
- The roadmap asked for two dry rounds in a row. After six rounds with none, the bar was tightened (a phrasing miss counts only when no phrasing the game clues works) and the loop was capped at three more rounds. Round 9 was the last; no round was dry, so M5 closed at the cap.

| Round | Blocker | Major | Minor | Rejected / backlog | What it was mostly about |
|---|---|---|---|---|---|
| 1 | 0 | 3 | 7 | 1 | first contact: parser gaps, fuel and dark rules |
| 2 | 2 | 1 | 6 | 0 | two light softlocks |
| 3 | 0 | 2 | 5 | 1 | phrasings, stale room text |
| 4 | 1 | 1 | 4 | 2 | a third light softlock (moth lure) |
| 4b | 1 | 0 | 4 | 0 | one light rule plus an exhaustive check |
| 5 | 1 | 0 | 10 | 1 | the hood softlock, dark wall-bumps |
| 5b | 0 | 1 | 2 | 0 | exhaustive keeping check; scored hood stayed takeable |
| 6 | 0 | 0 | 11 | 0 | phrasings only |
| 6b | 0 | 1 | 14 | 0 | mechanical phrasing check and what it found |
| 7 | 0 | 0 | 2 | 3 | ice-melt text, keyboard focus |
| 8 | 0 | 0 | 6 | 0 | text that ignored puzzle state, manual paging |
| 9 | 0 | 0 | 5 | 2 | text-state check, crank and shade replies, short screens |

- Four machine checks came out of it, each proven by putting the old bug back and watching it fail:
  - `npm run check:light`: from 838,791 starting configurations, a usable light can always be reached or the dark is open.
  - `npm run check:keepings`: from 174,434 configurations, every unscored keeping and both gate items can still reach the hall; nothing any verb, the rat or a fall does can lose one.
  - `npm run check:phrasing`: every phrase the game prints parses back to what it names, every verb form parses, and no reply mangles the player's words (about 3.4 million commands).
  - `lanternfall-text-state.test.ts`: room and fixture text never names something absent or contradicts a solved puzzle.
- Late rounds found only minor text and layout issues, no softlocks, crashes or wrong scores. Open backlog: rows 85 and 96, phrasings that miss while a clued phrasing works (`north west` as two words, `save game`, `swing mirror`, `enter gap`).
- Closing spec audit: every scenario maps to a test. Four were only partly covered (corrupt autosave in the browser, puzzle-held exits in the dark, fuel over a played walkthrough, ids named in hook code); each now has a test shown to fail when the behaviour breaks.
- Tests at close: 962 unit, Playwright 187 passed / 33 skipped, terminal-only 100 / 20, 100 seeds win at 150.

## 2026-12-02 — M6 release candidate
- The full suite and all four game checks were re-run on the final tree, on the branch that goes up as the PR.
- Short screens: round 9 made the terminal sheet 72% of the screen height on any window 500px tall or less, so the prompt is in view on landscape phones. That applies to every terminal file. Screenshots of an ordinary file at 568×320, 844×390 and 1024×400 read fine and scroll.
- The release waits for the site owner's OK: merge, tag `v3.2.0`, deploy, then a check on the live site and a real phone. Rollback is redeploying `v3.1.0`.
