import { parse, META_VERBS } from './parser.ts'
import { random } from './rng.ts'
import { awardTreasures, maxScore, scoreLine } from './scoring.ts'
import { parseSave, serializeSave } from './save.ts'
import { createInitialState, inventoryReach, reachableFrom } from './state.ts'
import { describeRoom, runVerb } from './verbs.ts'
import type {
  Effect, Engine, GameState, Hook, HookContext, ParsedCommand, ParseResult, StepResult, WorldDef,
} from './types.ts'

const ENDED_ALLOWED_VERBS = ['restart', 'restore', 'quit', 'score', 'help']
const DEFAULT_WARN_AT = [10]
const AGAIN_WORDS = ['again', 'g']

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
    // The player only notices a light they carry or one burning in the room they stand in.
    const carried = inventoryReach(state, world).includes(itemId)
    const seen = carried || reachableFrom(state, world, state.location).includes(itemId)
    const subject = carried ? `Your ${name}` : `The ${name}`
    current = { ...current, fuel: { ...current.fuel, [itemId]: next } }
    if (next <= 0) {
      current = { ...current, lit: current.lit.filter((id) => id !== itemId) }
      if (seen) output.push(`${subject} flickers and dies.`)
    } else if (seen && (world.items[itemId].light?.warnAt ?? DEFAULT_WARN_AT).includes(next)) {
      output.push(`${subject} is growing dim.`)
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

  /** Parse input, first trying it as the answer to a pending question when it is not a command on its own. */
  function parseWithPending(state: GameState, input: string): ParseResult {
    const direct = parse(input, state, world)
    if (direct.ok || state.pending === null || state.ended !== null) return direct
    const { before, after, candidates } = state.pending
    const answered = parse([before, input, after].join(' '), state, world)
    if (answered.ok) {
      const slotted = [answered.command.direct, answered.command.indirect].filter((itemId) => itemId !== undefined)
      if (candidates !== null && !slotted.some((itemId) => candidates.includes(itemId))) return direct
      return answered
    }
    // Still unclear (for example the answer matched two things): ask again.
    return answered.pending ? answered : direct
  }

  function step(state: GameState, input: string): StepResult {
    if (AGAIN_WORDS.includes(input.trim().toLowerCase())) {
      if (state.ended === null && state.lastCommand !== null) return run({ ...state, pending: null }, state.lastCommand)
      const message = state.ended !== null ? 'The game is over. Type restart or restore.' : 'There is nothing to repeat yet.'
      return { state: state.pending === null ? state : { ...state, pending: null }, output: [message], effects: [] }
    }
    return run(state, input)
  }

  function run(state: GameState, input: string): StepResult {
    const parsed = parseWithPending(state, input)
    if (!parsed.ok) {
      // After the end, only a few verbs work; anything unparseable gets the game-over notice.
      const pending = state.ended === null ? parsed.pending ?? null : null
      const next = pending === null && state.pending === null ? state : { ...state, pending }
      return { state: next, output: [state.ended !== null ? 'The game is over. Type restart or restore.' : parsed.message], effects: [] }
    }
    const command = parsed.command
    if (state.ended !== null && !ENDED_ALLOWED_VERBS.includes(command.verb)) {
      return { state, output: ['The game is over. Type restart or restore.'], effects: [] }
    }
    const isMeta = META_VERBS.includes(command.verb)
    const primed: GameState = {
      ...state,
      lastItem: command.direct ?? state.lastItem,
      pending: null,
      lastCommand: isMeta ? state.lastCommand : command.raw,
    }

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

