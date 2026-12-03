import { describe, expect, it } from 'vitest'
import { WALKTHROUGH_COMMANDS, clone, deepFreeze, newEngine, play, playFromStart, shedState, startState } from './helpers.ts'
import { afterWalkthrough, newLanternfall } from './lanternfall-support.ts'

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

  it('answering a pending clarification, again and failed parses leave a frozen state untouched', () => {
    const { engine, state } = shedState()
    const asked = engine.step(state, 'take key').state
    const frozen = deepFreeze(clone(asked))
    for (const input of ['iron', 'again', 'look', 'xyzzy', 'take']) {
      expect(() => engine.step(frozen, input)).not.toThrow()
    }
    expect(frozen).toEqual(asked)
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

describe('lanternfall purity sweep', () => {
  const engine = newLanternfall()
  const EVERY_VERB = [
    'look', 'n', 's', 'e', 'w', 'u', 'd', 'ne', 'nw', 'se', 'sw', 'in', 'out', 'take all', 'drop all', 'take lantern',
    'drop lantern', 'inventory', 'examine lantern', 'examine hearth', 'open cabinet', 'close cabinet',
    'unlock cabinet with key', 'lock cabinet with key', 'light lantern', 'extinguish lantern', 'read ledger',
    'put lantern in cabinet', 'put key in cabinet', 'wait', 'score', 'save', 'restore', 'restart', 'quit', 'help', 'brief',
    'verbose', 'give lantern to shade', 'give candle to shade', 'throw lantern', 'attack shade', 'eat lantern',
    'drink lantern', 'fill lantern', 'fill', 'pour lantern', 'push mirror', 'pull rope', 'move sheet', 'turn lantern',
    'climb', 'jump', 'listen', 'smell', 'search hearth', 'search shards', 'say hello', 'say homeward', 'xyzzy', '',
    'take rope', 'take crank', 'take star', 'ring great bell', 'ring middle bell', 'ring small bell', 'ring bell',
    'melt ice', 'tie rope', 'tie rope to ring', 'kindle lamp', 'kindle', 'homeward', 'turn mirror', 'turn wheel',
    'put crank in winch', 'take glass', 'take founder', 'take hood', 'examine mirror',
  ]
  const checkpoints = [0, 2, 5, 17, 24, 33, 44, 47, 61, 68, 77, 84, 89, 101, 107, 112, 117, 119]

  it.each(checkpoints)('no command mutates its input after %i walkthrough steps', (checkpoint) => {
    const base = afterWalkthrough(engine, checkpoint)
    for (const command of EVERY_VERB) {
      const snapshot = clone(base)
      const frozen = deepFreeze(clone(base))
      const result = engine.step(frozen, command)
      expect(frozen, `"${command}" mutated its input`).toEqual(snapshot)
      expect(JSON.parse(JSON.stringify(result.state)), `"${command}" produced non-JSON state`).toEqual(result.state)
    }
  })
})
