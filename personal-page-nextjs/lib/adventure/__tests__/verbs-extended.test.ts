import { describe, expect, it } from 'vitest'
import { clone, includes, newEngine, play, shedState, startState } from './helpers.ts'

/** Shed state with lantern and brass key taken (items in inventory). */
function carrying() {
  const { engine, state } = shedState()
  return { engine, state: play(engine, state, ['take lantern', 'take brass key']).state }
}

describe('stub verbs: default messages and turn advance', () => {
  const cases: Array<[string, string]> = [
    ['give lantern to box', 'nobody here seems interested'],
    ['attack box', "violence isn't the answer"],
    ['kill box', "violence isn't the answer"],
    ['hit box', "violence isn't the answer"],
    ['fight box', "violence isn't the answer"],
    ['eat lantern', "that's not something you can eat"],
    ['drink lantern', "you can't drink that"],
    ['fill lantern', "you can't fill that"],
    ['fill lantern with box', "you can't fill that"],
    ['pour lantern', "there's nothing to pour"],
    ['push box', 'nothing happens'],
    ['press box', 'nothing happens'],
    ['pull box', 'nothing happens'],
    ['move box', 'nothing happens'],
    ['turn box', 'nothing happens'],
    ['climb', "you can't climb that"],
    ['climb box', "you can't climb that"],
    ['jump', 'you jump on the spot. nothing happens'],
    ['listen', 'you hear nothing unusual'],
    ['smell', 'you smell nothing unusual'],
    ['search box', 'you find nothing of interest'],
  ]

  it.each(cases)('"%s" prints the neutral default and advances a turn', (command, expected) => {
    const { engine, state } = carrying()
    const result = engine.step(state, command)
    expect(includes(result.output, expected)).toBe(true)
    expect(result.state.turns).toBe(state.turns + 1)
  })

  it('"turn on"/"turn off" still map to light/extinguish', () => {
    const { engine, state } = carrying()
    const lit = engine.step(state, 'turn on lantern')
    expect(lit.state.lit).toContain('lantern')
    const off = engine.step(lit.state, 'turn off lantern')
    expect(off.state.lit).not.toContain('lantern')
  })

  it('stub verbs do not change items or location', () => {
    const { engine, state } = carrying()
    const result = engine.step(state, 'attack box')
    expect(result.state.items).toEqual(state.items)
    expect(result.state.location).toBe(state.location)
  })

  it('synonyms of say are accepted', () => {
    const { engine, state } = carrying()
    expect(includes(engine.step(state, 'shout hello').output, 'You say "hello" out loud')).toBe(true)
  })
})

describe('required objects and scope', () => {
  const needsObject = ['give', 'attack', 'kill', 'hit', 'fight', 'eat', 'drink', 'pour', 'push', 'press', 'pull', 'move', 'turn', 'search', 'throw']

  it.each(needsObject)('bare "%s" fails to parse without a turn', (verb) => {
    const { engine, state } = carrying()
    const result = engine.step(state, verb)
    expect(result.state.turns).toBe(state.turns)
    expect(result.output.length).toBeGreaterThan(0)
  })

  it.each(['eat geode', 'attack geode', 'search geode'])('"%s" with an out-of-scope item fails without a turn', (command) => {
    const { engine, state } = carrying()
    const result = engine.step(state, command)
    expect(result.state.turns).toBe(state.turns)
  })

  it('give with an unknown indirect object fails without a turn', () => {
    const { engine, state } = carrying()
    const result = engine.step(state, 'give lantern to geode')
    expect(result.state.turns).toBe(state.turns)
  })

  it('give X to Y parses an indirect and runs the default', () => {
    const { engine, state } = carrying()
    const result = engine.step(state, 'give lantern to box')
    expect(includes(result.output, 'nobody here seems interested')).toBe(true)
    expect(result.state.items.lantern).toBe('inventory')
  })
})

describe('throw', () => {
  it('moves the item from inventory into the current room', () => {
    const { engine, state } = carrying()
    expect(state.items.lantern).toBe('inventory')
    const result = engine.step(state, 'throw lantern')
    expect(includes(result.output, 'thrown.')).toBe(true)
    expect(result.state.items.lantern).toBe('shed')
    expect(result.state.turns).toBe(state.turns + 1)
  })

  it('"throw X at Y" also lands the item in the room', () => {
    const { engine, state } = carrying()
    const result = engine.step(state, 'throw lantern at box')
    expect(result.state.items.lantern).toBe('shed')
    expect(includes(result.output, 'thrown.')).toBe(true)
  })

  it('throwing something you do not hold does not move it', () => {
    const { engine, state } = shedState()
    const result = engine.step(state, 'throw lantern')
    expect(result.state.items.lantern).not.toBe('inventory')
    expect(includes(result.output, 'thrown.')).toBe(false)
  })
})

