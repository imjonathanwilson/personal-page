import { describe, expect, it } from 'vitest'
import { WALKTHROUGH_COMMANDS, clone, deepFreeze, newEngine, play, playFromStart, startState } from './helpers.ts'

const DARK_SCRIPT = ['n', 'd', 'e', 'w', 'e', 'w', 'e', 'w']

describe('determinism', () => {
  it('same seed and commands give identical outputs and final state', () => {
    const first = playFromStart(WALKTHROUGH_COMMANDS, 42)
    const second = playFromStart(WALKTHROUGH_COMMANDS, 42)
    expect(second.outputs).toEqual(first.outputs)
    expect(second.state).toEqual(first.state)
  })

  it('same seed gives identical dark-room outcomes', () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const first = playFromStart(DARK_SCRIPT, seed)
      const second = playFromStart(DARK_SCRIPT, seed)
      expect(second.outputs).toEqual(first.outputs)
      expect(second.state).toEqual(first.state)
    }
  })

  it('stepping the same state twice gives the same result', () => {
    const engine = newEngine()
    const { state } = play(engine, startState(engine, 5), ['n', 'd'])
    const first = engine.step(state, 'e')
    const second = engine.step(state, 'e')
    expect(second).toEqual(first)
  })

  it('the rng is the only difference between seeds on the walkthrough path', () => {
    const one = playFromStart(WALKTHROUGH_COMMANDS, 1)
    const two = playFromStart(WALKTHROUGH_COMMANDS, 2)
    expect(two.state.ended).toBe('won')
    expect(one.state.ended).toBe('won')
    expect(two.state.score).toBe(one.state.score)
  })

  it('different seeds diverge when moving in the dark (seeds 1..30)', () => {
    const outcomes = new Set<string>()
    const endings = new Set<string>()
    for (let seed = 1; seed <= 30; seed += 1) {
      const result = playFromStart(DARK_SCRIPT, seed)
      outcomes.add(JSON.stringify(result.outputs))
      endings.add(String(result.state.ended))
    }
    expect(outcomes.size).toBeGreaterThan(1)
    expect(endings.size).toBeGreaterThan(1)
    expect(endings.has('died')).toBe(true)
  })
})

describe('purity', () => {
  it('the whole walkthrough runs on deep-frozen input states without throwing', () => {
    expect(() => playFromStart(WALKTHROUGH_COMMANDS, 1, { freeze: true })).not.toThrow()
  })

  it('dark moves, meta commands and failed parses run on frozen states', () => {
    const commands = ['n', 'd', 'score', 'help', 'save', 'frobnicate', 'take dragon', 'e', 'w', 'look', 'u', 'quit', 'look']
    for (let seed = 1; seed <= 10; seed += 1) {
      expect(() => playFromStart(commands, seed, { freeze: true })).not.toThrow()
    }
  })

  it('step does not change its input state', () => {
    const engine = newEngine()
    let state = startState(engine)
    for (const command of [...WALKTHROUGH_COMMANDS, 'n', 'score', 'frobnicate']) {
      const snapshot = clone(state)
      const result = engine.step(state, command)
      expect(state).toEqual(snapshot)
      state = result.state
    }
  })

  it('the state stays JSON-safe after every step', () => {
    const engine = newEngine()
    let state = startState(engine)
    expect(JSON.parse(JSON.stringify(state))).toEqual(state)
    for (const command of WALKTHROUGH_COMMANDS) {
      state = engine.step(state, command).state
      expect(JSON.parse(JSON.stringify(state))).toEqual(state)
    }
  })

  it('the state stays JSON-safe through dark moves and death', () => {
    for (let seed = 1; seed <= 15; seed += 1) {
      const engine = newEngine()
      let state = startState(engine, seed)
      for (const command of DARK_SCRIPT) {
        state = engine.step(state, command).state
        expect(JSON.parse(JSON.stringify(state))).toEqual(state)
      }
    }
  })

  it('start returns a fresh, JSON-safe, unfrozen-independent state', () => {
    const engine = newEngine()
    const first = engine.start(3).state
    deepFreeze(first)
    const second = engine.start(3).state
    expect(second).toEqual(first)
    expect(() => { second.turns = 99 }).not.toThrow()
    expect(engine.start(3).state.turns).toBe(0)
  })
})
