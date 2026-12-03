# text-adventure Specification

## Purpose
TBD - created by archiving change add-text-adventure. Update Purpose after archive.
## Requirements
### Requirement: Deterministic game engine
The engine SHALL expose `createEngine(world)`, returning a pure `step(state, input)` function that gives back a new state, output lines and host effects without mutating its input. The engine SHALL have no React, Next.js, Node or DOM dependencies, and all randomness SHALL come from a seeded generator stored in the game state.

#### Scenario: Same inputs give same transcript
- **WHEN** two games are started with the same seed and fed the same command sequence
- **THEN** their output transcripts and final states are identical

#### Scenario: Engine stays framework-free
- **WHEN** a file under `lib/adventure/` imports `react`, `next`, or a DOM global
- **THEN** `npm run lint` fails

### Requirement: Command parser
The parser SHALL accept one- and two-word commands with synonyms and direction abbreviations, and SHALL answer unknown input with a helpful message without changing game state.

#### Scenario: Direction abbreviation
- **WHEN** the player types `n` in a room with a north exit
- **THEN** the player moves north and the new room is described

#### Scenario: Unknown verb
- **WHEN** the player types a word the game does not know
- **THEN** the game replies that it does not understand and the turn counter does not advance

### Requirement: Original winnable world
The game SHALL be an original work in the cave-adventure genre. Its title, rooms, items, creatures, puzzles, magic words and prose are not taken from Colossal Cave Adventure, and the game SHALL be winnable at maximum score.

#### Scenario: Golden walkthrough wins
- **WHEN** the golden walkthrough transcript is played from a new game
- **THEN** the game reports the maximum score and the winning ending

#### Scenario: World integrity
- **WHEN** the world data is loaded
- **THEN** every room is reachable from the start, every exit targets an existing room, and every referenced item or message ID exists

#### Scenario: Light budget
- **WHEN** the golden walkthrough is played
- **THEN** the lamp still has fuel left at the end, with at least a 25% margin over the walkthrough's turn count

### Requirement: Save and restore
The game SHALL let the player save and restore progress through a versioned save format, and SHALL reject incompatible or corrupt saves without crashing.

#### Scenario: Round trip
- **WHEN** the player saves partway through the walkthrough, restores, and finishes the walkthrough
- **THEN** the final state equals that of an uninterrupted run

#### Scenario: Corrupt save
- **WHEN** a stored save has an unknown version or malformed data
- **THEN** the game reports that the save cannot be loaded and continues the current game

### Requirement: Playable on the site
The game SHALL be listed as a project in the site content tree and SHALL be playable in the terminal panel on desktop and mobile, in both the 3D and terminal-only builds.

#### Scenario: Open from the project tree
- **WHEN** the user opens `/projects/lanternfall`
- **THEN** the terminal panel shows the game's opening text and an input line with focus

#### Scenario: Deep link
- **WHEN** the user visits `/#play`
- **THEN** the game opens and the terminal panel is not minimized

#### Scenario: Typing stays in the game
- **WHEN** the user types commands into the game input
- **THEN** no other site keyboard handler reacts to those keystrokes

#### Scenario: Leaving the game
- **WHEN** the user types `quit` or presses the close button
- **THEN** the terminal returns to its normal content and the game's progress is kept in the save slot

### Requirement: In-game manual
The site SHALL offer a Lanternfall manual in a movable window styled like the site's existing Motif/IRIX-era chrome. The manual SHALL cover the story, how to type commands, light and darkness, keepings and scoring, saving, and mapping, with ASCII art and 1-bit illustrations. It SHALL NOT reveal puzzle solutions. Opening, reading or closing the manual SHALL NOT cost a game turn.

#### Scenario: Open the manual from the game
- **WHEN** the player presses the Manual button in the game console or types `manual`
- **THEN** the manual window opens and no turn passes, on its cover page the first time and afterwards on the page the player last read (the Contents button reaches the cover)

#### Scenario: Read and close the manual
- **WHEN** the manual is open and the player pages through it and then closes it with its close button or Escape
- **THEN** the window closes, the game input has focus again, and no other site keyboard handler reacted to those keys

#### Scenario: Manual on a phone
- **WHEN** the manual is opened on a mobile-sized screen
- **THEN** it fills the screen without horizontal scrolling and every page can be read

