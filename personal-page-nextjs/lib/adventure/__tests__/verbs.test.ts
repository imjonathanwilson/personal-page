import { describe, expect, it } from 'vitest'
import { includes, shedCarrying, shedState } from './helpers.ts'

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

  it.each(cases)('"%s" prints the neutral default, advances a turn and changes no item or location', (command, expected) => {
    const { engine, state } = shedCarrying()
    const result = engine.step(state, command)
    expect(includes(result.output, expected)).toBe(true)
    expect(result.state.turns).toBe(state.turns + 1)
    expect(result.state.items).toEqual(state.items)
    expect(result.state.location).toBe(state.location)
  })

  it('"turn on"/"turn off" still map to light/extinguish', () => {
    const { engine, state } = shedCarrying()
    const lit = engine.step(state, 'turn on lantern')
    expect(lit.state.lit).toContain('lantern')
    const off = engine.step(lit.state, 'turn off lantern')
    expect(off.state.lit).not.toContain('lantern')
  })

  it('synonyms of say are accepted', () => {
    const { engine, state } = shedCarrying()
    expect(includes(engine.step(state, 'shout hello').output, 'You say "hello" out loud')).toBe(true)
  })
})

describe('required objects and scope', () => {
  const needsObject = ['give', 'attack', 'kill', 'hit', 'fight', 'eat', 'drink', 'pour', 'push', 'press', 'pull', 'move', 'turn', 'search', 'throw']

  it.each(needsObject)('bare "%s" fails to parse without a turn', (verb) => {
    const { engine, state } = shedCarrying()
    const result = engine.step(state, verb)
    expect(result.state.turns).toBe(state.turns)
    expect(result.output.length).toBeGreaterThan(0)
  })

  it.each(['eat geode', 'attack geode', 'search geode', 'give lantern to geode'])(
    '"%s" with an out-of-scope item fails without a turn',
    (command) => {
      const { engine, state } = shedCarrying()
      expect(engine.step(state, command).state.turns).toBe(state.turns)
    },
  )
})

describe('throw', () => {
  it.each(['throw lantern', 'throw lantern at box'])('"%s" moves the item from inventory into the current room', (command) => {
    const { engine, state } = shedCarrying()
    expect(state.items.lantern).toBe('inventory')
    const result = engine.step(state, command)
    expect(includes(result.output, 'thrown.')).toBe(true)
    expect(result.state.items.lantern).toBe('shed')
    expect(result.state.turns).toBe(state.turns + 1)
  })

  it('throwing something you do not hold does not move it', () => {
    const { engine, state } = shedState()
    const result = engine.step(state, 'throw lantern')
    expect(result.state.items.lantern).not.toBe('inventory')
    expect(includes(result.output, 'thrown.')).toBe(false)
  })
})
