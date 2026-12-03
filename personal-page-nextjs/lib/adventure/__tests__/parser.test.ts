import { describe, expect, it } from 'vitest'
import { createEngine, handled, parse } from '../index.ts'
import type { Engine, GameState, ItemDef, WorldDef } from '../types.ts'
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

// A fixture world with several bells, a lamp, a lantern and a shade, to exercise adjective + noun resolution.
function bell(id: string, adjective: string, portable: boolean): ItemDef {
  return {
    id,
    name: `a ${adjective} bell`,
    nouns: ['bell'],
    adjectives: [adjective],
    description: `The ${adjective} bell gleams.`,
    location: 'hall',
    portable,
  }
}

function plainItem(id: string, adjective: string, noun: string, description: string, location: string, portable: boolean): ItemDef {
  return { id, name: `a ${adjective} ${noun}`, nouns: [noun], adjectives: [adjective], description, location, portable }
}

const parserWorld: WorldDef = {
  id: 'parser-fixture',
  version: 1,
  title: 'Parser Fixture',
  intro: ['PARSER FIXTURE'],
  start: 'hall',
  treasureRoom: 'hall',
  scoreEvents: [],
  isWon: () => false,
  ending: ['The end.'],
  vocabulary: { ring: 'ring', kindle: 'kindle', offer: 'offer' },
  rooms: {
    hall: { id: 'hall', name: 'Bell Hall', description: 'A hall full of bells.', exits: {} },
  },
  items: {
    great_bell: bell('great_bell', 'great', false),
    middle_bell: bell('middle_bell', 'middle', false),
    small_bell: bell('small_bell', 'small', false),
    tuning_bell: { ...bell('tuning_bell', 'tuning', true), nouns: ['bell', 'chime'] },
    great_lamp: plainItem('great_lamp', 'great', 'lamp', 'A huge lamp bolted to the floor.', 'hall', false),
    brass_lantern: plainItem('brass_lantern', 'brass', 'lantern', 'A brass lantern.', 'inventory', true),
    pale_shade: plainItem('pale_shade', 'pale', 'shade', 'A pale shade drifts here.', 'hall', false),
  },
  onCommand: ({ state, command }) => {
    if (command.verb === 'ring' && command.direct) return handled(state, [`rang:${command.direct}`])
    if (command.verb === 'kindle' && command.direct) return handled(state, [`kindled:${command.direct}`])
    if (command.verb === 'offer' && command.direct && command.indirect) {
      return handled(state, [`offered:${command.direct}>${command.indirect}`])
    }
    return null
  },
}

describe('parser: adjective and noun phrases (fixture world)', () => {
  const bellEngine: Engine = createEngine(parserWorld)
  const run = (input: string, from?: GameState) => bellEngine.step(from ?? bellEngine.start(1).state, input)

  it.each([
    ['ring great bell', 'rang:great_bell'],
    ['ring small bell', 'rang:small_bell'],
    ['ring middle bell', 'rang:middle_bell'],
    ['ring chime', 'rang:tuning_bell'],
    ['kindle lamp', 'kindled:great_lamp'],
    ['kindle great lamp', 'kindled:great_lamp'],
    ['offer brass lantern to pale shade', 'offered:brass_lantern>pale_shade'],
    ['offer lantern to shade', 'offered:brass_lantern>pale_shade'],
    ['offer lantern to pale shade', 'offered:brass_lantern>pale_shade'],
  ])('world verb "%s" resolves to %s', (command, expected) => {
    expect(run(command).output.join('\n')).toContain(expected)
  })

  it.each(['ring bell', 'take bell'])('"%s" is ambiguous: it asks which one, costs no turn and changes nothing', (command) => {
    const state = bellEngine.start(1).state
    const result = run(command, state)
    expect(includes(result.output, 'which do you mean')).toBe(true)
    expect(result.output.join('\n')).not.toContain('rang:')
    expect(result.state.items).toEqual(state.items)
    expect(result.state.turns).toBe(state.turns)
  })

  it('an unknown adjective with a known noun does not silently pick another item', () => {
    expect(run('ring purple bell').output.join('\n')).not.toContain('rang:')
  })

  it.each([
    ['take tuning bell', 'tuning_bell', 'inventory'],
    ['drop brass lantern', 'brass_lantern', 'hall'],
  ])('built-in verb "%s" moves %s to %s', (command, itemId, location) => {
    expect(run(command).state.items[itemId]).toBe(location)
  })

  it.each([
    ['examine great bell', 'the great bell gleams'],
    ['examine lamp', 'huge lamp bolted'],
  ])('"%s" shows the matching description', (command, expected) => {
    expect(includes(run(command).output, expected)).toBe(true)
  })

  it('adjective resolution still works after another command has run', () => {
    const { state } = play(bellEngine, bellEngine.start(1).state, ['take tuning bell'])
    expect(run('drop tuning bell', state).state.items.tuning_bell).toBe('hall')
  })
})

