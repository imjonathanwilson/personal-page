Roadmap and milestone goals: `plans/10-text-adventure/roadmap.md`. A milestone is done once the orchestrator has verified it against the spec. The only user gate is M6 (merge, tag, deploy).

## M0. Spec and scaffolding
- [x] 0.1 Feature branch `feat/text-adventure`
- [x] 0.2 OpenSpec change validates with `--strict`
- [x] 0.3 `plans/10-text-adventure/roadmap.md` and `devlog/text-adventure.md`
- [x] 0.4 Vitest installed (versions checked against its docs), `npm test` script, sample test passes
- [x] 0.5 `npm test` step in `.github/workflows/ci.yml`
- [x] 0.6 ESLint rule bans react/next/DOM imports in `lib/adventure/**` (proven by a failing probe)
- [x] 0.7 Playwright baseline recorded (expected 81 passed / 19 skipped)
- [x] 0.8 Orchestrator verification against the spec, then post-mortem and local commit

## M1. Engine and 5-room vertical slice
- [x] 1.1 `state.ts`, seeded PRNG, `SAVE_VERSION`
- [x] 1.2 `parser.ts`: synonyms, direction abbreviations, "all", "it"
- [x] 1.3 `engine.ts` `step()` and core verbs (look, go, take, drop, inventory, examine, open, light, score, save, restore, quit, help)
- [x] 1.4 Five-room slice world with a light source and one treasure
- [x] 1.5 `cli.ts` REPL and `--script` mode
- [x] 1.6 Unit tests: parser, verbs, determinism, save round trip, slice walkthrough wins
- [x] 1.7 Orchestrator verification against the spec, then post-mortem and local commit

## M2. World design
- [x] 2.1 Three independent world designs and a judge (workflow)
- [x] 2.2 `plans/10-text-adventure/world.md`: map, puzzle dependency graph, score table, fuel budget
- [x] 2.3 Originality review against Colossal Cave Adventure
- [x] 2.4 Orchestrator verification against the spec, then post-mortem and local commit

## M3. World build
- [x] 3.0 Engine gaps first (world.md amendment 14): respawn and `deaths`, per-light `warnAt`, a helper API for world authors, and world verbs followed by an adjective and noun. Each gets tests and a mutation check.
- [x] 3.1 World data for every room, item, creature and message. The skeleton is generated from `plans/10-text-adventure/world-design.json`; agents add prose and hooks.
- [x] 3.2 Golden walkthrough reaches max score (Vitest and CLI)
- [x] 3.3 Graph lint, consumable-item test, fuel-margin test
- [x] 3.4 Orchestrator prose review
- [x] 3.5 Orchestrator verification against the spec, then post-mortem and local commit

## M4. Site integration
- [x] 4.1 `AdventureConsole` (scrollback, input, history, saves in localStorage)
- [x] 4.2 `fsTree` program node, `TerminalContent` branch, `InfoContent` listing
- [x] 4.3 `/#play` deep link; mobile layout
- [x] 4.3a Lazy-load the engine and world (dynamic import on first open), and wrap `AdventureConsole` in an error boundary so a game crash never takes down the 3D site
- [x] 4.4 Update the existing fsn icon-kind expectation
- [x] 4.5 Playwright specs (chromium and mobile; `NEXT_PUBLIC_FSN=0` build)
- [x] 4.6 Orchestrator verification against the spec, then post-mortem and local commit

## M4b. Manual (user request, 2026-12-01)
- [x] 4b.1 Manual content: pages of prose (no spoilers), ASCII art and 1-bit pixel-art plates; humanizer pass; accuracy check against the real game
- [x] 4b.2 Manual window: Motif/IRIX-style chrome matching fsn, draggable on desktop, full-screen on mobile, paged, dialog semantics with focus return; opened by a console button and the `manual` command (no turn)
- [x] 4b.3 Playwright (chromium, mobile, terminal-only build) and screenshot review

## M5. Adversarial playtest
- [x] 5.1 Playtest, verify and fix rounds (closed at the round-9 cap set on 2026-12-02; no round dry, 104 ledger rows, late rounds minor only)
- [x] 5.2 Findings and fixes table in the devlog
- [x] 5.3 Orchestrator verification against the spec (every scenario mapped to a test; partial ones closed), then post-mortem and local commit

## M6. Release
- [x] 6.1 Full suite green; screenshots
- [x] 6.2 Devlog and `plans/session-handoff.md` updated
- [x] 6.3 PR opened (not merged)
- [x] 6.4 With the user's OK: merge, tag `v3.2.0`, deploy, verify live
