import { describe, expect, it } from 'vitest'
import { clone, deepFreeze, newEngine, play, startState } from './helpers.ts'
import type { GameState } from '../types.ts'

const engine = newEngine()

/** In the shed with the shed items in reach. */
function inShed(): GameState {
  return play(engine, startState(engine), ['e']).state
}

describe('answering a clarification', () => {
  it('fills in an ambiguous noun from an adjective', () => {
    const asked = engine.step(inShed(), 'take key')
    expect(asked.output.join(' ')).toContain('Which do you mean, the brass key or the iron key?')
    expect(asked.output.join(' ')).not.toContain('whole command')
    expect(asked.state.pending).not.toBeNull()
    const answered = engine.step(asked.state, 'iron')
    expect(answered.state.items.iron_key).toBe('inventory')
    expect(answered.state.items.brass_key).toBe('shed')
    expect(answered.state.pending).toBeNull()
    expect(answered.state.turns).toBe(asked.state.turns + 1)
  })

  it('accepts a full noun phrase as the answer', () => {
    const asked = engine.step(inShed(), 'take key')
    expect(engine.step(asked.state, 'the brass key').state.items.brass_key).toBe('inventory')
  })

  it('keeps asking when the answer is still ambiguous, then accepts a good one', () => {
    const asked = engine.step(inShed(), 'take key')
    const again = engine.step(asked.state, 'key')
    expect(again.output.join(' ')).toContain('Which do you mean')
    expect(again.state.pending).not.toBeNull()
    expect(engine.step(again.state, 'brass').state.items.brass_key).toBe('inventory')
  })

  it('fills in a missing object', () => {
    const asked = engine.step(inShed(), 'take')
    expect(asked.output).toEqual(['What do you want to take?'])
    expect(asked.state.pending).not.toBeNull()
    const answered = engine.step(asked.state, 'lantern')
    expect(answered.state.items.lantern).toBe('inventory')
    expect(answered.state.pending).toBeNull()
  })

  it('fills in the indirect object of unlock', () => {
    const held = play(engine, inShed(), ['take brass key']).state
    const asked = engine.step(held, 'unlock box')
    expect(asked.output[0]).toBe('What do you want to unlock it with?')
    const answered = engine.step(asked.state, 'brass key')
    expect(answered.state.containers.tin_box?.locked).toBe(false)
    expect(answered.state.pending).toBeNull()
  })

  it('rejects an answer outside the offered candidates', () => {
    const asked = engine.step(inShed(), 'take key')
    const answered = engine.step(asked.state, 'lantern')
    expect(answered.state.items.lantern).toBe('shed')
    expect(answered.state.pending).toBeNull()
  })

  it('clears pending on unrelated input and never carries it to another command', () => {
    const asked = engine.step(inShed(), 'take key')
    const other = engine.step(asked.state, 'look')
    expect(other.state.pending).toBeNull()
    const later = engine.step(other.state, 'iron')
    expect(later.output[0]).toContain('iron')
    expect(later.state.items.iron_key).toBe('shed')
  })

  it('a complete command wins over the answer reading', () => {
    const asked = engine.step(inShed(), 'take key')
    const answered = engine.step(asked.state, 'take lantern')
    expect(answered.state.items.lantern).toBe('inventory')
    expect(answered.state.items.brass_key).toBe('shed')
  })
})

describe('again', () => {
  it('repeats the last command', () => {
    const state = play(engine, inShed(), ['take lantern', 'drop lantern']).state
    const result = engine.step(state, 'again')
    expect(result.state.items.lantern).toBe('shed')
    const taken = engine.step(engine.step(state, 'take lantern').state, 'g')
    expect(taken.state.turns).toBe(state.turns + 2)
  })

  it('repeats the earlier good command after an unparsed input', () => {
    const start = inShed()
    const moved = engine.step(start, 'wait').state
    const garbled = engine.step(moved, 'xyzzy').state
    expect(garbled.lastCommand).toBe('wait')
    expect(engine.step(garbled, 'again').state.turns).toBe(moved.turns + 1)
  })

  it('is not overwritten by meta commands', () => {
    const state = engine.step(inShed(), 'wait').state
    const after = play(engine, state, ['score', 'verbose', 'save', 'restart']).state
    expect(after.lastCommand).toBe('wait')
  })

  it('with nothing to repeat prints a message and costs no turn', () => {
    const start = startState(engine)
    const result = engine.step(start, 'again')
    expect(result.output).toHaveLength(1)
    expect(result.state.turns).toBe(0)
    expect(result.state.lastCommand).toBeNull()
  })

  it('does not repeat an answered clarification as a question', () => {
    const asked = engine.step(inShed(), 'take key')
    const answered = engine.step(asked.state, 'iron')
    expect(answered.state.lastCommand).toContain('iron')
    expect(engine.step(answered.state, 'again').state.pending).toBeNull()
  })
})

describe('state plumbing', () => {
  it('starts with both fields empty', () => {
    const state = startState(engine)
    expect(state.pending).toBeNull()
    expect(state.lastCommand).toBeNull()
  })

  it('save and restore round-trip keeps the fields', () => {
    const asked = engine.step(play(engine, inShed(), ['wait']).state, 'take key').state
    const restored = engine.restore(engine.save(asked))
    expect(restored.ok).toBe(true)
    if (restored.ok) {
      expect(restored.state.pending).toEqual(asked.pending)
      expect(restored.state.lastCommand).toBe('wait')
      expect(engine.step(restored.state, 'iron').state.items.iron_key).toBe('inventory')
    }
  })

  it('rejects malformed fields', () => {
    const good = clone(inShed())
    const bad: Array<Record<string, unknown>> = [
      { lastCommand: 5 },
      { pending: 'x' },
      { pending: { raw: 'a', before: 'b', after: 'c' } },
      { pending: { raw: 'a', before: 'b', after: 3, candidates: null } },
      { pending: { raw: 'a', before: 'b', after: 'c', candidates: ['constructor'] } },
    ]
    for (const patch of bad) {
      const data = JSON.stringify({ saveVersion: 1, worldId: 'slice', worldVersion: 1, state: { ...good, ...patch } })
      expect(engine.restore(data).ok).toBe(false)
    }
    const missing: Record<string, unknown> = { ...good }
    delete missing.pending
    expect(engine.restore(JSON.stringify({ saveVersion: 1, worldId: 'slice', worldVersion: 1, state: missing })).ok).toBe(false)
  })

  it('does not mutate the input state', () => {
    const asked = engine.step(inShed(), 'take key').state
    const frozen = deepFreeze(clone(asked))
    for (const input of ['iron', 'again', 'look', 'xyzzy', 'take']) {
      expect(() => engine.step(frozen, input)).not.toThrow()
    }
    expect(frozen).toEqual(asked)
  })
})
