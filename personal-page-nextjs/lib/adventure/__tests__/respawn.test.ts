import { describe, expect, it } from 'vitest'
import { createEngine } from '../index.ts'
import type { Engine, GameState, ItemDef, WorldDef } from '../types.ts'
import { sliceWorld } from '../worlds/slice/index.ts'
import { clone, deepFreeze, includes, play } from './helpers.ts'
import * as lanternfall from './lanternfall-support.ts'

const RESPAWN_MESSAGE = ['You wake up, aching, on a cold wooden floor.', 'Somebody has dragged you back.']

const respawnWorld: WorldDef = {
  ...sliceWorld,
  respawn: { room: 'shed', message: RESPAWN_MESSAGE },
}

const BASE_COMMANDS = ['n', 'd']

function stateInGallery(engine: Engine, seed: number, extraCommands: string[] = []): GameState {
  const first = engine.start(seed).state
  return play(engine, first, [...extraCommands, ...BASE_COMMANDS]).state
}

/** Find a seed where leaving the unlit gallery is fatal in the no-respawn world. */
function findFatalSeed(): number {
  const engine = createEngine(sliceWorld)
  for (let seed = 1; seed <= 500; seed += 1) {
    const result = engine.step(stateInGallery(engine, seed), 'e')
    if (result.state.ended === 'died') return seed
  }
  throw new Error('no fatal seed found in 1..500')
}

function findSafeSeed(): number {
  const engine = createEngine(sliceWorld)
  for (let seed = 1; seed <= 500; seed += 1) {
    const result = engine.step(stateInGallery(engine, seed), 'e')
    if (result.state.ended === null) return seed
  }
  throw new Error('no safe seed found in 1..500')
}

function inventoryOf(state: GameState): string[] {
  return Object.keys(state.items)
    .filter((itemId) => state.items[itemId] === 'inventory')
    .sort()
}

describe('fatal fall without respawn', () => {
  it('ends the game as died and leaves deaths at 0', () => {
    const engine = createEngine(sliceWorld)
    const seed = findFatalSeed()
    const before = stateInGallery(engine, seed)
    const result = engine.step(before, 'e')
    expect(result.state.ended).toBe('died')
    expect(result.state.deaths).toBe(0)
    expect(includes(result.output, 'you fall')).toBe(true)
  })
})

describe('fatal fall with respawn', () => {
  const seed = findFatalSeed()

  it('moves the player to the respawn room and continues the game', () => {
    const engine = createEngine(respawnWorld)
    const before = stateInGallery(engine, seed)
    expect(before.location).toBe('gallery')
    const result = engine.step(before, 'e')
    expect(result.state.location).toBe('shed')
    expect(result.state.ended).toBeNull()
  })

  it('keeps inventory exactly', () => {
    const engine = createEngine(respawnWorld)
    const before = stateInGallery(engine, seed, ['e', 'take brass key', 'take iron key', 'w'])
    expect(inventoryOf(before)).toEqual(['brass_key', 'iron_key'])
    const result = engine.step(before, 'e')
    expect(result.state.location).toBe('shed')
    expect(inventoryOf(result.state)).toEqual(inventoryOf(before))
  })

  it('adds one death, keeps score, and advances the turn', () => {
    const engine = createEngine(respawnWorld)
    const before = stateInGallery(engine, seed)
    const result = engine.step(before, 'e')
    expect(result.state.deaths).toBe(before.deaths + 1)
    expect(result.state.score).toBe(before.score)
    expect(result.state.turns).toBe(before.turns + 1)
  })

  it('prints the fall line, then the respawn message, then the full respawn room description', () => {
    const engine = createEngine(respawnWorld)
    const before = stateInGallery(engine, seed)
    const result = engine.step(before, 'e')
    const joined = result.output.join('\n')
    const lower = joined.toLowerCase()
    const fallIndex = lower.indexOf('you fall')
    const messageIndex = joined.indexOf(RESPAWN_MESSAGE[0])
    const secondMessageIndex = joined.indexOf(RESPAWN_MESSAGE[1])
    const descriptionIndex = joined.indexOf('Rain has worked its way into every board')
    expect(fallIndex).toBeGreaterThanOrEqual(0)
    expect(messageIndex).toBeGreaterThan(fallIndex)
    expect(secondMessageIndex).toBeGreaterThan(messageIndex)
    expect(descriptionIndex).toBeGreaterThan(secondMessageIndex)
  })

  it('prints the full description even when the respawn room was visited before', () => {
    const engine = createEngine(respawnWorld)
    const before = stateInGallery(engine, seed, ['e', 'w'])
    expect(before.visited).toContain('shed')
    const result = engine.step(before, 'e')
    expect(result.state.location).toBe('shed')
    expect(includes(result.output, 'Rain has worked its way into every board')).toBe(true)
  })

  it('does not mutate a deep-frozen input state', () => {
    const engine = createEngine(respawnWorld)
    const before = deepFreeze(stateInGallery(engine, seed))
    const snapshot = clone(before)
    expect(() => engine.step(before, 'e')).not.toThrow()
    expect(before).toEqual(snapshot)
  })

  it('is deterministic for the same seed', () => {
    const engine = createEngine(respawnWorld)
    const first = engine.step(stateInGallery(engine, seed), 'e')
    const second = engine.step(stateInGallery(engine, seed), 'e')
    expect(second).toEqual(first)
  })

  it('does not trigger on a seed where the fall is not fatal', () => {
    const engine = createEngine(respawnWorld)
    const safeSeed = findSafeSeed()
    const before = stateInGallery(engine, safeSeed)
    const result = engine.step(before, 'e')
    expect(result.state.deaths).toBe(0)
    expect(result.state.ended).toBeNull()
    expect(result.state.location).not.toBe('shed')
    expect(includes(result.output, RESPAWN_MESSAGE[0])).toBe(false)
  })

  it('counts several deaths across repeated falls', () => {
    const engine = createEngine(respawnWorld)
    let state = engine.start(1).state
    let deaths = 0
    for (let attempt = 0; attempt < 400 && deaths < 2; attempt += 1) {
      // Only real steps in the dark can fall: east into the grotto, west back to the gallery, and again.
      const route: Record<string, string[]> = { shed: ['w', 'n', 'd'], grotto: ['w'] }
      state = play(engine, state, route[state.location] ?? ['e']).state
      deaths = state.deaths
      expect(state.ended).toBeNull()
    }
    expect(deaths).toBeGreaterThanOrEqual(2)
  })

  it('does not fall when carrying a lit light', () => {
    const engine = createEngine(respawnWorld)
    for (let candidate = 1; candidate <= 60; candidate += 1) {
      const before = stateInGallery(engine, candidate, ['e', 'take lantern', 'light lantern', 'w'])
      const result = engine.step(before, 'e')
      expect(result.state.deaths).toBe(0)
      expect(result.state.location).toBe('grotto')
    }
  })
})

