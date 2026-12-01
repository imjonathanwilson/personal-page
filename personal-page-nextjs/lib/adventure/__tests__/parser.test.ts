import { describe, expect, it } from 'vitest'
import { parse } from '../index.ts'
import { sliceWorld } from '../worlds/slice/index.ts'
import { clone, deepFreeze, includes, newEngine, play, shedState, startState } from './helpers.ts'

function parseInShed(input: string) {
  const { state } = shedState()
  return parse(input, state, sliceWorld)
}

function expectCommand(input: string) {
  const result = parseInShed(input)
  expect(result.ok, `"${input}" should parse`).toBe(true)
  if (!result.ok) throw new Error(result.message)
  return result.command
}

describe('parser: directions', () => {
  const cases: Array<[string, string]> = [
    ['n', 'north'], ['s', 'south'], ['e', 'east'], ['w', 'west'],
    ['ne', 'northeast'], ['nw', 'northwest'], ['se', 'southeast'], ['sw', 'southwest'],
    ['u', 'up'], ['d', 'down'], ['north', 'north'], ['down', 'down'],
    ['go east', 'east'], ['go w', 'west'], ['in', 'in'], ['out', 'out'],
  ]
  for (const [input, direction] of cases) {
    it(`"${input}" is a go ${direction}`, () => {
      const command = expectCommand(input)
      expect(command.verb).toBe('go')
      expect(command.direction).toBe(direction)
    })
  }
})

describe('parser: synonyms', () => {
  it.each([
    ['l', 'look'], ['i', 'inventory'], ['inv', 'inventory'], ['z', 'wait'], ['q', 'quit'],
  ])('"%s" means %s', (input, verb) => {
    expect(expectCommand(input).verb).toBe(verb)
  })

  it.each(['get lantern', 'grab lantern', 'pick up lantern', 'take lantern'])('"%s" is take lantern', (input) => {
    const command = expectCommand(input)
    expect(command.verb).toBe('take')
    expect(command.direct).toBe('lantern')
  })

  it.each(['x lantern', 'examine lantern', 'look at lantern'])('"%s" is examine lantern', (input) => {
    const command = expectCommand(input)
    expect(command.verb).toBe('examine')
    expect(command.direct).toBe('lantern')
  })

  it.each(['turn on lantern', 'switch on lantern', 'light lantern'])('"%s" is light lantern', (input) => {
    const command = expectCommand(input)
    expect(command.verb).toBe('light')
    expect(command.direct).toBe('lantern')
  })

  it.each(['put out lantern', 'turn off lantern', 'extinguish lantern'])('"%s" is extinguish lantern', (input) => {
    const command = expectCommand(input)
    expect(command.verb).toBe('extinguish')
    expect(command.direct).toBe('lantern')
  })

  it('lamp is a noun synonym for lantern', () => {
    expect(expectCommand('take lamp').direct).toBe('lantern')
  })
})

describe('parser: normalisation', () => {
  it('ignores articles', () => {
    expect(expectCommand('take the brass key').direct).toBe('brass_key')
    expect(expectCommand('take a lantern').direct).toBe('lantern')
    expect(expectCommand('take an iron key').direct).toBe('iron_key')
  })

  it('ignores case, punctuation and surrounding whitespace', () => {
    const command = expectCommand('  TAKE, the Lantern!!  ')
    expect(command.verb).toBe('take')
    expect(command.direct).toBe('lantern')
  })

  it('keeps the trimmed original input as raw', () => {
    expect(expectCommand('  take lantern  ').raw).toBe('take lantern')
  })

  it('does not mutate a frozen state', () => {
    const { state } = shedState()
    deepFreeze(state)
    expect(() => parse('take lantern', state, sliceWorld)).not.toThrow()
  })
})

