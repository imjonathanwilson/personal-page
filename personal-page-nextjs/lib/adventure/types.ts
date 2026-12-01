/**
 * Engine contract for Lanternfall. Written by the orchestrator. Change it only deliberately.
 *
 * Rules:
 * - GameState is plain JSON: no Map, Set, Date, undefined values or functions.
 *   Round-tripping it through JSON.stringify/parse must give a deep-equal value.
 * - The engine never mutates its input state. Every step returns a new state.
 * - All randomness comes from `state.rng`, a uint32 mulberry32 seed advanced
 *   only by the engine's random helper.
 * - The engine has no I/O. Saving and restoring are reported as `effects` that
 *   the host (UI or CLI) carries out.
 * - erasableSyntaxOnly is on, so use string-literal unions and `as const`, not enums.
 */

export type Direction =
  | 'north' | 'south' | 'east' | 'west'
  | 'northeast' | 'northwest' | 'southeast' | 'southwest'
  | 'up' | 'down' | 'in' | 'out'

export type RoomId = string
export type ItemId = string

/** Where an item is: a room id, 'inventory', 'nowhere' (not yet in play or destroyed), or `in:<itemId>` inside a container. */
export type ItemLocation = RoomId | 'inventory' | 'nowhere' | `in:${ItemId}`

export type GameEnding = 'won' | 'died' | 'quit'

export interface GameState {
  /** Must equal the world's id and version, so a save made for a different world or version is rejected. */
  worldId: string
  worldVersion: number
  /** mulberry32 state, uint32 */
  rng: number
  /** Turns taken. Meta commands and unparseable input do not advance it. */
  turns: number
  location: RoomId
  /** Item locations. Every item in the world has an entry. */
  items: Record<ItemId, ItemLocation>
  /** Puzzle and world flags. Owned by world hooks only: the engine never reads or writes them. */
  flags: Record<string, boolean | number | string>
  /** Container state by item id. A missing entry falls back to the ItemDef's container settings. */
  containers: Record<ItemId, { open: boolean; locked: boolean }>
  /** Items the player has taken or moved at least once, so `initialText` is no longer shown. */
  moved: ItemId[]
  /** true = always full room descriptions ("verbose"), false = brief on revisits. */
  verbose: boolean
  /** Rooms seen at least once, in first-visit order. Used for brief descriptions and scoring. */
  visited: RoomId[]
  /** Ids of score events already awarded, so none is counted twice. */
  awarded: string[]
  score: number
  /** Light source fuel in turns, keyed by item id, for items with `light.fuel`. */
  fuel: Record<ItemId, number>
  /** Light sources currently lit. */
  lit: ItemId[]
  /** Last noun the player referred to, for "it". */
  lastItem: ItemId | null
  /** The question the game last asked ("Which do you mean...?", "What do you want to unlock?"), or null. Cleared by any other input. */
  pending: PendingPrompt | null
  /** Raw text of the last command that parsed and was not a meta command, for "again". */
  lastCommand: string | null
  /** Fatal falls survived through the world's respawn room. */
  deaths: number
  ended: GameEnding | null
}

/**
 * An unanswered clarification. The player's next input, if it is not a complete command, is slotted
 * between `before` and `after` (normalised command words) and the result is parsed again.
 */
export interface PendingPrompt {
  /** The command as it was understood so far, for display and debugging. */
  raw: string
  before: string
  after: string
  /** For an ambiguous noun, the items the answer must pick from; null for a missing object. */
  candidates: ItemId[] | null
}

/** Parser output. Two-word commands fill only verb and direct. */
export interface ParsedCommand {
  verb: string
  /** Canonical item id, resolved against what is in scope. */
  direct?: ItemId
  /** True for "take all" / "drop all". */
  all?: boolean
  preposition?: 'in' | 'on' | 'with' | 'to' | 'at' | 'from' | 'under'
  indirect?: ItemId
  /** Present when verb === 'go'. */
  direction?: Direction
  /** For 'say': the words after the verb, lowercased, e.g. "say open sesame" gives "open sesame". */
  text?: string
  /** The player's original input, trimmed. */
  raw: string
}

/**
 * When a parse fails the engine prints `message` and does NOT advance turns
 * (unknown verb, unknown noun, an item not in scope, or an ambiguous noun:
 * "Which do you mean, the brass key or the iron key?").
 */
export type ParseResult =
  | { ok: true; command: ParsedCommand }
  | { ok: false; message: string; pending?: PendingPrompt }

export type Effect =
  | { kind: 'save'; data: string }
  | { kind: 'restore' }
  | { kind: 'quit' }
  | { kind: 'restart' }