describe('deaths in saves', () => {
  const engine = createEngine(sliceWorld)

  function savedWith(deaths: unknown): string {
    const envelope = JSON.parse(engine.save(engine.start(1).state)) as { state: Record<string, unknown> }
    envelope.state.deaths = deaths
    return JSON.stringify(envelope)
  }

  it('a new game starts with deaths 0', () => {
    expect(engine.start(1).state.deaths).toBe(0)
  })

  it('round-trips deaths through save and restore', () => {
    const state: GameState = { ...engine.start(1).state, deaths: 3 }
    const restored = engine.restore(engine.save(state))
    expect(restored.ok).toBe(true)
    if (restored.ok) expect(restored.state.deaths).toBe(3)
  })

  it('round-trips deaths after a real respawn', () => {
    const respawnEngine = createEngine(respawnWorld)
    const after = respawnEngine.step(stateInGallery(respawnEngine, findFatalSeed()), 'e').state
    expect(after.deaths).toBe(1)
    const restored = respawnEngine.restore(respawnEngine.save(after))
    expect(restored.ok).toBe(true)
    if (restored.ok) expect(restored.state).toEqual(after)
  })

  it('accepts deaths 0', () => {
    expect(engine.restore(savedWith(0)).ok).toBe(true)
  })

  it.each([
    ['negative', -1],
    ['fractional', 1.5],
    ['a string', '2'],
    ['null', null],
  ])('rejects deaths that is %s', (_label, value) => {
    let result: ReturnType<typeof engine.restore> | undefined
    expect(() => { result = engine.restore(savedWith(value)) }).not.toThrow()
    expect(result?.ok).toBe(false)
    if (result && !result.ok) expect(result.message.length).toBeGreaterThan(0)
  })
})