describe('parser: objects', () => {
  it('"take all" sets all', () => {
    const command = expectCommand('take all')
    expect(command.verb).toBe('take')
    expect(command.all).toBe(true)
  })

  it('"drop all" sets all', () => {
    const command = expectCommand('drop all')
    expect(command.verb).toBe('drop')
    expect(command.all).toBe(true)
  })

  it('"unlock box with brass key" has direct, preposition and indirect', () => {
    const command = expectCommand('unlock box with brass key')
    expect(command.verb).toBe('unlock')
    expect(command.direct).toBe('tin_box')
    expect(command.preposition).toBe('with')
    expect(command.indirect).toBe('brass_key')
  })

  it('"put brass key in box" has direct, preposition and indirect', () => {
    const command = expectCommand('put brass key in box')
    expect(command.verb).toBe('put')
    expect(command.direct).toBe('brass_key')
    expect(command.preposition).toBe('in')
    expect(command.indirect).toBe('tin_box')
  })

  it('"it" resolves to state.lastItem', () => {
    const { state } = shedState()
    const result = parse('take it', { ...state, lastItem: 'lantern' }, sliceWorld)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.command.direct).toBe('lantern')
  })

  it('"it" with no last item fails', () => {
    const { state } = shedState()
    const result = parse('take it', { ...state, lastItem: null }, sliceWorld)
    expect(result.ok).toBe(false)
  })

  it('"take brass key" resolves via adjective', () => {
    expect(expectCommand('take brass key').direct).toBe('brass_key')
  })

  it('"take iron key" resolves via adjective', () => {
    expect(expectCommand('take iron key').direct).toBe('iron_key')
  })

  it('"small box" resolves to the tin box', () => {
    expect(expectCommand('examine small box').direct).toBe('tin_box')
  })
})

describe('parser: failures do not advance turns', () => {
  it('unknown verb', () => {
    const { state } = shedState()
    const result = parse('frobnicate lantern', state, sliceWorld)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message.toLowerCase()).toContain("don't know the word")

    const engine = newEngine()
    const step = engine.step(state, 'frobnicate lantern')
    expect(includes(step.output, "don't know the word")).toBe(true)
    expect(step.state.turns).toBe(state.turns)
  })

  it('unknown noun', () => {
    const { engine, state } = shedState()
    const result = parse('take dragon', state, sliceWorld)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message.toLowerCase()).toContain("you can't see")
    const step = engine.step(state, 'take dragon')
    expect(includes(step.output, "you can't see")).toBe(true)
    expect(step.state.turns).toBe(state.turns)
  })

  it('known item that is not in scope', () => {
    const { engine, state } = shedState()
    const result = parse('take geode', state, sliceWorld)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message.toLowerCase()).toContain("you can't see")
    const step = engine.step(state, 'take geode')
    expect(includes(step.output, "you can't see")).toBe(true)
    expect(step.state.turns).toBe(state.turns)
    expect(step.state.items.geode).toBe('grotto')
  })

  it('item inside a closed container is not in scope', () => {
    const { engine, state } = shedState()
    const step = engine.step(state, 'take note')
    expect(includes(step.output, "you can't see")).toBe(true)
    expect(step.state.turns).toBe(state.turns)
    expect(step.state.items.ranger_note).toBe('in:tin_box')
  })

  it('ambiguous "take key" in the shed asks which', () => {
    const { engine, state } = shedState()
    const result = parse('take key', state, sliceWorld)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.message.toLowerCase().startsWith('which do you mean')).toBe(true)
      expect(result.message.toLowerCase()).toContain('brass')
      expect(result.message.toLowerCase()).toContain('iron')
    }
    const step = engine.step(state, 'take key')
    expect(includes(step.output, 'which do you mean')).toBe(true)
    expect(step.state.turns).toBe(state.turns)
    expect(step.state.items.brass_key).toBe('shed')
    expect(step.state.items.iron_key).toBe('shed')
  })

  it('"key" is unambiguous once only one key is in scope', () => {
    const { engine, state } = shedState()
    const taken = play(engine, state, ['take brass key']).state
    const iron = { ...clone(taken), items: { ...clone(taken).items, iron_key: 'nowhere' as const } }
    const result = parse('examine key', iron, sliceWorld)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.command.direct).toBe('brass_key')
  })

  it('empty input does not throw or advance turns', () => {
    const engine = newEngine()
    const state = startState(engine)
    const step = engine.step(state, '')
    expect(step.state.turns).toBe(state.turns)
  })
})

