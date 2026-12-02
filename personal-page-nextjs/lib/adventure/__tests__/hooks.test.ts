import { describe, expect, it } from 'vitest'
import { createEngine } from '../index.ts'
import type { Engine, GameState } from '../types.ts'
import { HOOK_FLAG_KEYS, HOOK_MARKERS, hookWorld } from './fixtures/hookWorld.ts'
import { clone, deepFreeze, includes, play } from './helpers.ts'
import { sliceWorld } from '../worlds/slice/index.ts'

function hookEngine(seed = 1): { engine: Engine; state: GameState } {
  const engine = createEngine(hookWorld)
  return { engine, state: engine.start(seed).state }
}

/** Hall state with the rod taken. */
function armed(seed = 1) {
  const { engine, state } = hookEngine(seed)
  return { engine, state: play(engine, state, ['take rod']).state }
}

const markerOrder = (output: string[]) =>
  output.filter((line) => Object.values(HOOK_MARKERS).includes(line as never))

describe('hook dispatch order', () => {
  it('runs room, direct item, indirect item, then world hooks', () => {
    const { engine, state } = armed()
    const result = engine.step(state, 'give rod to idol')
    expect(markerOrder(result.output)).toEqual([
      HOOK_MARKERS.room,
      HOOK_MARKERS.direct,
      HOOK_MARKERS.indirect,
      HOOK_MARKERS.world,
    ])
  })

  it('handled:false keeps hook output and state, then runs the default verb', () => {
    const { engine, state } = armed()
    const result = engine.step(state, 'give rod to idol')
    expect(includes(result.output, HOOK_MARKERS.room)).toBe(true)
    expect(includes(result.output, 'nobody here seems interested')).toBe(true)
    expect(result.state.flags.roomSeen).toBe(true)
    expect(result.state.turns).toBe(state.turns + 1)
  })

  it('handled:true from the indirect item stops the world hook and skips the default', () => {
    const { engine, state } = armed()
    const result = engine.step(state, 'throw rod at idol')
    expect(markerOrder(result.output)).toEqual([HOOK_MARKERS.room, HOOK_MARKERS.direct, HOOK_MARKERS.indirect])
    expect(includes(result.output, 'tosses it back')).toBe(true)
    expect(includes(result.output, 'thrown.')).toBe(false)
    expect(result.state.items.rod).toBe('inventory')
    expect(result.state.turns).toBe(state.turns + 1)
  })

  it('handled:true from the room hook stops everything after it', () => {
    const { engine, state } = armed()
    const result = engine.step(state, 'pour rod')
    expect(markerOrder(result.output)).toEqual([HOOK_MARKERS.room])
    expect(includes(result.output, 'nothing to pour')).toBe(false)
  })

  it('handled:true from the direct item skips the indirect and world hooks and the default', () => {
    const { engine, state } = hookEngine()
    const result = engine.step(state, 'attack idol')
    expect(markerOrder(result.output)).toEqual([HOOK_MARKERS.room, HOOK_MARKERS.direct])
    expect(includes(result.output, "violence isn't the answer")).toBe(false)
    expect(includes(result.output, 'does not even blink')).toBe(true)
  })

  it('does not mutate the input state', () => {
    const { engine, state } = armed()
    const snapshot = clone(state)
    engine.step(deepFreeze(state), 'give rod to idol')
    expect(state).toEqual(snapshot)
  })
})

describe('conditional exits', () => {
  it('blocked exit prints its text, does not move, and advances the turn', () => {
    const { engine, state } = hookEngine()
    const result = engine.step(state, 'east')
    expect(includes(result.output, 'The chasm is too wide to cross.')).toBe(true)
    expect(result.state.location).toBe('hall')
    expect(result.state.turns).toBe(state.turns + 1)
  })

  it('uses the default blocked text when none is given', () => {
    const { engine, state } = hookEngine()
    const result = engine.step(state, 'north')
    expect(includes(result.output, "you can't go that way")).toBe(true)
    expect(result.state.location).toBe('hall')
    expect(result.state.turns).toBe(state.turns + 1)
  })

  it('the same exit works once a hook sets the flag', () => {
    const { engine, state } = armed()
    const waved = engine.step(state, 'wave rod')
    expect(waved.state.flags.bridge).toBe(true)
    const moved = engine.step(waved.state, 'east')
    expect(moved.state.location).toBe('ledge')
    expect(includes(moved.output, 'far ledge')).toBe(true)
  })
})

