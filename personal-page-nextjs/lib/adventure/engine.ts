import { parse, META_VERBS } from './parser.ts'
import { random } from './rng.ts'
import { awardTreasures, maxScore, scoreLine } from './scoring.ts'
import { parseSave, serializeSave } from './save.ts'
import { createInitialState } from './state.ts'
import { describeRoom, runVerb } from './verbs.ts'
import type {
  Effect, Engine, GameState, Hook, HookContext, ParsedCommand, StepResult, WorldDef,
} from './types.ts'

const ENDED_ALLOWED_VERBS = ['restart', 'restore', 'quit', 'score', 'help']
const DEFAULT_WARN_AT = [10]

function hookContext(state: GameState, world: WorldDef, command: ParsedCommand): HookContext {
  return { state, world, command, random }
}

/** Run hooks in order until one handles the command. Returns null when none did. */
function runHooks(
  hooks: Array<Hook | undefined>,
  state: GameState,
  world: WorldDef,
  command: ParsedCommand,
): { state: GameState; output: string[]; handled: boolean } {
  let current = state
  const output: string[] = []
  for (const hook of hooks) {
    if (!hook) continue
    const result = hook(hookContext(current, world, command))
    if (!result) continue
    current = result.state
    output.push(...result.output)
    if (result.handled) return { state: current, output, handled: true }
  }
  return { state: current, output, handled: false }
}

function burnFuel(state: GameState, world: WorldDef): { state: GameState; output: string[] } {
  let current = state
  const output: string[] = []
  for (const itemId of state.lit) {
    const remaining = current.fuel[itemId]
    if (remaining === undefined) continue
    const next = remaining - 1
    const name = world.items[itemId].name.replace(/^(a|an|the)\s+/i, '')
    current = { ...current, fuel: { ...current.fuel, [itemId]: next } }
    if (next <= 0) {
      current = { ...current, lit: current.lit.filter((id) => id !== itemId) }
      output.push(`Your ${name} flickers and dies.`)
    } else if ((world.items[itemId].light?.warnAt ?? DEFAULT_WARN_AT).includes(next)) {
      output.push(`Your ${name} is growing dim.`)
    }
  }
  return { state: current, output }
}

export function createEngine(world: WorldDef): Engine {
  function start(seed: number): StepResult {
    const state = createInitialState(world, seed)
    return { state, output: [...world.intro, '', ...describeRoom(state, world, true)], effects: [] }
  }

  function endTurn(state: GameState, command: ParsedCommand, output: string[]): { state: GameState; output: string[] } {
    let current: GameState = { ...state, turns: state.turns + 1 }
    const lines = [...output]
    if (current.ended === null) {
      const burned = burnFuel(current, world)
      current = burned.state
      lines.push(...burned.output)
      if (world.afterTurn) {
        const result = world.afterTurn(hookContext(current, world, command))
        if (result) {
          current = result.state
          lines.push(...result.output)
        }
      }
      const treasures = awardTreasures(current, world)
      current = treasures.state
      lines.push(...treasures.output)
      if (world.isWon(current)) {
        current = { ...current, ended: 'won' }
        lines.push(...world.ending, scoreLine(current, world))
      }
    }
    return { state: current, output: lines }
  }

  function step(state: GameState, input: string): StepResult {
    const parsed = parse(input, state, world)
    if (!parsed.ok) {
      // After the end, only a few verbs work; anything unparseable gets the game-over notice.
      return { state, output: [state.ended !== null ? 'The game is over. Type restart or restore.' : parsed.message], effects: [] }
    }
    const command = parsed.command
    if (state.ended !== null && !ENDED_ALLOWED_VERBS.includes(command.verb)) {
      return { state, output: ['The game is over. Type restart or restore.'], effects: [] }
    }
    const isMeta = META_VERBS.includes(command.verb)
    const primed = command.direct ? { ...state, lastItem: command.direct } : state

    let current = primed
    let output: string[] = []
    let effects: Effect[] = []
    let handled = false
    if (!isMeta) {
      const hooks = runHooks(
        [
          world.rooms[current.location].onCommand,
          command.direct ? world.items[command.direct].onCommand : undefined,
          command.indirect ? world.items[command.indirect].onCommand : undefined,
          world.onCommand,
        ],
        current,
        world,
        command,
      )
      current = hooks.state
      output = hooks.output
      handled = hooks.handled
    }
    if (!handled) {
      const result = runVerb(current, world, command)
      current = result.state
      output = [...output, ...result.output]
      effects = result.effects
    }
    if (isMeta) return { state: current, output, effects }
    const finished = endTurn(current, command, output)
    return { state: finished.state, output: finished.output, effects }
  }

  function restore(data: string) {
    const result = parseSave(data, world)
    if (!result.ok) return result
    return { ok: true as const, state: result.state, output: ['Restored.', ...describeRoom(result.state, world, true)] }
  }

  return {
    world,
    start,
    step,
    save: serializeSave,
    restore,
    maxScore: () => maxScore(world),
  }
}

