import { createEngine } from '../index.ts'
import { sliceWorld } from '../worlds/slice/index.ts'
import type { Engine, GameState, StepResult } from '../types.ts'

/** The golden walkthrough commands, in order (mirrors worlds/slice/walkthrough.txt). */
export const WALKTHROUGH_COMMANDS: string[] = [
  'e',
  'take lantern',
  'take brass key',
  'unlock box with brass key',
  'open box',
  'take note',
  'read note',
  'light lantern',
  'w',
  'n',
  'd',
  'e',
  'take geode',
  'w',
  'u',
  's',
  'e',
  'drop geode',
]

export function newEngine(): Engine {
  return createEngine(sliceWorld)
}

export function startState(engine: Engine = newEngine(), seed = 1): GameState {
  return engine.start(seed).state
}

export function deepFreeze<Value>(value: Value): Value {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const key of Object.keys(value as object)) {
      deepFreeze((value as Record<string, unknown>)[key])
    }
  }
  return value
}

export function clone<Value>(value: Value): Value {
  return JSON.parse(JSON.stringify(value)) as Value
}

export function text(output: string[]): string {
  return output.join('\n').toLowerCase()
}

export function includes(output: string[], substring: string): boolean {
  return text(output).includes(substring.toLowerCase())
}

export interface PlayResult {
  state: GameState
  results: StepResult[]
  outputs: string[][]
}

/** Run commands in order from a state, optionally deep-freezing the input before every step. */
export function play(
  engine: Engine,
  from: GameState,
  commands: string[],
  options: { freeze?: boolean } = {},
): PlayResult {
  let state = from
  const results: StepResult[] = []
  for (const command of commands) {
    if (options.freeze) deepFreeze(state)
    const result = engine.step(state, command)
    results.push(result)
    state = result.state
  }
  return { state, results, outputs: results.map((result) => result.output) }
}

/** Start with a seed and run commands. */
export function playFromStart(commands: string[], seed = 1, options: { freeze?: boolean } = {}) {
  const engine = newEngine()
  return { engine, ...play(engine, startState(engine, seed), commands, options) }
}

/** State at the shed (after 'e') for a given seed. */
export function shedState(seed = 1): { engine: Engine; state: GameState } {
  const engine = newEngine()
  const { state } = play(engine, startState(engine, seed), ['e'])
  return { engine, state }
}

/** Shed state with the lantern and brass key taken (both in inventory). */
export function shedCarrying(seed = 1): { engine: Engine; state: GameState } {
  const { engine, state } = shedState(seed)
  return { engine, state: play(engine, state, ['take lantern', 'take brass key']).state }
}