export interface StepResult {
  state: GameState
  output: string[]
  effects: Effect[]
}

/** Context passed to world hooks. Hooks are pure: (state in) → (state out, output). */
export interface HookContext {
  state: GameState
  world: WorldDef
  command: ParsedCommand
  /** Deterministic random integer in [0, max) that advances the rng. Returns the new state with the value. */
  random(state: GameState, max: number): { state: GameState; value: number }
}

/**
 * A hook's result. `handled: true` means skip the default verb behaviour.
 * A hook that only adds output may return handled: false plus a state.
 */
export interface HookResult {
  state: GameState
  output: string[]
  handled: boolean
}

export type Hook = (context: HookContext) => HookResult | null

export interface ExitDef {
  to: RoomId
  /** Exit is only usable when this returns true. Pure function of state. */
  when?: (state: GameState) => boolean
  /** Printed when `when` is false. */
  blocked?: string
}

export interface RoomDef {
  id: RoomId
  name: string
  /** Full description, shown on the first visit, with `look`, or in verbose mode. */
  description: string | ((state: GameState) => string)
  /** Shown on later visits. Defaults to `name`. */
  brief?: string
  dark?: boolean
  exits: Partial<Record<Direction, RoomId | ExitDef>>
  /** Room-specific verb overrides, run before item hooks and defaults. */
  onCommand?: Hook
}

export interface ItemDef {
  id: ItemId
  /** Display name with article, e.g. "a brass lantern". */
  name: string
  /** Nouns the parser matches (lowercase), e.g. ['lantern', 'lamp']. */
  nouns: string[]
  /** Optional adjectives for disambiguation (lowercase), e.g. ['brass']. */
  adjectives?: string[]
  /** Text for `examine`. */
  description: string | ((state: GameState) => string)
  /** Line shown in the room description while the item lies there untouched. */
  initialText?: string
  /** Line shown in the room description once the item has been moved. Defaults to "There is <name> here." */
  roomText?: string
  location: ItemLocation
  portable?: boolean
  container?: { open?: boolean; openable?: boolean; locked?: boolean; keyId?: ItemId }
  /** warnAt: fuel levels that print a "growing dim" warning (default [10]). */
  light?: { fuel?: number; startsLit?: boolean; warnAt?: number[] }
  readable?: string
  /** Points awarded once, when the treasure is first in `world.treasureRoom`. */
  treasure?: { points: number }
  onCommand?: Hook
}

export interface ScoreEvent {
  id: string
  points: number
  /** Human description, for the score breakdown and docs. */
  description: string
}

export interface WorldDef {
  id: string
  version: number
  title: string
  /** Printed at the start of a new game, before the first room. */
  intro: string[]
  start: RoomId
  rooms: Record<RoomId, RoomDef>
  items: Record<ItemId, ItemDef>
  /** Room where treasures must be left to score. */
  treasureRoom: RoomId
  /** Non-treasure score events, awarded by hooks via the engine's award helper. */
  scoreEvents: ScoreEvent[]
  /** Win condition, checked after every turn. */
  isWon: (state: GameState) => boolean
  /** Printed when the game is won. */
  ending: string[]
  /**
   * When set, a fatal fall moves the player here with their inventory, prints `message`, adds 1 to
   * `deaths`, and the game continues. When unset, a fatal fall ends the game (ended = 'died').
   */
  respawn?: { room: RoomId; message: string[] }
  /** Runs after every turn that advances `turns` (creatures, timers, lamp warnings). */
  afterTurn?: Hook
  /** World-level verb overrides, run after room and item hooks and before the defaults. */
  onCommand?: Hook
  /**
   * Extra words this world adds, mapped to canonical verb names. A canonical name that is not
   * built in is a "world verb": the parser accepts it (with an optional object), hooks get first
   * refusal, and if none handles it the engine prints "Nothing happens." and a turn passes.
   * A word typed alone (e.g. a magic word) parses as that verb with no object.
   */
  vocabulary?: Record<string, string>
}

/** Public engine API. */
export interface Engine {
  world: WorldDef
  /** New game: intro plus the first room description. */
  start(seed: number): StepResult
  /** One command. Pure: never mutates `state`. */
  step(state: GameState, input: string): StepResult
  /** Serialize with SAVE_VERSION, worldId and worldVersion. */
  save(state: GameState): string
  /** Rejects a bad version, a world mismatch, malformed JSON or unknown ids, with a message instead of throwing. */
  restore(data: string): { ok: true; state: GameState; output: string[] } | { ok: false; message: string }
  /** Highest possible score: treasures plus score events. */
  maxScore(): number
}
