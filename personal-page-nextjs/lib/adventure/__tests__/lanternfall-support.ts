import { readFileSync } from 'node:fs'
import { createEngine, moveItem, parseTranscript, setFuel } from '../index.ts'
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

/** Carry the storm lantern, lit, with full fuel. */
export function withLitLantern(state: GameState): GameState {
  const carried = moveItem(state, 'lantern', 'inventory')
  return setFuel({ ...carried, lit: carried.lit.includes('lantern') ? carried.lit : [...carried.lit, 'lantern'] }, 'lantern', 400)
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

export function textOf(output: string[]): string {
  return output.join('\n').toLowerCase()
}

/** Direction from `from` room back to `to` room, if an exit exists. */
export function directionBetween(from: string, to: string): Direction | undefined {
  return roomSpec(from).exits.find((exit) => exit.to === to)?.direction
}
