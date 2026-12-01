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