### Requirement: Safe darkness for new players
The main world SHALL decide every move from a lit room into a dark room by one rule. The move SHALL be allowed when the player carries a lit light source with fuel. Otherwise the move SHALL be blocked, costing a turn and leaving the player where they are, exactly when a usable light can be had without entering the dark: an unlit light source with fuel is carried, a light source with fuel lies in the lit region the player can walk through (computed from the exits as built, honouring puzzle conditions) or in an open container there, or the lantern is carried or lies in that region and the vat room is in it too. In every other case the move SHALL be allowed, with the usual risk of a fall once in the dark, so no arrangement of the lights can strand the player. `take` of a light source lying in a dark room SHALL work by touch.

#### Scenario: Guarded descent with an unlit light
- **WHEN** the player carries the unlit storm lantern, which has fuel, and tries to go from Lantern Hall down into the Wick Stair
- **THEN** the game prints the light-guard message, the location is unchanged, and the turn counter advances

#### Scenario: Guarded descent with light
- **WHEN** the player carries the lit storm lantern and makes the same move
- **THEN** the player arrives in the Wick Stair

#### Scenario: A light to be had on the lit side keeps the guard shut
- **WHEN** the player stands at the start with the lantern lying in the Lodge, and tries to enter the dark
- **THEN** the game prints the light-guard message, because the lantern can be fetched without leaving the lit rooms

#### Scenario: A dead lantern is fetched or refilled, never a strand
- **WHEN** the player carries only a dead lantern and Lantern Hall (with the vat) is in the lit region
- **THEN** the dark stays shut until the lantern is filled; from a lit region without the vat the dark is open, at the risk of a fall

#### Scenario: A lantern left as the moth lure does not strand the player
- **WHEN** the lantern burns in the lit Moth Choir as the lure, the candle is dead, and the player stands in Lantern Hall
- **THEN** going down into the Wick Stair is allowed, because no usable light lies in the player's lit region

#### Scenario: A light left in the dark is found by touch
- **WHEN** the player dropped the lit lantern in the Chandlery, walked back to Lantern Hall, and the lantern burned out where it lay
- **THEN** the player can go east into the Chandlery, `take lantern` answers that they grope in the dark and find it, and they can carry it back to the vat

#### Scenario: Keepings stay home
- **WHEN** a keeping has scored in Lantern Hall and the player types `take` for it or `take all` there
- **THEN** it stays in the hall and the game says the keepings are home

#### Scenario: Natural phrasings of dropping
- **WHEN** the player types `put lantern down`, `put lantern on the floor` or `drop lantern on the ground`
- **THEN** the lantern is dropped, as with `drop lantern`

### Requirement: Soft death
A world MAY declare a respawn room. When it does, a fatal fall SHALL move the player there with their inventory, increase the death count by one, cost no points, and let the game continue. When a world declares no respawn room, a fatal fall SHALL end the game.

#### Scenario: Respawn in Lantern Hall
- **WHEN** the player in Lanternfall dies from a fall in the dark
- **THEN** the player wakes in Lantern Hall carrying the same items, `deaths` is one higher, and `ended` is still null

#### Scenario: Hard death without respawn
- **WHEN** the player in the slice world dies from a fall in the dark
- **THEN** the game ends with `ended` set to `died`

#### Scenario: A wall in the dark is not a step
- **WHEN** the player in the dark types a direction with no exit, or one a puzzle holds shut
- **THEN** the answer is "You can't go that way" or the puzzle's message, and no fall is rolled

### Requirement: Light warnings
Each light source SHALL warn at its own configured fuel levels (default 10) and SHALL go out at zero fuel.

#### Scenario: Storm lantern warnings
- **WHEN** the lit storm lantern's fuel falls to 60, then 25, then 10
- **THEN** a warning is printed at each of those levels

### Requirement: Fair wandering creature
The tallow rat SHALL stay within its five rooms, SHALL never take a light source or a treasure, SHALL never enter the treasure room, SHALL announce every theft, and SHALL leave stolen items in its nest, which stays reachable.

#### Scenario: Rat leaves light and treasures alone
- **WHEN** the player drops the storm lantern or a treasure in the rat's territory and waits many turns, for seeds 1 to 50
- **THEN** the item is never moved by the rat

#### Scenario: Stolen item recoverable
- **WHEN** the rat takes a dropped rope
- **THEN** the game says so and the rope can be picked up again in the rat's nest

