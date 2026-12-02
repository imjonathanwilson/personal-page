import { describe, expect, it } from 'vitest'
import { WALKTHROUGH_COMMANDS, clone, includes, newEngine, play, playFromStart, startState } from './helpers.ts'

const LIGHT_INDEX = WALKTHROUGH_COMMANDS.indexOf('light lantern')

function envelopeOf(state: unknown, overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({ saveVersion: 1, worldId: 'slice', worldVersion: 1, state, ...overrides })
}

function expectRejected(data: string) {
  const engine = newEngine()
  let result: ReturnType<typeof engine.restore> | undefined
  expect(() => { result = engine.restore(data) }).not.toThrow()
  expect(result?.ok).toBe(false)
  if (result && !result.ok) {
    expect(typeof result.message).toBe('string')
    expect(result.message.length).toBeGreaterThan(0)
  }
}

describe('save envelope', () => {
  it('contains saveVersion, worldId, worldVersion and the state', () => {
    const engine = newEngine()
    const state = startState(engine)
    const parsed = JSON.parse(engine.save(state))
    expect(parsed.saveVersion).toBe(1)
    expect(parsed.worldId).toBe('slice')
    expect(parsed.worldVersion).toBe(1)
    expect(parsed.state).toEqual(state)
  })

  it('save does not mutate the state', () => {
    const engine = newEngine()
    const state = startState(engine)
    const snapshot = clone(state)
    engine.save(state)
    expect(state).toEqual(snapshot)
  })
})

describe('restore', () => {
  it('round-trips a state', () => {
    const engine = newEngine()
    const { state } = play(engine, startState(engine, 9), WALKTHROUGH_COMMANDS.slice(0, 8))
    const restored = engine.restore(engine.save(state))
    expect(restored.ok).toBe(true)
    if (restored.ok) {
      expect(restored.state).toEqual(state)
      expect(Array.isArray(restored.output)).toBe(true)
    }
  })

  it('save mid-walkthrough, restore, finish: same final state as an uninterrupted run', () => {
    const uninterrupted = playFromStart(WALKTHROUGH_COMMANDS, 1)

    const engine = newEngine()
    const first = play(engine, startState(engine, 1), WALKTHROUGH_COMMANDS.slice(0, LIGHT_INDEX + 1))
    const data = engine.save(first.state)

    const freshEngine = newEngine()
    const restored = freshEngine.restore(data)
    expect(restored.ok).toBe(true)
    if (!restored.ok) return
    const finished = play(freshEngine, restored.state, WALKTHROUGH_COMMANDS.slice(LIGHT_INDEX + 1))

    expect(finished.state).toEqual(uninterrupted.state)
    expect(finished.state.ended).toBe('won')
    expect(finished.state.score).toBe(15)
    expect(finished.outputs).toEqual(uninterrupted.outputs.slice(LIGHT_INDEX + 1))
  })

  it('the save command effect carries data that restore accepts', () => {
    const engine = newEngine()
    const { state } = play(engine, startState(engine), ['e', 'take lantern'])
    const result = engine.step(state, 'save')
    expect(includes(result.output, 'saved')).toBe(true)
    const effect = result.effects[0]
    expect(effect.kind).toBe('save')
    if (effect.kind !== 'save') return
    const restored = engine.restore(effect.data)
    expect(restored.ok).toBe(true)
    if (restored.ok) expect(restored.state).toEqual(state)
  })

  it('preserves rng so dark moves after restore match an uninterrupted run', () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const engine = newEngine()
      const base = play(engine, startState(engine, seed), ['n', 'd']).state
      const direct = play(engine, base, ['e', 'w', 'e', 'w'])
      const restored = engine.restore(engine.save(base))
      if (!restored.ok) throw new Error(restored.message)
      const viaSave = play(engine, restored.state, ['e', 'w', 'e', 'w'])
      expect(viaSave.state).toEqual(direct.state)
      expect(viaSave.outputs).toEqual(direct.outputs)
    }
  })
})

