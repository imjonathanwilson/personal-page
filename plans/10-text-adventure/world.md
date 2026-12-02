# Lanternfall: world design (M2)

This is the binding spec for M3. `world-design.json` is the machine-readable form. Where it conflicts with the **Decisions and amendments** below, the amendments win.

How it was made: three independent designs (puzzle-first, place-first, systems-first) were checked by a script. A judge scored them; place-first won with 37, puzzle-first got 33 and systems-first 27. The judge then grafted ideas from the runners-up into the winner. A verifier checked the result for originality against Colossal Cave Adventure, using sources it looked up, and for softlocks. The orchestrator made the final calls below.

## Premise
You are the last apprentice of the Wickwrights, who kept the Great Lamp of Tallow Pass burning for travellers. Nine winters ago its chain broke and the Lamp fell. That day is called Lanternfall. To win, the player carries the Lamp's eleven keepings home from the caves beneath it and kindles it again.

Tone: warm, wry and quietly elegiac, with no gore. Dark places feel mysterious, not menacing.

## Decisions and amendments (orchestrator, binding)
1. **Title and id.** The title stays **Lanternfall**. The world id is `lanternfall`, version 1, and the site path stays `/projects/lanternfall`.
2. **Treasure scoring is permanent.** Points are awarded the first time a keeping lies in `lamp_hall` at the end of a turn, and are never taken back. Nothing can remove items from `lamp_hall`: `take` (and `take all`) refuses a scored keeping lying there (M5 round 3, amendment 21).
3. **Light guard (new players can't stumble into a fall).** Every exit from a lit room into a dark room is an `ExitDef` whose `when` requires a lit light source the player carries. If the player has none, it shows: "It's black as pitch beyond. You'd want a light before going on." A fall in the dark can then only happen after a light dies underground.
4. **Soft death (engine change in M3).** The world sets `respawn: { room: 'lamp_hall', message }`. A fatal fall moves the player to Lantern Hall with their inventory, increments `state.deaths`, costs no points and does not end the game. If `respawn` is absent, the slice fixture keeps hard death. Respawn message: "Hands you don't see catch you in the dark. You wake on the warm floor of Lantern Hall, the vat's tallow smell in your nose and everything you carried still with you."
5. **Per-light warnings (engine change).** `ItemDef.light.warnAt?: number[]`, default `[10]`, replaces the hard-coded `DIM_FUEL`. The storm lantern warns at `[60, 25, 10]` and the tallow candle at `[10]`.
6. **Refuel.** `fill lantern` in `lamp_hall` resets its fuel to 400, as often as the player likes. The ledger and a lantern warning line both point to the vat.
7. **Tallow rat.** It wanders only `dipping_hall`, `mould_room`, `drying_loft`, `rat_run` and `tallow_cellars`, never `lamp_hall`.
   - It takes a dropped item only if that item is portable, is not a light source, and is not a treasure. Taken items go to `rat_nest`, which is always reachable.
   - The player is always told, e.g. "A tallow rat darts out, seizes the rope and is gone toward the drying loft."
   - It uses `context.random` only.
8. **Light sources never go into containers.** `put <light> in <anything>` gets "The flame needs air." This prevents shutting the only light in the cabinet.
9. **Mirror.** It starts facing **south** and each `turn mirror` cycles south, west, north, east. Every turn prints the new facing. The Eye door opens when it faces east and stays open.
10. **HOMEWARD clue.**
    - `search hearth` reveals the key and also prints the carving: "THE LIGHT GOES HOMEWARD, HEARTH TO HEARTH".
    - The ledger and the ring-door inscription both echo the word.
    - The word is a world verb `homeward`. `say homeward` and bare `homeward` both work, but only at `far_shore`. Elsewhere you get "Your voice goes nowhere in particular."
11. **Shade.** She accepts only the storm lantern, and only when it's lit. An unlit lantern gets "She looks at the cold wick, then at you, kindly." The tallow candle is declined. She returns the lantern lit, in the same hook.
12. **Nouns.**
    - **Storm lantern:** nouns `lantern`, adjective `storm`. It does **not** answer to `lamp`.
    - **Lamps:** `lamp` is reserved for `great_lamp` (adjective `great`) and `shrine_lamp` (adjective `shrine`, in another room).
    - **Candles:** the tallow candle answers to `candle` / adj `tallow`. The founder's candle answers to `candle` and `founder` / adj `founders` (nouns and adjectives must already be in parser-normalised form, so no apostrophes). The walkthrough uses `take founder`.
    - **Glass:** `glass` for the hand-glass vs `shards` for the wreck. M3 must also check `sheet`, `bell` and `glass` for ambiguity.
13. **Win.** `kindle lamp` in `lamp_hall` with all eleven keepings scored awards `e_relight` (16) and sets the win flag; `isWon` reads that flag. If any keepings are missing, it says how many and costs one turn.
14. **Engine gaps for the first M3 pass.** Each gets tests and a mutation check before any world data is written:
    - items 4 and 5 above
    - a world-author helper API exported from `index.ts`: `moveItem`, `setFuel`, `isLit`, `locationOf`, `setFlag`, `getFlag`, `carriesLitLight`, `awardEvent`
    - an adjective plus noun after a world verb ("ring great bell"), confirmed by a parser test
15. **Prose budget.** Room descriptions are 2–4 sentences. Repeat visits use the room name only, unless verbose is on.
16. **Dead-light pass (M3 playtest softlock fix; refines amendment 3).** If the player carries at least one light source and every light they carry is dead, they may walk from a self-lit room into the dark, risking a fall (amendment 4 then respawns them). Lantern Hall is the exception and keeps the strict guard, because the vat there refills the lantern. A player carrying no light source at all is still always blocked. Without this, a lantern that burns out in the self-lit Moth Choir, whose exits all lead into the dark, strands the player for good.
17. **Respawn returns a dropped lit lantern.** If the player falls after leaving a lit lantern in a dark room, the respawn puts the lantern back in their hands. Otherwise they would wake in Lantern Hall with no light and no way to reach it. (M5 round 4: only a lantern lying in a dark room is returned; one left as the moth lure in the lit Moth Choir stays there, and amendment 20 lets the player go and fetch it.)
18. **Lit light left in the dark (M5 round 1; refines amendments 3 and 16).** An exit from a lit room into a dark room also opens when a lit light source lies in that dark room, even for a player who carries none (Lantern Hall included). A lantern dropped lit in the dark can never strand its owner on the lit side.
19. **Natural verbs (M5 round 1).** `wait` in the Ice Hall with a lit light carried melts the ice, like `melt`; `heat` and `warm` are `melt`; `aim`, `point` and `swivel` are `turn`; `push`, `pull` and `move` on the mirror turn it one step; `lift`, `move` and `push` on the hearthstone search it; `put` or `place` an item in, on or under the cradle, the cage or the lamp in Lantern Hall is the same as dropping it there; any other carried gift to the shade is declined.
20. **A light left in the dark never strands the player (M5 round 2; refines amendments 3, 16, 17 and 18).** An exit from a lit room into a dark room opens for a player who carries no lit light whenever any light source the player has handled (lit or burnt out) lies in a dark room, anywhere, not just the target room. This replaces amendment 18's "lit light in the target room" test, which missed a lantern left two or more rooms down and a lantern that burned out where it lay. A light source nobody has touched (the Chandlery candle in its starting place) does not open the guard, so a new player stays blocked. In a dark room, `take` of a light source lying there works by touch ("You grope in the dark and find ..."), so a dead lantern can be carried back to the vat. Every lit/dark boundary was checked: the lit rooms (Pass Road, Lodge, Cairn, Lantern Hall, Moth Choir, Silk Ledge, Hollow, Frost Window, Sunwell, Underlight) form no one-way edges between each other, a light dropped in a lit room can always be picked up again, and a light dropped in a dark room is either lit there or reachable by this rule, with amendment 17 returning the lantern after any fall. Light warnings ("growing dim", "flickers and dies") print only when the light is carried ("Your ...") or lies in the player's room ("The ...").
    (M5 round 4) The same holds for a light the player has moved and left in a lit room that can only be reached through the dark, such as the lantern left as the moth lure in the Moth Choir. Without this, a player in Lantern Hall with a burnt-out candle was stuck for good. A light lying in the lit region the player stands in (the lodge, Pass Road, Cairn, Lantern Hall) does not count: it can be picked up.
21. **Dropping on the floor, and keepings stay home (M5 round 3).** `put/drop/lay <item> down`, `put/drop <item> on|onto|in the floor|ground` all mean `drop <item>` (the Silk Ledge clue says to put a light on the floor). A word that names only a fixture in another room (the workbench's `bench`) is scenery when this room prints it; a word that names a portable item stays "can't see". Room text follows puzzle state at Near Landing (crank fitted), the Lens-Grinders' Shop, the Wreck of the Deep Lamp and Wickmaster's Rest. `take` of a scored keeping in Lantern Hall answers that it is home now.

22. **One light rule (M5 round 4b; supersedes the mechanics of amendments 16, 18 and 20, and of the round 4 lit-room extension of 20).** An exit from a lit room into a dark room is OPEN when the player carries a lit light with fuel. Otherwise it is BLOCKED (darkBeyond message) exactly when a usable light can be had without entering the dark: (a) an unlit light with fuel is carried; (b) a light with fuel lies in the walkable lit region, in the open or in an open container (every light is portable and nothing restricts taking one); or (c) the lantern is carried or lies in that region and Lantern Hall (the vat) is in it. In every other case the exit is OPEN, with the usual fall risk once in the dark. The walkable lit region is computed from the BUILT exits, honouring puzzle conditions on the current state, so the guard and the engine agree. Consequences: a dead candle plus a lantern left as the moth lure no longer strands a player in Lantern Hall (no usable light is in their region, so the dark is open); a player with only a dead lantern is held at the guard only while the vat is on this side. Amendment 17 (a fall returns a lantern lying in a dark room) stays as a convenience; a lantern lying in a lit room is never pulled back, and the new rule means the player is never stuck for want of it. The rule is checked exhaustively by lanternfall-light-invariant.test.ts (`npm run check:light`).
23. **The moths cover the hood only in the hollow; a fall needs a real step (M5 round 5).** (a) `take hood` is blocked by the moths only while the hood lies in `hollow` and no lit light lies on the Moth Choir floor. A hood carried out and dropped anywhere else is an ordinary item (before, it stayed smothered in every room and could be lost for good). (b) A fall in the dark (amendments 3 and 4) happens only on a step actually taken: typing a direction with no exit, or one a puzzle holds shut, takes no step and rolls no fall. (c) The tallow-vat hint at 25 fuel prints only for a lantern the player carries or that lies in their room, like the dimming lines. (d) (M5 round 5b) The hood obeys amendment 21 like every keeping: scored and lying in Lantern Hall, it stays home; `take hood` and `take all` there answer that it is home now (the hood's own rule in `takeHandler` used to run first and let it be carried out again; the score was permanent, so nothing was lost).
24. **The printed noun phrase can be typed back (M5 round 6).** (a) After the exact adjectives, the parser also accepts the words the game prints just before an item's noun in its own text ("a small brass key", "a tall ivory candle") or after "of" ("a crown of white metal"), and `lit`/`burning` for a lit light; "the middle one" names the one thing the adjective picks out. The word `of` is skipped ("coil of rope", "sheet of ice"). (b) `take X from|off|out of Y` takes X even when Y is only a fixture the room prints (the peg, the shelf); `remove X from Y` takes a portable X. (c) `turn|switch X on|off`, `light up X`, `blow|put X out` light and put out; `ignite|kindle` a light of your own lights it. (d) `climb|descend|ascend <scenery>` goes the one way up or down the room has (asks when it has both; the tied rope and the shaft are scenery). (e) `drop`, `throw`, `put` and `give` look first at what is carried, so `drop glass` is the hand-glass in hand. (f) A cold candle handed to the shade is not called a flame. (g) Far Shore, the ring-door and the sluice wheel follow puzzle state like the other fixtures (ledger #22).
25. **What the room prints is never denied, and never the wrong thing (M5 round 6b).** (a) Adjectives come from the thing's own text and the world's list. The room's text is read forwards only ("a woman of lamplight and patience" says what she is made of); the words before a noun there belong to whatever the room is printing, so "a soft green light" is the moths, not the lantern, and "a bowl of rough glass" is the bowl, not the hand-glass. The backwards scan stops at `of`. (b) A phrase the room or a thing in reach prints whole ("green light", "bar of light", "handle socket", "wet stone") is scenery: `x` says there is nothing special about it and any other verb says it is part of the scenery, even when its last word also names something portable. Parts a thing's own text names (the winch's socket, the rope's tag) are scenery the same way. (c) A reply that quotes a phrase quotes it as typed, including its `of`. (d) A particle before the thing (`take up the lantern`, `give away the rope`) or after it adds nothing, and `put X back` is `drop X`. (e) `carry` and `fetch` are `take` (the ledger and the dark message use them), `bring` is `give`, `name` is `say`; `light` and `flame` are nouns of the lantern and the candle, so `put a light on the floor of the choir` and `bring a flame to her` work (`her` is the shade). `light` alone with both in hand asks which.
26. **Turning the crank where the winch stands fits it; text follows state (M5 round 9).** (a) At the unfitted winch, `turn crank`, `turn crank in|on winch` and `turn winch with crank` are `put crank in winch` (they fit it and score); with the crank lying in the room the reply says it is not held; away from the winch it still says no square hole is near. (b) Once the shade's lamp burns, any carried gift (including a candle) is answered "She has given what she had to give"; the ring's examine text drops the frayed end once the rope is tied, like the Chain Gallery, and the hearthstone drops the proud stone once the key is found. (c) `lanternfall-text-state.test.ts` checks mechanically that no room description names an item that is not there, carries a concealment cue with nothing hidden, or keeps pre-puzzle wording on a fixture.

## Exit criteria carried into M3
- **Golden walkthrough:** `worlds/lanternfall/walkthrough.txt` (the 120 commands below, with `=` expectations at key beats) wins at 150/150.
- **World integrity:** a graph lint checks that every exit targets a room, every room is reachable, every item and location id resolves, and every lit→dark exit is light-guarded (amendment 3).
- **Fuel:** at least 1.25× the lit walkthrough turns (with the vat too).
- **Consumables:** no consumable item appears in any puzzle's `requires`.
- **Rat:** for seeds 1..50, a scripted run that drops each non-treasure portable in the rat's domain can always get the item back from `rat_nest`.
- **Keepings:** `npm run check:keepings` (sharded with `KEEPING_SHARD=k/n`) searches the real engine from every placement of every unscored keeping, and of the two gate items (crank, rope), and proves the placements closed under every verb, the rat and a fall in the dark. The default `npm test` runs a sample of it.
- **Prose:** the orchestrator reviews all of it.


## Intro
> LANTERNFALL
> Nine winters ago the Great Lamp of Tallow Pass went dark, and the pass road has been quiet ever since.
> You are the last apprentice of the Wickwrights. The old tales say the Lamp will burn again if its eleven keepings are carried home from the caves beneath it.
> You have a thick coat, a stubborn streak, and a lodge with a lantern in it. That will have to do. (Type HELP for commands.)

## Map (46 rooms; `*` = dark)
Start `pass_road`, treasure room `lamp_hall`.

| Room | Name | Region | Exits | Summary |
|---|---|---|---|---|
| `pass_road` | Windward Pass | Threshold | west→lodge, north→lamp_hall, east→cairn | Start. Snowy road; lodge west, cairn east, Lantern Hall north. |
| `lodge` | Wickwrights' Lodge | Threshold | east→pass_road | Storm lantern on a peg, ledger, carved hearthstone hiding the brass key. |
| `cairn` | Pilgrim's Cairn | Threshold | west→pass_road | Stone heap with one tin star left (treasure, an early point). |
| `lamp_hall` | Lantern Hall | Threshold | south→pass_road, down→wick_stair, east→chandlery | Treasure room. Empty Great Lamp, tallow vat (refuel), stairs down, chandlery east. Brightens as keepings return. |
| `chandlery`* | Chandlery | Threshold | west→lamp_hall | First dark room, dead-end storeroom: rope and spare candle. |
| `wick_stair`* | Wick Stair | Waxworks | up→lamp_hall, down→dipping_hall | Spiral stair, wicks hanging like roots. |
| `dipping_hall`* | Dipping Hall | Waxworks | up→wick_stair, east→mould_room, west→drying_loft, south→gallery, down→tallow_cellars | Waxworks hub: mould room east, drying loft west, gallery south, cellars down. |
| `mould_room`* | Mould Room | Waxworks | west→dipping_hall | Lens-moulds and a locked iron cabinet holding the ferry crank. |
| `drying_loft`* | Drying Loft | Waxworks | east→dipping_hall, south→rat_run | Drying wicks; paw-prints in the dust lead south. |
| `rat_run`* | Rat Run | Waxworks | north→drying_loft, east→rat_nest | Gnawed tunnel smelling of old tallow. |
| `rat_nest`* | Tallow-Rat Nest | Waxworks | west→rat_run | Shiny hoard; the founder's candle (treasure). |
| `gallery`* | Lampwrights' Gallery | Waxworks | north→dipping_hall, west→moth_stair, east→bell_stair, south→sun_stair, northwest→archive | A hundred unlit lamps; crossroads to moths, bells, sun and archive. |
| `archive`* | Wickmasters' Archive | Waxworks | southeast→gallery | Pigeonholes of papers; lore on the eleven keepings (optional). |
| `moth_stair`* | Moth Stair | Moth Choir | east→gallery, west→moth_choir | Descending passage; green light and a hum ahead. |
| `moth_choir` | Moth Choir | Moth Choir | east→moth_stair, north→silk_ledge, south→hollow, up→rime_stair | Self-lit cavern of glim-moths. A lit light left on the floor draws the moths from the hollow. |
| `silk_ledge` | Silk Ledge | Moth Choir | south→moth_choir | Moth-looms; graffiti clues the light-on-the-floor lure. |
| `hollow` | Larval Hollow | Moth Choir | north→moth_choir | Warm nursery; the moth-silk hood is smothered in moths until they are lured away. |
| `rime_stair`* | Rime Stair | Rime Caves | down→moth_choir, north→rime_gallery | Frosted steps, cold draught. |
| `rime_gallery`* | Rime Gallery | Rime Caves | south→rime_stair, east→ice_hall, west→icicle_hall | Frost-furred crossing: ice hall east, icicle hall west. |
| `ice_hall`* | Ice Hall | Rime Caves | west→rime_gallery | Frozen pool with the Rime Crown inside; melt the ice with a lit lantern. |
| `icicle_hall`* | Hall of Icicles | Rime Caves | east→rime_gallery, up→frost_window | Chiming icicles; stair up to a window. |
| `frost_window` | Frost Window | Rime Caves | down→icicle_hall | Daylit slit over the pass and the empty bracket; a quiet beat and a lit refuge. |
| `sun_stair`* | Sun Stair | Sunwell | north→gallery, down→sunwell | Stair toward a warm white glow. |
| `sunwell` | The Sunwell | Sunwell | up→sun_stair, east→eye_corridor, west→grinders_shop | Daylight shaft and the swivel bronze mirror; shop west, eye corridor east. |
| `grinders_shop`* | Lens-Grinders' Shop | Sunwell | east→sunwell | Workbench engraved with the aiming rule; amber pane under a dust sheet. |
| `eye_corridor`* | Corridor of the Eye | Sunwell | west→sunwell, east→lens_vault [p_mirror] | Passage ending at a door with a blank glass eye that wakes to sunlight. |
| `lens_vault`* | Lens Vault | Sunwell | west→eye_corridor | Prism chamber with the sunstone prism. |
| `tallow_cellars`* | Tallow Cellars | Tallowmere | up→dipping_hall, south→north_landing, west→cistern | Vaulted cellars sloping to the water; cistern west, landing south. |
| `cistern`* | Rain Cistern | Tallowmere | east→tallow_cellars | Echoing tank room; painted gauge says the Mere falls when the sluice is drawn. |
| `north_landing`* | Near Landing | Tallowmere | north→tallow_cellars, east→sluice_house, west→shingle, south→ferry [p_ferry], down→drowned_gallery [p_sluice] | Stone stage on the black Mere; ferry winch lacking its handle; sign; drowned steps down. |
| `sluice_house`* | Sluice House | Tallowmere | west→north_landing | Iron wheel that draws down the Mere's upper level, once. |
| `shingle`* | Pebble Shingle | Tallowmere | east→north_landing | Quiet beach, half-sunk punt, hint about the depth. |
| `ferry`* | On the Chain-Ferry | Tallowmere | north→north_landing, south→far_shore | Flat ferry gliding along a chain over black water. |
| `far_shore`* | Far Shore | Tallowmere | north→ferry, east→underlight [p_homeward], south→chain_gallery | Landing beneath the ring-door; say HOMEWARD. Path south to the Chainfall. |
| `underlight` | The Underlight | Tallowmere | west→far_shore | Self-lit chamber holding the Underlight Ember (15 points); a lit refuge. |
| `drowned_gallery`* | Drowned Gallery | Tallowmere | up→north_landing, south→drowned_chapel | Silted gallery uncovered by the drain. |
| `drowned_chapel`* | Drowned Chapel | Tallowmere | north→drowned_gallery | Lamplighters' chapel with the silver hand-glass. |
| `chain_gallery`* | Chain Gallery | Chainfall | north→far_shore, east→cenotaph, down→shaft_mid [p_rope] | Rim of the great shaft, an iron ring with a frayed rope end; cenotaph east. |
| `cenotaph`* | Wickmaster's Rest | Chainfall | west→chain_gallery | Memorial alcove, the Wickmaster's shade and an empty shrine bracket. |
| `shaft_mid`* | The Chainfall | Chainfall | up→chain_gallery, down→shaft_foot | Hanging halfway down the shaft beside giant chain links. |
| `shaft_foot`* | Foot of the Fall | Chainfall | up→shaft_mid, east→wreck_hall | Debris and glittering glass where the Deep Lamp landed. |
| `wreck_hall`* | Wreck of the Deep Lamp | Chainfall | west→shaft_foot | Shattered lamp-cage; the Last Link is buried in the shards. |
| `bell_stair`* | Bell Stair | Bell Vaults | west→gallery, east→bell_vault | Short stair, a hum in the stone. |
| `bell_vault`* | Bell Vault | Bell Vaults | west→bell_stair, north→listening_gallery, up→bell_niche [p_bells] | Three bells: great, middle, small. Right order opens the hatch up. |
| `listening_gallery`* | Listening Gallery | Bell Vaults | south→bell_vault | Whispering gallery with the Hours of the Wick plaque (ringing order). |
| `bell_niche`* | Bell Niche | Bell Vaults | down→bell_vault | Hidden cubby with the silver tuning bell. |

## Items (38)
| Item | Name | Location | Points | Consumable | Notes |
|---|---|---|---|---|---|
| `lantern` | storm lantern | `lodge` |  |  | Light, 400 fuel, refilled by fill lantern at the tallow vat. Hook warnings at 60 and 25 plus the engine's 10. |
| `brass_key` | brass key | `nowhere` |  |  | Revealed in the lodge by search hearth. Opens the Mould Room cabinet. |
| `ledger` | Wickwrights' ledger | `lodge` |  |  | Readable hints: key under the hearthstone, top up at the vat, a lamp's patience melts the Rime, the shade wants a flame, a rat covets the founder's candle. |
| `hearth` | hearthstone | `lodge` |  |  | Carved THE LIGHT GOES HOMEWARD, HEARTH TO HEARTH; one stone is loose. |
| `tin_star` | tin star | `cairn` | 5 |  | Treasure. |
| `great_lamp` | Great Lamp | `lamp_hall` |  |  | kindle lamp wins once all eleven keepings have scored; otherwise it reports how many are missing. |
| `tallow_vat` | tallow vat | `lamp_hall` |  |  | fill lantern resets fuel to full. Inexhaustible. |
| `rope` | coil of rope | `chandlery` |  |  | Tagged SHAFT. tie rope at the iron ring fixes it in place, usable both ways. |
| `tallow_candle` | tallow candle | `chandlery` |  | yes | Spare light, 40 fuel. Not needed for any puzzle. |
| `cabinet` | iron cabinet | `mould_room` |  |  | Lockable container, brass key. |
| `crank` | iron crank | `in:cabinet` |  |  | Square-ended handle for the ferry winch. Becomes a fixture when fitted. |
| `founder_candle` | founder's candle | `rat_nest` | 8 |  | Treasure. Synonym founder. Will not take a flame. |
| `bell_great` | great bell | `bell_vault` |  |  | ring great bell. |
| `bell_middle` | middle bell | `bell_vault` |  |  | ring middle bell. |
| `bell_small` | small bell | `bell_vault` |  |  | ring small bell. Wrong order resets harmlessly. |
| `plaque` | bronze plaque | `listening_gallery` |  |  | Hours of the Wick: great calls the lamps lit, middle bids them keep, small sends them home. |
| `tuning_bell` | silver tuning bell | `bell_niche` | 10 |  | Treasure. |
| `dust_sheet` | dust sheet | `grinders_shop` |  |  | move sheet reveals the amber pane. |
| `bench` | workbench | `grinders_shop` |  |  | Engraving: The Eye sits at the east end of the walk. Set the glass to face it and the Eye will wake. |
| `amber_pane` | amber pane | `nowhere` | 10 |  | Treasure, revealed under the sheet. |
| `mirror` | bronze mirror | `sunwell` |  |  | Fixed swivel mirror. turn mirror cycles south, west, north, east, each printing where the beam lands. East opens the Eye door permanently. |
| `prism` | sunstone prism | `lens_vault` | 12 |  | Treasure. |
| `silk_hood` | moth-silk hood | `hollow` | 8 |  | Treasure. Take is blocked while moths cover it; allowed when a lit light lies on the Moth Choir floor. |
| `graffiti` | glow-graffiti | `silk_ledge` |  |  | Moths keep no counsel but they keep company. A light on the floor draws them all. |
| `ice_sheet` | sheet of ice | `ice_hall` |  |  | melt ice with the lit lantern carried frees the crown. |
| `rime_crown` | rime crown | `nowhere` | 10 |  | Treasure, revealed when the ice melts. |
| `sign` | ferry sign | `north_landing` |  |  | Winch wants its handle (iron, square-ended) kept in the Mould Room cabinet; steps below drowned while the Mere stands high; the sluice east holds it. |
| `winch` | ferry winch | `north_landing` |  |  | put crank in winch runs the ferry. |
| `wheel` | sluice wheel | `sluice_house` |  |  | turn wheel drains the upper Mere at once, once; harmless. |
| `hand_glass` | silver hand-glass | `drowned_chapel` | 10 |  | Treasure. Named glass; does not clash with the fixed bronze mirror. |
| `ring_door` | ring-door | `far_shore` |  |  | Inscription: Name the way the light goes. |
| `iron_ring` | iron ring | `chain_gallery` |  |  | Frayed rope end shows something once hung here. tie rope opens the descent. |
| `shade` | Wickmaster's shade | `cenotaph` |  |  | give lantern to shade (lit): she lights the shrine lamp, the lantern returns to the player still lit, and she gives the signet. |
| `shrine_lamp` | shrine lamp | `cenotaph` |  |  | Plaque: A flame kept is a promise kept. |
| `signet` | Wickmaster's signet | `nowhere` | 12 |  | Treasure, created by the shade scene. |
| `shards` | glass shards | `wreck_hall` |  |  | search shards reveals the Last Link. |
| `last_link` | last link | `nowhere` | 12 |  | Treasure. |
| `ember` | Underlight ember | `underlight` | 15 |  | Treasure. Not a fuel light, so it cannot be used up. |

## Puzzles
| Puzzle | What | Clue | Requires | Unlocks | Irreversible |
|---|---|---|---|---|---|
| `p_light` | Take and light the storm lantern. | The lantern hangs in the lodge next to the start, and the first dark room is off the hall. | lantern | wick_stair |  |
| `p_refuel` | fill lantern at the tallow vat. | Vat text: wax still soft enough to pour; ledger mentions topping up; hook warnings at 60, 25 and 10. | p_light, tallow_vat | lantern |  |
| `p_key` | search hearth for the brass key under the loose stone. | Hearth: one stone sits proud; ledger says apprentices hid the cabinet key under it. | hearth | brass_key |  |
| `p_cabinet` | Unlock and open the Mould Room cabinet for the crank. | Locked cabinet with a brass-sized keyhole; the ferry sign names it as the crank's home. | p_key, p_light | crank |  |
| `p_ferry` | put crank in winch at Near Landing; the ferry then runs both ways. | Sign: winch wants an iron square-ended handle from the Mould Room cabinet. | p_cabinet | ferry, far_shore | yes |
| `p_homeward` | say homeward at the ring-door. | Hearthstone carving and the ring-door inscription Name the way the light goes. | p_ferry, hearth | underlight, ember |  |
| `p_mirror` | turn mirror three times to face east and open the Eye door. | Workbench engraving, the blank glass eye in the corridor, and each facing prints where the beam falls. | p_light, mirror | lens_vault, prism |  |
| `p_pane` | move sheet in the grinders' shop to find the amber pane. | A sheet-draped lump shaped like a lens-frame; the archive says amber was the first pane. | p_light, dust_sheet | amber_pane |  |
| `p_bells` | Ring great, middle, small bells in order to open the hatch to the niche. | Listening Gallery plaque: great calls the lamps lit, middle bids them keep, small sends them home. | p_light, plaque | bell_niche, tuning_bell |  |
| `p_moths` | Leave the lit lantern on the Moth Choir floor so the moths leave the hollow, then take the hood. | Silk Ledge graffiti; the hollow description shows the hood smothered in moths. | p_light, graffiti | silk_hood |  |
| `p_ice` | melt ice with the lit lantern carried. | Crown glimpsed in the pool; ledger says a lamp's patience melts the Rime. | p_light, ice_sheet | rime_crown |  |
| `p_nest` | Follow the paw-prints through the Rat Run and take the founder's candle. | Dust prints lead south from the drying loft; ledger complains of a rat after the founder's candle. | p_light | founder_candle |  |
| `p_sluice` | turn wheel to draw down the Mere at once and open the drowned steps. | Sign mentions drowned steps and the sluice; cistern gauge; the landing shows a glint under the water. | p_light, wheel | drowned_gallery, drowned_chapel, hand_glass | yes |
| `p_rope` | tie rope to the iron ring to climb into the Chainfall. | Frayed rope end on the ring; the rope is tagged SHAFT; the shaft is too deep to climb unaided. | rope, iron_ring, p_ferry | shaft_mid, shaft_foot, wreck_hall |  |
| `p_shards` | search shards in the wreck for the Last Link. | Wreck text mentions a gleam of gold in the glass; the archive says the last link was never found. | p_rope, shards | last_link |  |
| `p_shade` | give lantern to shade; she lights the shrine lamp, returns the lit lantern, and gives the signet. | Empty shrine bracket, plaque A flame kept is a promise kept, shade's cupped hands, ledger note. | p_light, p_ferry, shade | signet |  |
| `p_kindle` | Drop all eleven keepings in Lantern Hall and kindle lamp. | Hall text counts keepings still missing; the archive lists all eleven. | p_nest, p_bells, p_pane, p_mirror, p_moths, p_ice, p_sluice, p_homeward, p_shade, p_shards, great_lamp, tin_star | great_lamp |  |

## Scoring (max 150 = treasures 112 + events 38)
| Event | Points | Description |
|---|---|---|
| `e_light` | 2 | First lighting of the storm lantern. |
| `e_ferry` | 5 | Fitting the crank so the chain-ferry runs. |
| `e_mirror` | 5 | Aiming the sunwell mirror east so the Eye door opens. |
| `e_sluice` | 5 | Turning the sluice wheel to draw down the Mere. |
| `e_homeward` | 5 | Speaking HOMEWARD at the ring-door. |
| `e_relight` | 16 | Kindling the Great Lamp with all eleven keepings home (win). |

## Light
- `lantern`: fuel 400, warnings at [60, 25, 10]
- `tallow_candle`: fuel 40, warnings at [10]
- Refuel: The tallow vat in Lantern Hall (the treasure room): fill lantern resets fuel to 400, unlimited. The ledger points to it, and every deposit trip passes it. Independently, 400 fuel is at least 3x the 118 lit walkthrough turns (354). A tallow candle is a spare, and Moth Choir, Silk Ledge, Hollow, Sunwell, Frost Window and Underlight are self-lit refuges.
- Light is first lit at walkthrough step 2, and the first point comes at step 2.

## Creatures
- `glim_moths` (random): Luminous moths fixed in the Moth Choir, Silk Ledge and Hollow. Harmless. afterTurn prints a random flutter line when the player is present. They crowd the hood unless a lit light lies on the Choir floor. No pathing.
- `tallow_rat` (random): Wanders dipping_hall, mould_room, drying_loft, rat_run, tallow_cellars by seeded random moves in afterTurn. A dropped item in its room has a one-in-three chance per turn of being dragged to the nest. It never touches carried items and never enters Lantern Hall or beyond, so deposits are safe. Stolen items are recoverable in the nest.
- `wickmaster_shade`: Stationary and gentle. Responds only to give lantern to shade or a lit candle. No threat, no randomness.

(Amendment 7 overrides the rat's rules.)

## Death policy (as designed; amendment 4 overrides)
No creature, trap or puzzle can kill. The only death is the engine's dark-fall: a move in a dark room without light has a 1-in-4 chance of a fall. It is kept very unlikely by 400 fuel, vat refuel, a spare candle, hook warnings at 60, 25 and 10, and several self-lit refuge rooms. Hard death ends the run and restart or restore is one command, which is acceptable because the optimal route is about 120 commands. The preferred optional engine addition is respawn in Lantern Hall keeping inventory.

## Engine gaps (as designed; amendment 14 is the binding list)
- small: Per-light warning thresholds beyond the engine's single 10-fuel warning. The 60 and 25 warnings are done with an afterTurn hook, so no engine change is needed, though native support would be cleaner.
- small: Hooks must set an item's fuel to full (vat refill) and move items between rooms, inventory and nowhere (search reveals, shade gift, rat theft). Refuel and all hidden-item reveals depend on mutable state from onCommand and afterTurn hooks.
- small: State-dependent room descriptions (hall brightens, hollow shows moths or none). Environmental feedback; can be done with description hooks or dynamic look text.
- small: World verbs ring, melt, tie, kindle, move and the lone word HOMEWARD, with multi-word noun resolution on fixed items. Covered by vocabulary and onCommand, but noun resolution for commands like ring great bell should be confirmed.
- medium: Soft death: respawn in Lantern Hall keeping inventory. Optional polish for phone sessions. The design is complete without it.

## Golden walkthrough (120 commands)
```
w
take lantern
light lantern
search hearth
take key
e
e
take star
w
n
e
take rope
w
d
d
e
unlock cabinet with key
open cabinet
take crank
w
w
s
e
take founder
w
n
e
s
e
e
ring great bell
ring middle bell
ring small bell
u
take tuning bell
d
w
w
s
d
w
move sheet
take pane
e
turn mirror
turn mirror
turn mirror
e
e
take prism
w
w
u
n
w
w
drop lantern
s
take hood
n
take lantern
u
n
e
melt ice
take crown
w
s
d
e
e
n
u
u
drop all
fill lantern
take lantern
take rope
take crank
d
d
d
s
put crank in winch
e
turn wheel
w
d
s
take glass
n
u
s
s
say homeward
e
take ember
w
s
tie rope
e
give lantern to shade
w
d
d
e
search shards
take link
w
u
u
n
n
n
n
u
u
u
drop all
kindle lamp
```

## Prose samples (release quality; set the voice)
**pass_road**: Windward Pass. Snow slides sideways across the road in long dry hisses, and the sky is the colour of an old pewter plate. North, the mountain opens its mouth, and above it an empty iron bracket still points at the road where a great lamp once told travellers they were nearly home. A lodge squats to the west with its chimney faintly warm, and a heap of stones stands east of the track.

**lamp_hall**: Lantern Hall. The mountain hollows into a round hall the size of a village green, its floor worn smooth by a thousand lamplighters' boots. Above a stone cradle hangs the Great Lamp, a cage of dark iron with every pane gone, and beneath it a tallow vat still holds the soft wax of better years. Snow-light leaks in from the south, stairs lead down, and a low doorway opens east.

**moth_choir**: Moth Choir. The ceiling is alive: ten thousand glim-moths cling to it in drifts, and their wings beat a soft green light that moves across the walls like slow weather. The air hums, not quite a sound, more the memory of one. Passages lead north to a ledge of looms, south into a hollow, east to the stair, and a cold draught slides down from above.

**sunwell**: The Sunwell. A shaft as wide as a well-house climbs through the rock, and one column of daylight stands in it like a pillar of white wood. At its foot a bronze mirror waits on a swivel-post, the floor around it scuffed into a ring by generations of careful aiming. Doorways open east and west, and the stair climbs back up.

**cenotaph**: Wickmaster's Rest. A stone bench and an empty lamp-bracket face a wall where a name has been chiselled and never finished. Beside the bench stands a woman made of no more than lamplight and patience, hands cupped around nothing, waiting like someone whose guest is only slightly late. The passage leads west.

**underlight**: The Underlight. A plinth of black stone, a bowl of rough glass, and in the bowl an ember that has never learned to go out, pulsing slow as a sleeper's breath. The chamber is warm, and smells faintly of toast and of home. The ring-door stands open to the west.

## Designer notes
Based on the atmosphere design. The safe place is the dead lamp itself, and deposits visibly relight the hall, so the win is a restoration ritual (kindle lamp) rather than a score cap. Grafts applied: hook-driven 60 and 25 fuel warnings and self-lit refuge rooms (systems), an immediate one-time sluice drain instead of a timer, and lantern fuel raised to 400 so the 3x rule holds on top of the vat refuel (puzzle). Fixed from the original: the ambiguous 'take candle' is now 'take founder', and the two-turn drain race is removed. 46 rooms, 11 treasures (5+8+10+10+12+8+10+10+15+12+12 = 112) plus events (2+5+5+5+5+16 = 38) = 150. Walkthrough is 120 commands, lantern lit at index 2 (first point, e_light), first dark room (chandlery) at index 15 on the route, lit portion 118 turns against 400 fuel and a vat refill at index 75. The walkthrough never drops anything in the rat's domain, so it stays deterministic. No item needed later is consumable; the two irreversible events (ferry crank, sluice) only open things. No maze, all exits two-way.