describe('parser: answering a clarification', () => {
  function askedWhichKey() {
    const { engine, state } = shedState()
    return { engine, asked: engine.step(state, 'take key') }
  }

  it('asks "which", and an answer (adjective or full noun phrase) fills in the noun', () => {
    for (const [answer, picked, left] of [['iron', 'iron_key', 'brass_key'], ['the brass key', 'brass_key', 'iron_key']]) {
      const { engine, asked } = askedWhichKey()
      expect(asked.output.join(' ')).toContain('Which do you mean, the brass key or the iron key?')
      expect(asked.output.join(' ')).not.toContain('whole command')
      expect(asked.state.pending).not.toBeNull()
      const answered = engine.step(asked.state, answer)
      expect(answered.state.items[picked], answer).toBe('inventory')
      expect(answered.state.items[left], answer).toBe('shed')
      expect(answered.state.pending, answer).toBeNull()
      expect(answered.state.turns, answer).toBe(asked.state.turns + 1)
    }
  })

  it('keeps asking when the answer is still ambiguous, then accepts a good one', () => {
    const { engine, asked } = askedWhichKey()
    const again = engine.step(asked.state, 'key')
    expect(again.output.join(' ')).toContain('Which do you mean')
    expect(again.state.pending).not.toBeNull()
    expect(engine.step(again.state, 'brass').state.items.brass_key).toBe('inventory')
  })

  it('fills in a missing object', () => {
    const { engine, state } = shedState()
    const asked = engine.step(state, 'take')
    expect(asked.output).toEqual(['What do you want to take?'])
    expect(asked.state.pending).not.toBeNull()
    const answered = engine.step(asked.state, 'lantern')
    expect(answered.state.items.lantern).toBe('inventory')
    expect(answered.state.pending).toBeNull()
  })

  it('fills in the indirect object of unlock', () => {
    const { engine, state } = shedState()
    const held = play(engine, state, ['take brass key']).state
    const asked = engine.step(held, 'unlock box')
    expect(asked.output[0]).toBe('What do you want to unlock it with?')
    const answered = engine.step(asked.state, 'brass key')
    expect(answered.state.containers.tin_box?.locked).toBe(false)
    expect(answered.state.pending).toBeNull()
  })

  it('rejects an answer outside the offered candidates', () => {
    const { engine, asked } = askedWhichKey()
    const answered = engine.step(asked.state, 'lantern')
    expect(answered.state.items.lantern).toBe('shed')
    expect(answered.state.pending).toBeNull()
  })

  it('clears pending on unrelated input and never carries it to another command', () => {
    const { engine, asked } = askedWhichKey()
    const other = engine.step(asked.state, 'look')
    expect(other.state.pending).toBeNull()
    const later = engine.step(other.state, 'iron')
    expect(later.output[0]).toContain('iron')
    expect(later.state.items.iron_key).toBe('shed')
  })

  it('a complete command wins over the answer reading', () => {
    const { engine, asked } = askedWhichKey()
    const answered = engine.step(asked.state, 'take lantern')
    expect(answered.state.items.lantern).toBe('inventory')
    expect(answered.state.items.brass_key).toBe('shed')
  })
})

describe('parser: scenery fallback never hides a real item (ledger #12, fixture world)', () => {
  it('a word that names a real item is answered "can\'t see", not "scenery", even when the room text prints it', () => {
    const trailhead = sliceWorld.rooms.trailhead
    const world: WorldDef = {
      ...sliceWorld,
      rooms: {
        ...sliceWorld.rooms,
        trailhead: { ...trailhead, description: `${trailhead.description} A lantern once hung here.` },
      },
    }
    const fixtureEngine = createEngine(world)
    const state = fixtureEngine.start(1).state
    const lantern = fixtureEngine.step(state, 'take lantern').output.join('\n').toLowerCase()
    expect(lantern).toContain("can't see any lantern here")
    expect(lantern).not.toContain('scenery')
    expect(fixtureEngine.step(state, 'take snow').output.join('\n').toLowerCase()).toContain("can't see any snow here")
  })
})
