# Design: Lanternfall

## Context
- The site is a Next.js 16 static export with a single `/` route.
- The terminal panel only displays text today and has no input.
- The game has to work in the 3D fsn build and in the terminal-only build (`NEXT_PUBLIC_FSN=0`), and on phones.

## Goals / Non-Goals
- **Goals:**
  - An original, complete, winnable game.
  - A deterministic, pure engine that tests can drive with transcripts.
  - Saves that survive reloads.
  - Easy to extract into its own repository later.
- **Non-Goals:**
  - Porting Colossal Cave Adventure.
  - Multiplayer or server-side state.
  - A dedicated route (deferred).
  - Sound.

## Decisions
- **Monorepo.** The engine lives in `personal-page-nextjs/lib/adventure/`, outside `app/`, so it never becomes a route. An ESLint `no-restricted-imports` rule bans `react`, `next/*` and DOM globals there.
- **Pure step function.** `step(state, input) => { state, output }`:
  - `GameState` is plain JSON.
  - Randomness comes from a seeded PRNG whose state lives inside `GameState`, so a given seed and input sequence always produce the same transcript.
- **Data-driven world.** Rooms, items, creatures and messages are typed data in `lib/adventure/world/`. Puzzle logic lives in small verb or room hooks that the data refers to by ID.
- **Saves.** `serialize(state)` adds `SAVE_VERSION`. `deserialize` rejects an unknown version or malformed input with a typed error and never throws to the UI. Only the UI touches `localStorage`, always inside try/catch.
- **Hosting.**
  - `fsTree` file nodes gain an optional `program` field. When it's `'adventure'`, `TerminalContent` renders `AdventureConsole` instead of the file body.
  - The `#play` hash opens that node and un-minimizes the terminal.
- **Keyboard isolation.**
  - Keystrokes go to the input element. The existing global Escape handler already ignores focused inputs.
  - The player quits with the `quit` command or the existing "cd ~" close button.
- **Testing.**
  - Vitest covers engine unit tests and the golden walkthrough.
  - Playwright covers the UI.
  - The CLI's transcript mode runs the same walkthrough file.
- **Contract change in M3:** `GameState` gained `pending` (a clarification question the next input may answer, such as "middle" after "Which do you mean...") and `lastCommand` (for `again`/`g`). Both are plain JSON, validated on restore, and the save version stays 1 because nothing has shipped. Once the game ships, any further state change must bump the save version. Browser autosaves are also keyed by world id and version (`lanternfall:v1:*`) and `restore` rejects a world-version mismatch, so after release any change to world data (rooms, items, exits, ids) must bump `worldVersion` too, or old autosaves may restore into an inconsistent world.

## Risks / Trade-offs
- **Softlocks in puzzle design.** Mitigated by a puzzle dependency graph in `plans/10-text-adventure/world.md`, a test for items consumed too early, and adversarial playtesting.
- **Adding a project node changes fsn layout and camera fit.** Covered by the existing fsn Playwright specs and by updating the icon-kind expectation.
- **Mobile keyboards cover the console.** The console scrolls to the input on focus, and Playwright checks it on the Pixel 7 project.

## Migration Plan
- This is an additive change.
- Before release, merge the feature branch, tag `v3.2.0` and deploy.
- To roll back, redeploy `v3.1.0`.

## Open Questions
- None blocking. The final title may change once the world design (M2) is done.
