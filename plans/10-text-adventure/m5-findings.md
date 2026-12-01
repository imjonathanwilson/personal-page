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
| 1 | 1 | blind-player | major | Ice Hall: the clue says to carry a flame and wait, but WAIT never melts the ice; only the unclued verb MELT works (heat and put-on also fail). | seed 107: w, take lantern, e, n, light lantern, d, d, s, w, w, u, n, e, wait x6 (ice stays frozen); `melt ice` works. Engine test: `lanternfall-round1.test.ts` | Fixed: wait with a lit light melts it; heat and warm are melt (amendment 19) |
| 2 | 1 | blind-player | major | The keepings only reach the Great Lamp via DROP; `put X in/under cradle or cage` fails ("scenery" / "can't put things there"), and `place` is an unknown verb. | seed 2: w, take lantern, e, n, `put lantern in cradle` -> "The cradle is just part of the scenery." | Fixed: cradle is a lamp noun, place and lay are put, put onto the lamp equals drop (amendment 19) |
| 3 | 1 | blind-player | minor | `give ember to woman` answers "Nobody here seems interested." although she is present and waiting for a flame. | seed 2, carry ember at Wickmaster's Rest (lit): `give ember to woman` | Fixed: any other carried gift gets a plain decline (amendment 11 unchanged: only the lit lantern is accepted) |
| 4 | 1 | blind-player | minor | After the signet is given, `x woman` still says she waits for a flame; Chain Gallery still says a frayed end of rope after the player tied their own rope. | seed 2: give lantern to wickmaster, `x woman`; tie rope to ring, `look` | Fixed: state-dependent shade description and Chain Gallery variant |
| 5 | 1 | blind-player | minor | Nouns missing for the words the game prints: `read engraving`/`read letters` at the workbench and hearthstone, `x amber glass`/`x glass` for the pane. | seed 2: Lens-Grinders' Shop, lit lantern: `read engraving` -> nothing special | Fixed: nouns engraving, letters (bench, hearthstone), glass (pane) |
| 6 | 1 | blind-player | minor | `aim`/`point mirror east` unknown words; `push`/`pull`/`move mirror` and `lift`/`move hearthstone` give "Nothing happens". | seed 2: Sunwell `aim mirror east`; lodge `lift hearthstone` | Fixed: aim, point, swivel are turn; push, pull, move turn the mirror one step; lift, move, push on the hearthstone search it. `turn mirror toward the corridor` stays unsupported (the compass word is required, and the bench engraving says so) |
| 7 | 1 | systems-breaker | major | Softlock: leaving the lit lantern in a dark room and stepping into an adjacent lit room (Lantern Hall, Sunwell, Moth Choir...) with no light strands the player, since every exit back into the dark is light-guarded and no fall can rescue them. | seed 2: w, take lantern, light lantern, e, n, e, drop lantern, w, e (blocked), d (blocked) | Fixed: amendment 18, exits into a dark room open when a lit light lies in it. Unit tests cover Chandlery, Wick Stair and Sunwell cases |
| 8 | 1 | systems-breaker | minor | Intro says "You have a thick coat" but inventory is empty and the coat cannot be examined or taken outside the lodge. | seed 1: i; x coat | Rejected: scene-setting flavour about what the apprentice wears, not a game object and not misleading about any puzzle (prose preference) |
| 9 | 1 | ui-tester | minor | Closing or quitting the game leaves #play in the URL, so a reload reopens it. | Playwright: goto /#play, click terminal-file-close, reload | Fixed: usePlayDeepLink clears the hash with replaceState when the game closes. Tests: adventure.spec.ts (close and quit) |
| 10 | 1 | orchestrator | minor | Mobile spec gap: no test opens the game by tapping through /projects on the mobile project. | n/a | Done: adventure.spec.ts mobile tap test; gesture helpers moved to tests/e2e/fsnGestures.ts and shared with fsn.spec.ts |
| 11 | 1 | orchestrator | minor | Input should stay visible above a soft keyboard. | n/a | Done: GameConsole scrolls the input into view (block nearest) on focus and on visualViewport resize, listeners cleaned up. Test in adventure.spec.ts |