describe('light warnings (warnAt)', () => {
  function worldWithLantern(light: ItemDef['light']): WorldDef {
    return {
      ...sliceWorld,
      items: { ...sliceWorld.items, lantern: { ...sliceWorld.items.lantern, light } },
    }
  }

  /** Light the lantern in the shed, then shuffle w/e until it dies. Returns fuel observed at each warning. */
  function warningFuelLevels(engine: Engine, startState?: GameState): { levels: number[]; finalOutput: string[]; state: GameState } {
    let state = startState ?? play(engine, engine.start(1).state, ['e', 'take lantern', 'light lantern']).state
    const levels: number[] = []
    let finalOutput: string[] = []
    const moves = ['w', 'e']
    for (let step = 0; step < 100 && state.lit.length > 0; step += 1) {
      const result = engine.step(state, moves[step % 2])
      if (includes(result.output, 'tin lantern is growing dim')) levels.push(result.state.fuel.lantern)
      finalOutput = result.output
      state = result.state
    }
    return { levels, finalOutput, state }
  }

  it('fires exactly at each configured level', () => {
    const engine = createEngine(worldWithLantern({ fuel: 40, warnAt: [30, 15, 5] }))
    const { levels, finalOutput, state } = warningFuelLevels(engine)
    expect(levels).toEqual([30, 15, 5])
    expect(includes(finalOutput, 'flickers and dies')).toBe(true)
    expect(state.fuel.lantern).toBe(0)
    expect(state.lit).toEqual([])
  })

  it('defaults to a single warning at 10 when warnAt is unset', () => {
    const engine = createEngine(sliceWorld)
    const { levels, finalOutput } = warningFuelLevels(engine)
    expect(levels).toEqual([10])
    expect(includes(finalOutput, 'flickers and dies')).toBe(true)
  })

  it('uses the same wording as before: "Your tin lantern is growing dim."', () => {
    const engine = createEngine(sliceWorld)
    let state = play(engine, engine.start(1).state, ['e', 'take lantern', 'light lantern']).state
    const moves = ['w', 'e']
    let warning: string[] = []
    for (let step = 0; step < 100 && state.lit.length > 0 && warning.length === 0; step += 1) {
      const result = engine.step(state, moves[step % 2])
      warning = result.output.filter((line) => line.toLowerCase().includes('growing dim'))
      state = result.state
    }
    expect(warning.join(' ')).toContain('Your tin lantern is growing dim.')
  })

  it('an empty warnAt array never warns', () => {
    const engine = createEngine(worldWithLantern({ fuel: 20, warnAt: [] }))
    const { levels, finalOutput } = warningFuelLevels(engine)
    expect(levels).toEqual([])
    expect(includes(finalOutput, 'flickers and dies')).toBe(true)
  })

  it('warns again on the way down after the fuel is topped up (setFuel)', async () => {
    const { setFuel } = await import('../index.ts')
    const engine = createEngine(sliceWorld)
    let state = play(engine, engine.start(1).state, ['e', 'take lantern', 'light lantern']).state
    const moves = ['w', 'e']
    let step = 0
    let warnings = 0
    // Burn down past the first warning.
    while (state.fuel.lantern > 6 && state.lit.length > 0) {
      const result = engine.step(state, moves[step % 2])
      if (includes(result.output, 'growing dim')) warnings += 1
      state = result.state
      step += 1
    }
    expect(warnings).toBe(1)
    expect(state.lit).toContain('lantern')

    state = setFuel(state, 'lantern', 25)
    expect(state.fuel.lantern).toBe(25)
    let secondRoundWarnings = 0
    while (state.lit.length > 0 && step < 200) {
      const result = engine.step(state, moves[step % 2])
      if (includes(result.output, 'growing dim')) {
        secondRoundWarnings += 1
        expect(result.state.fuel.lantern).toBe(10)
      }
      state = result.state
      step += 1
    }
    expect(secondRoundWarnings).toBe(1)
  })
})

describe('lanternfall respawn', () => {
  const engine = lanternfall.newLanternfall()

  it('a fall in the dark returns the player to Lantern Hall with inventory, one death and the game still running', () => {
    let proven = false
    for (let seed = 1; seed <= 200 && !proven; seed += 1) {
      // Standing in the dark stair with the lantern carried but out.
      const before = lanternfall.carry(lanternfall.startAt(engine, 'wick_stair', seed), 'lantern')
      expect(before.lit).toEqual([])
      const result = engine.step(before, 'go down')
      if (result.state.deaths === 1) {
        expect(result.state.location).toBe('lamp_hall')
        expect(result.state.ended).toBeNull()
        expect(result.state.items.lantern).toBe('inventory')
        expect(result.state.score).toBe(before.score)
        expect(result.state.turns).toBe(before.turns + 1)
        expect(lanternfall.textOf(result.output)).toContain('you fall')
        proven = true
      } else {
        expect(result.state.deaths).toBe(0)
        expect(result.state.ended).toBeNull()
      }
    }
    expect(proven, 'no seed in 1..200 produced a fall').toBe(true)
  })

  it('a dark-room step never falls while the lantern is carried lit', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const result = engine.step(lanternfall.litAt(engine, 'wick_stair', seed), 'go down')
      expect(result.state.deaths, `seed ${seed}`).toBe(0)
      expect(result.state.location).toBe('dipping_hall')
    }
    expect(lanternfall.roomSpec('wick_stair').dark).toBe(true)
  })
})
