# M5 adversarial playtest: findings ledger

The loop ends after two rounds in a row with no new **qualifying** finding. Every finding ever raised stays here, including rejected ones, so later rounds can be deduped against it.

## What counts as a finding
- A crash, an uncaught exception, or a page error in the console.
- A softlock: an unwinnable state, or no way to reach max score from a state the player can reach.
- Wrong state, score, turn count or save/restore result.
- A violation of `openspec/changes/add-text-adventure/specs/text-adventure/spec.md` or of the binding amendments in `plans/10-text-adventure/world.md`.
- A parser failure on a reasonable phrasing of an action the game requires. For example, the game needs you to turn the mirror, and "rotate the mirror" fails.
- UI breakage: the layout, focus, keyboard isolation, deep link, lazy load, error boundary or autosave, on desktop, mobile or the terminal-only build.

## What doesn't count (log it as rejected)
- Features already declined: hint, undo, talk/ask, enter, quit/restart confirmation, varied dim warnings.
- A preference about prose style, unless the text is wrong about the game state or misleads about a puzzle.
- Two tabs overwriting each other's autosave (accepted as last-write-wins).

## Ledger
| # | Round | Source | Severity | Finding | Repro | Status |
|---|---|---|---|---|---|---|
