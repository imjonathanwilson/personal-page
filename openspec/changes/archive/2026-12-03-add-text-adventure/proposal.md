# Change: Add "Lanternfall", an original parser text adventure

## Why
The `/projects` directory has four placeholder entries. A playable game is a better showcase than another description. It is a self-contained, testable piece of software that visitors can use right away.

## What Changes
- Add `personal-page-nextjs/lib/adventure/`, a pure-TypeScript text adventure engine:
  - a parser, verbs, world data, scoring and versioned saves
  - no React or DOM imports, enforced by an ESLint rule
- Add an original game world in the classic cave-crawl genre. The title, map, puzzles, creatures and prose are all original, and none of Colossal Cave Adventure's content or branding is reused.
- Add a Node CLI harness (`lib/adventure/cli.ts`) for interactive play and scripted transcripts.
- Add `AdventureConsole`, a client component with an input line and scrollback that runs inside the existing terminal panel.
- Add a `/projects/lanternfall` node to `fsTree`. Opening it starts the game, and the `/#play` deep link opens it directly.
- Add Vitest unit tests, `npm test`, and a CI step that runs them.
- Add Playwright specs for the game UI on the desktop and mobile projects.

## Impact
- Affected specs: `text-adventure` (new)
- Affected code:
  - `personal-page-nextjs/lib/adventure/**`
  - `app/components/Adventure/**`
  - `app/content/fsTree.ts`
  - `app/components/TerminalWindow/TerminalContent.tsx`
  - `app/components/InfoContent.tsx`
  - `eslint.config.mjs`, `package.json`
  - `.github/workflows/ci.yml`
  - `tests/e2e/**`
- No infrastructure changes. The game stays on the `/` route.