describe('typed engine state', () => {
  it('starts with empty containers, no moved items and verbose false', () => {
    const state = startState()
    expect(state.containers).toEqual({})
    expect(state.moved).toEqual([])
    expect(state.verbose).toBe(false)
    expect(state.flags).toEqual({})
  })

  it('unlock then open box update state.containers', () => {
    const { engine, state } = carrying()
    const unlocked = engine.step(state, 'unlock box with brass key').state
    expect(unlocked.containers.tin_box.locked).toBe(false)
    const opened = engine.step(unlocked, 'open box').state
    expect(opened.containers.tin_box.open).toBe(true)
    expect(opened.containers.tin_box.locked).toBe(false)
    const closed = engine.step(opened, 'close box').state
    expect(closed.containers.tin_box.open).toBe(false)
  })

  it('a locked box cannot be opened and stays closed', () => {
    const { engine, state } = shedState()
    const result = engine.step(state, 'open box')
    expect(result.state.containers.tin_box?.open ?? false).toBe(false)
  })

  it('take lantern records it in state.moved', () => {
    const { engine, state } = shedState()
    expect(state.moved).not.toContain('lantern')
    const taken = engine.step(state, 'take lantern').state
    expect(taken.moved).toContain('lantern')
    const again = engine.step(taken, 'drop lantern')
    expect(again.state.moved.filter((id) => id === 'lantern')).toHaveLength(1)
  })

  it('initialText is no longer shown once an item has been moved', () => {
    const { engine, state } = shedState()
    const taken = play(engine, state, ['take lantern', 'drop lantern']).state
    const look = engine.step(taken, 'look')
    expect(includes(look.output, 'hangs from a nail')).toBe(false)
  })

  it('verbose and brief toggle state.verbose without a turn', () => {
    const { engine, state } = shedState()
    const verbose = engine.step(state, 'verbose')
    expect(verbose.state.verbose).toBe(true)
    expect(verbose.state.turns).toBe(state.turns)
    const brief = engine.step(verbose.state, 'brief')
    expect(brief.state.verbose).toBe(false)
  })

  it('verbose mode shows full descriptions on revisit, brief does not', () => {
    const { engine, state } = shedState()
    const brief = engine.step(engine.step(state, 'w').state, 'e')
    expect(includes(brief.output, 'rain has worked its way')).toBe(false)
    const verboseState = engine.step(state, 'verbose').state
    const verbose = engine.step(engine.step(verboseState, 'w').state, 'e')
    expect(includes(verbose.output, 'rain has worked its way')).toBe(true)
  })

  it('first visit to a room is based on state.visited', () => {
    const { engine, state } = shedState()
    expect(state.visited).toContain('shed')
    const revisit = play(engine, state, ['w', 'e'])
    expect(includes(revisit.outputs[1], 'rain has worked its way')).toBe(false)
    const north = engine.step(engine.step(state, 'w').state, 'n')
    expect(includes(north.output, 'daylight reaches')).toBe(true)
    expect(north.state.visited).toContain('cave_mouth')
  })
})

describe('save/restore validates the new fields', () => {
  function envelope(patch: (state: Record<string, unknown>) => void): string {
    const state = clone(startState()) as unknown as Record<string, unknown>
    patch(state)
    return JSON.stringify({ saveVersion: 1, worldId: 'slice', worldVersion: 1, state })
  }

  function rejected(patch: (state: Record<string, unknown>) => void) {
    const engine = newEngine()
    let result: ReturnType<typeof engine.restore> | undefined
    expect(() => { result = engine.restore(envelope(patch)) }).not.toThrow()
    expect(result?.ok).toBe(false)
  }

  function accepted(patch: (state: Record<string, unknown>) => void) {
    expect(newEngine().restore(envelope(patch)).ok).toBe(true)
  }

  it('accepts valid typed fields', () => {
    accepted((state) => {
      state.containers = { tin_box: { open: true, locked: false } }
      state.moved = ['lantern']
      state.verbose = true
      state.flags = { a: true, b: 3, c: 'text' }
    })
  })

  it('rejects containers that are unknown, non-container items, or inherited names', () => {
    rejected((state) => { state.containers = { phantom: { open: true, locked: false } } })
    rejected((state) => { state.containers = { lantern: { open: true, locked: false } } })
    rejected((state) => { state.containers = { constructor: { open: true, locked: false } } })
    rejected((state) => { state.containers = JSON.parse('{"__proto__":{"open":true,"locked":false}}') })
  })

  it('rejects container values that are not booleans', () => {
    rejected((state) => { state.containers = { tin_box: { open: 'yes', locked: false } } })
    rejected((state) => { state.containers = { tin_box: { open: true, locked: 0 } } })
    rejected((state) => { state.containers = { tin_box: { open: true } } })
    rejected((state) => { state.containers = { tin_box: null } })
    rejected((state) => { state.containers = [] })
    rejected((state) => { state.containers = null })
  })

  it('rejects moved entries that are unknown, inherited, non-strings, or moved not an array', () => {
    rejected((state) => { state.moved = ['phantom'] })
    rejected((state) => { state.moved = ['constructor'] })
    rejected((state) => { state.moved = [1] })
    rejected((state) => { state.moved = 'lantern' })
  })

  it('rejects verbose that is not a boolean', () => {
    rejected((state) => { state.verbose = 'true' })
    rejected((state) => { state.verbose = 1 })
    rejected((state) => { delete state.verbose })
  })

  it('rejects flags whose values are not boolean, number or string', () => {
    rejected((state) => { state.flags = { thing: null } })
    rejected((state) => { state.flags = { thing: { nested: true } } })
    rejected((state) => { state.flags = { thing: [1] } })
    rejected((state) => { state.flags = [] })
  })

  it('round-trips containers, moved and verbose from real play', () => {
    const { engine, state } = carrying()
    const played = play(engine, state, ['unlock box with brass key', 'open box', 'verbose']).state
    const restored = engine.restore(engine.save(played))
    expect(restored.ok).toBe(true)
    if (restored.ok) expect(restored.state).toEqual(played)
  })
})