describe('world verbs', () => {
  it.each(['wave rod', 'brandish rod'])('"%s" reaches the world hook', (command) => {
    const { engine, state } = armed()
    const result = engine.step(state, command)
    expect(includes(result.output, 'bridge of light')).toBe(true)
    expect(result.state.flags.bridge).toBe(true)
    expect(result.state.turns).toBe(state.turns + 1)
  })

  it('an unhandled world verb prints "Nothing happens." and advances a turn', () => {
    const { engine, state } = armed()
    for (const command of ['wave idol', 'wave']) {
      const result = engine.step(state, command)
      expect(includes(result.output, 'Nothing happens.')).toBe(true)
      expect(result.state.turns).toBe(state.turns + 1)
      expect(result.state.flags.bridge).toBeUndefined()
    }
  })

  it('a world verb with an unknown noun fails to parse without a turn', () => {
    const { engine, state } = hookEngine()
    const result = engine.step(state, 'wave zeppelin')
    expect(result.state.turns).toBe(state.turns)
    expect(includes(result.output, 'Nothing happens.')).toBe(false)
  })

  it('a lone magic word parses and reaches its hook', () => {
    const { engine, state } = hookEngine()
    const result = engine.step(state, 'kelvar')
    expect(includes(result.output, 'the word rings out')).toBe(true)
    expect(result.state.flags.kelvar).toBe(true)
    expect(result.state.turns).toBe(state.turns + 1)
  })
})

describe('say', () => {
  it('passes the lowercased, punctuation-free-spacing text to hooks', () => {
    const { engine, state } = hookEngine()
    const result = engine.step(state, 'say Open   Sesame')
    expect(result.state.flags.sesame).toBe(true)
    expect(includes(result.output, 'grinds aside')).toBe(true)
  })

  it.each(['speak open sesame', 'shout open sesame', 'yell open sesame'])('"%s" is a say synonym', (command) => {
    const { engine, state } = hookEngine()
    expect(engine.step(state, command).state.flags.sesame).toBe(true)
  })

  it('the default response quotes the text when no hook handles it', () => {
    const { engine, state } = hookEngine()
    const result = engine.step(state, 'say hello there')
    expect(includes(result.output, 'You say "hello there" out loud. Nothing happens.')).toBe(true)
    expect(result.state.flags.sesame).toBeUndefined()
    expect(result.state.turns).toBe(state.turns + 1)
  })

  it('bare say fails to parse with a prompt and no turn', () => {
    const { engine, state } = hookEngine()
    const result = engine.step(state, 'say')
    expect(includes(result.output, 'What do you want to say?')).toBe(true)
    expect(result.state.turns).toBe(state.turns)
    expect(result.state).toEqual(state)
  })
})

describe('hook randomness', () => {
  it('is deterministic for the same seed and advances state.rng', () => {
    const first = hookEngine(42)
    const second = hookEngine(42)
    const resultA = first.engine.step(first.state, 'gamble')
    const resultB = second.engine.step(second.state, 'gamble')
    expect(resultA.output).toEqual(resultB.output)
    expect(resultA.state).toEqual(resultB.state)
    expect(resultA.state.rng).not.toBe(first.state.rng)
    const roll = resultA.state.flags.lastRoll as number
    expect(roll).toBeGreaterThanOrEqual(0)
    expect(roll).toBeLessThan(1000)
  })

  it('different seeds eventually give different rolls', () => {
    const rolls = new Set<unknown>()
    for (let seed = 1; seed <= 12; seed += 1) {
      const { engine, state } = hookEngine(seed)
      rolls.add(engine.step(state, 'gamble').state.flags.lastRoll)
    }
    expect(rolls.size).toBeGreaterThan(1)
  })

  it('consecutive rolls continue the sequence', () => {
    const { engine, state } = hookEngine(7)
    const first = engine.step(state, 'gamble')
    const second = engine.step(first.state, 'gamble')
    expect(second.state.rng).not.toBe(first.state.rng)
  })
})

describe('the engine never touches flags', () => {
  const sequence = [
    'take rod', 'open chest', 'take coin', 'close chest', 'verbose', 'brief', 'look',
    'drop rod', 'inventory', 'examine chest', 'east',
  ]

  it('hook world: only hook-set keys appear after open/close/take/verbose play', () => {
    const { engine, state } = hookEngine()
    const result = play(engine, state, sequence)
    expect(Object.keys(result.state.flags).every((key) => HOOK_FLAG_KEYS.includes(key))).toBe(true)
    expect(Object.keys(result.state.flags)).not.toContain('verbose')
    expect(result.state.flags.ticks).toBe(result.state.turns)
  })

  it('slice world (no hooks that set flags): flags stay empty throughout a full walkthrough', () => {
    const engine = createEngine(sliceWorld)
    let current = engine.start(1).state
    for (const command of [
      'e', 'take lantern', 'take brass key', 'unlock box with brass key', 'open box', 'close box',
      'open box', 'take note', 'verbose', 'brief', 'light lantern', 'w', 'n', 'd', 'e', 'take geode',
    ]) {
      current = engine.step(current, command).state
      expect(current.flags).toEqual({})
    }
  })

  it('hook-set flags survive later engine-only commands', () => {
    const { engine, state } = armed()
    const waved = engine.step(state, 'wave rod').state
    const after = play(engine, waved, ['open chest', 'verbose', 'take coin']).state
    expect(after.flags.bridge).toBe(true)
  })
})