describe('restore rejects bad data without throwing', () => {
  const state = startState(newEngine())

  it('malformed JSON', () => expectRejected('{not json'))
  it('empty string', () => expectRejected(''))
  it('JSON that is not an object', () => {
    expectRejected('null')
    expectRejected('42')
    expectRejected('"text"')
    expectRejected('[]')
  })
  it('missing state', () => expectRejected(JSON.stringify({ saveVersion: 1, worldId: 'slice', worldVersion: 1 })))
  it('wrong saveVersion', () => expectRejected(envelopeOf(state, { saveVersion: 2 })))
  it('missing saveVersion', () => expectRejected(JSON.stringify({ worldId: 'slice', worldVersion: 1, state })))
  it('wrong worldId', () => expectRejected(envelopeOf(state, { worldId: 'other' })))
  it('wrong worldVersion', () => expectRejected(envelopeOf(state, { worldVersion: 2 })))
  it('unknown item id in state.items', () => {
    const bad = clone(state)
    bad.items.phantom_item = 'shed'
    expectRejected(envelopeOf(bad))
  })
  it('missing item entry', () => {
    const bad = clone(state)
    delete bad.items.geode
    expectRejected(envelopeOf(bad))
  })
  it('unknown room as current location', () => {
    expectRejected(envelopeOf({ ...clone(state), location: 'nowhere_land' }))
  })
  it('item located in an unknown room', () => {
    const bad = clone(state)
    bad.items.lantern = 'atlantis'
    expectRejected(envelopeOf(bad))
  })
  it('state.worldId disagreeing with the envelope', () => {
    expectRejected(envelopeOf({ ...clone(state), worldId: 'other' }))
  })

  it('a rejected restore leaves a usable engine', () => {
    const engine = newEngine()
    expect(engine.restore('garbage').ok).toBe(false)
    const result = engine.restore(engine.save(state))
    expect(result.ok).toBe(true)
  })
})

describe('save validation: hardening', () => {
  function withState(patch: (state: Record<string, unknown>) => void): string {
    const state = clone(startState(newEngine())) as unknown as Record<string, unknown>
    patch(state)
    return envelopeOf(state)
  }
  const itemsOf = (state: Record<string, unknown>) => state.items as Record<string, string>

  it('rejects inherited prototype names as locations', () => {
    expectRejected(withState((state) => { state.location = 'constructor' }))
    expectRejected(withState((state) => { state.location = '__proto__' }))
    expectRejected(withState((state) => { state.location = 'toString' }))
  })
  it('rejects inherited prototype names as containers, visited rooms and lit items', () => {
    expectRejected(withState((state) => { itemsOf(state).geode = 'in:constructor' }))
    expectRejected(withState((state) => { itemsOf(state).geode = 'in:__proto__' }))
    expectRejected(withState((state) => { state.visited = ['constructor'] }))
    expectRejected(withState((state) => { state.lit = ['__proto__'] }))
    expectRejected(withState((state) => { state.lastItem = 'constructor' }))
  })
  it('rejects self-containment, cycles and non-container parents', () => {
    expectRejected(withState((state) => { itemsOf(state).lantern = 'in:lantern' }))
    expectRejected(withState((state) => {
      itemsOf(state).tin_box = 'in:ranger_note'
      itemsOf(state).ranger_note = 'in:tin_box'
    }))
    expectRejected(withState((state) => { itemsOf(state).lantern = 'in:geode' }))
  })
  it('rejects non-integer or out-of-range rng and turns', () => {
    expectRejected(withState((state) => { state.rng = 1.5 }))
    expectRejected(withState((state) => { state.rng = -1 }))
    expectRejected(withState((state) => { state.rng = 2 ** 32 }))
    expectRejected(withState((state) => { state.turns = -3 }))
    expectRejected(withState((state) => { state.turns = 2.5 }))
  })
})
