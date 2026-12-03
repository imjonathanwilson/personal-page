import { readFileSync } from 'node:fs'
import { createEngine, moveItem, parseTranscript, setFlag, setFuel } from '../index.ts'
import type { Direction, Engine, GameState, StepResult, TranscriptStep } from '../index.ts'
import { lanternfallWorld } from '../worlds/lanternfall/index.ts'
import { ROOM_SPECS } from '../worlds/lanternfall/data.ts'
import type { RoomSpec } from '../worlds/lanternfall/data.ts'

export const WALKTHROUGH_PATH = new URL('../worlds/lanternfall/walkthrough.txt', import.meta.url)
export const WALKTHROUGH_STEPS: TranscriptStep[] = parseTranscript(readFileSync(WALKTHROUGH_PATH, 'utf8'))
export const WALKTHROUGH_COMMANDS: string[] = WALKTHROUGH_STEPS.map((step) => step.command)

export function newLanternfall(): Engine {
  return createEngine(lanternfallWorld)
}

export function roomSpec(roomId: string): RoomSpec {
  const spec = ROOM_SPECS.find((candidate) => candidate.id === roomId)
  if (!spec) throw new Error(`no room spec ${roomId}`)
  return spec
}

/** Put the player in a room without playing there (plain state edit). */
export function teleport(state: GameState, roomId: string): GameState {
  return { ...state, location: roomId }
}

/** The walkthrough's first leg: light the candle in the Chandlery, then leave the lit lantern on the Moth Choir floor as a lure. */
export const MOTH_LURE_ROUTE = [
  'w', 'take lantern', 'light lantern', 'e', 'n', 'e', 'take candle', 'w', 'd', 'd', 's', 'w', 'w', 'light candle', 'drop lantern',
]

/** Carry a light source, lit, with the given fuel. */
export function withLight(state: GameState, itemId: string, fuel: number): GameState {
  const carried = moveItem(state, itemId, 'inventory')
  return setFuel({ ...carried, lit: carried.lit.includes(itemId) ? carried.lit : [...carried.lit, itemId] }, itemId, fuel)
}

/** Carry the storm lantern, lit, with full fuel. */
export function withLitLantern(state: GameState): GameState {
  return withLight(state, 'lantern', 400)
}

/** Mark a puzzle solved without playing it. */
export function solve(state: GameState, puzzleId: string): GameState {
  return setFlag(state, `puzzle:${puzzleId}`, true)
}

/** A fresh game for `seed`, with the player standing in `roomId` and nothing else changed. */
export function startAt(engine: Engine, roomId: string, seed = 1): GameState {
  return teleport(engine.start(seed).state, roomId)
}

/** A fresh game for `seed`, with the player in `roomId` carrying the storm lantern, lit. */
export function litAt(engine: Engine, roomId: string, seed = 1): GameState {
  return teleport(withLitLantern(engine.start(seed).state), roomId)
}

/**
 * The storm lantern lying in `room` (lit, or burnt out), with the player standing in `from` carrying nothing.
 * `handled` says whether the player ever picked it up first (the light rule treats a handled lantern differently).
 */
export function lanternLeftBehind(
  engine: Engine,
  from: string,
  room: string,
  options: { lit: boolean; handled: boolean },
  seed = 2,
): GameState {
  const start = engine.start(seed).state
  const base = options.handled ? moveItem(moveItem(start, 'lantern', 'inventory'), 'lantern', room) : moveItem(start, 'lantern', room)
  const lying = options.lit ? { ...base, lit: ['lantern'] } : setFuel({ ...base, lit: [] }, 'lantern', 0)
  return teleport(lying, from)
}

export function carry(state: GameState, itemId: string): GameState {
  return moveItem(state, itemId, 'inventory')
}

export function runCommands(
  engine: Engine,
  from: GameState,
  commands: string[],
): { state: GameState; results: StepResult[]; output: string[] } {
  let state = from
  const results: StepResult[] = []
  for (const command of commands) {
    const result = engine.step(state, command)
    results.push(result)
    state = result.state
  }
  return { state, results, output: results.flatMap((result) => result.output) }
}

/** State after the first `count` walkthrough commands. */
export function afterWalkthrough(engine: Engine, count: number, seed = 1): GameState {
  return runCommands(engine, engine.start(seed).state, WALKTHROUGH_COMMANDS.slice(0, count)).state
}

function walkthroughIndex(command: string, occurrence: number | 'last'): number {
  const index = occurrence === 'last'
    ? WALKTHROUGH_COMMANDS.lastIndexOf(command)
    : WALKTHROUGH_COMMANDS.reduce((found, candidate, position) => {
      if (candidate !== command) return found
      return found.seen + 1 === occurrence ? { seen: found.seen + 1, at: position } : { ...found, seen: found.seen + 1 }
    }, { seen: 0, at: -1 }).at
  if (index < 0) throw new Error(`walkthrough has no ${occurrence} "${command}"`)
  return index
}

/** The state just before the golden walkthrough types `command` (its nth occurrence, 1-based, or the last). */
export function stateBefore(engine: Engine, command: string, occurrence: number | 'last' = 1, seed = 1): GameState {
  return afterWalkthrough(engine, walkthroughIndex(command, occurrence), seed)
}

/** The state just after the golden walkthrough types `command`. */
export function stateAfter(engine: Engine, command: string, occurrence: number | 'last' = 1, seed = 1): GameState {
  return afterWalkthrough(engine, walkthroughIndex(command, occurrence) + 1, seed)
}

export function textOf(output: string[]): string {
  return output.join('\n').toLowerCase()
}

/** Run one command and return the new state with its lower-cased output. */
export function say(engine: Engine, from: GameState, command: string): { state: GameState; text: string } {
  const result = engine.step(from, command)
  return { state: result.state, text: textOf(result.output) }
}

/** Fill `{key}` placeholders in a MESSAGES template and lower-case it, ready to match against textOf output. */
export function fillMessage(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce((message, [key, value]) => message.replaceAll(`{${key}}`, value), template).toLowerCase()
}

/** Direction of the exit from `from` to `to`; throws when the rooms are not joined. */
export function directionBetween(from: string, to: string): Direction {
  const exit = roomSpec(from).exits.find((candidate) => candidate.to === to)
  if (!exit) throw new Error(`no exit from ${from} to ${to}`)
  return exit.direction
}