describe('parser through the engine', () => {
  it('take all picks up portable items only', () => {
    const { engine, state } = shedState()
    const after = engine.step(state, 'take all')
    expect(after.state.items.lantern).toBe('inventory')
    expect(after.state.items.brass_key).toBe('inventory')
    expect(after.state.items.iron_key).toBe('inventory')
    expect(after.state.items.tin_box).toBe('shed')
    expect(after.state.items.ranger_note).toBe('in:tin_box')
    expect(after.state.turns).toBe(state.turns + 1)
  })

  it('drop all empties the inventory into the room', () => {
    const { engine, state } = shedState()
    const held = engine.step(state, 'take all').state
    const dropped = engine.step(held, 'drop all')
    expect(dropped.state.items.lantern).toBe('shed')
    expect(dropped.state.items.brass_key).toBe('shed')
    expect(dropped.state.items.iron_key).toBe('shed')
  })

  it('"it" refers to the last item referred to', () => {
    const { engine, state } = shedState()
    const after = play(engine, state, ['take lantern', 'light it']).state
    expect(after.lit).toContain('lantern')
  })

  it('"take it" after examining', () => {
    const { engine, state } = shedState()
    const after = play(engine, state, ['examine lantern', 'take it']).state
    expect(after.items.lantern).toBe('inventory')
  })

  it('synonyms behave identically to canonical commands', () => {
    const { engine, state } = shedState()
    for (const input of ['get lantern', 'grab lantern', 'pick up the lantern', 'take lamp']) {
      expect(engine.step(state, input).state.items.lantern).toBe('inventory')
    }
    const held = engine.step(state, 'take lantern').state
    for (const input of ['turn on lantern', 'switch on lantern', 'light lantern']) {
      expect(engine.step(held, input).state.lit).toContain('lantern')
    }
    const lit = engine.step(held, 'light lantern').state
    for (const input of ['put out lantern', 'turn off lantern', 'extinguish lantern']) {
      expect(engine.step(lit, input).state.lit).not.toContain('lantern')
    }
    expect(engine.step(state, 'x lantern').output).toEqual(engine.step(state, 'examine lantern').output)
    expect(engine.step(state, 'look at lantern').output).toEqual(engine.step(state, 'examine lantern').output)
    expect(engine.step(state, 'i').output).toEqual(engine.step(state, 'inventory').output)
    expect(engine.step(state, 'l').output).toEqual(engine.step(state, 'look').output)
  })

  it('direction abbreviations move the player', () => {
    const engine = newEngine()
    const start = startState(engine)
    expect(engine.step(start, 'e').state.location).toBe('shed')
    expect(engine.step(start, 'east').state.location).toBe('shed')
    expect(engine.step(start, 'go east').state.location).toBe('shed')
    expect(engine.step(start, 'n').state.location).toBe('cave_mouth')
  })

  it('a blocked direction keeps the player in place', () => {
    const engine = newEngine()
    const start = startState(engine)
    const step = engine.step(start, 'w')
    expect(step.state.location).toBe('trailhead')
    expect(step.output.length).toBeGreaterThan(0)
  })

  it('unlocking with the wrong key leaves the box closed', () => {
    const { engine, state } = shedState()
    const after = play(engine, state, ['take iron key', 'unlock box with iron key', 'open box', 'take note']).state
    expect(after.items.ranger_note).toBe('in:tin_box')
  })

  it('the box cannot be taken', () => {
    const { engine, state } = shedState()
    const after = engine.step(state, 'take box').state
    expect(after.items.tin_box).toBe('shed')
  })
})

describe('parser: prototype keys', () => {
  for (const input of ['constructor', 'go constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    it(`"${input}" is an unknown word and does not advance turns`, () => {
      const { engine, state } = shedState()
      const result = engine.step(state, input)
      expect(includes(result.output, "don't know the word") || includes(result.output, "you can't go that way")).toBe(true)
      expect(result.state.turns).toBe(state.turns)
    })
  }
  it('bare "constructor" is not parsed as a direction', () => {
    const result = parseInShed('constructor')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message.toLowerCase()).toContain("don't know the word")
  })
})
