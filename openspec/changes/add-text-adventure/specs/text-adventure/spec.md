## ADDED Requirements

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
