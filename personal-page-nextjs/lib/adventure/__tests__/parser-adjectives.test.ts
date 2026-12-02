import { describe, expect, it } from 'vitest'
import { createEngine, handled, pass } from '../index.ts'
import type { Engine, GameState, ItemDef, WorldDef } from '../types.ts'
import { includes, play } from './helpers.ts'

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
  vocabulary: { ring: 'ring', kindle: 'kindle', offer: 'offer', homeward: 'homeward' },
  rooms: {
    hall: { id: 'hall', name: 'Bell Hall', description: 'A hall full of bells.', exits: {} },
  },
  items: {
    great_bell: bell('great_bell', 'great', false),
    middle_bell: bell('middle_bell', 'middle', false),
    small_bell: bell('small_bell', 'small', false),
    tuning_bell: { ...bell('tuning_bell', 'tuning', true), nouns: ['bell', 'chime'] },
    great_lamp: {
      id: 'great_lamp',
      name: 'a great lamp',
      nouns: ['lamp'],
      adjectives: ['great'],
      description: 'A huge lamp bolted to the floor.',
      location: 'hall',
      portable: false,
    },
    brass_lantern: {
      id: 'brass_lantern',
      name: 'a brass lantern',
      nouns: ['lantern'],
      adjectives: ['brass'],
      description: 'A brass lantern.',
      location: 'inventory',
      portable: true,
    },
    pale_shade: {
      id: 'pale_shade',
      name: 'a pale shade',
      nouns: ['shade'],
      adjectives: ['pale'],
      description: 'A pale shade drifts here.',
      location: 'hall',
      portable: false,
    },
  },
  onCommand: ({ state, command }) => {
    if (command.verb === 'ring' && command.direct) return handled(state, [`rang:${command.direct}`])
    if (command.verb === 'kindle' && command.direct) return handled(state, [`kindled:${command.direct}`])
    if (command.verb === 'offer' && command.direct && command.indirect) {
      return handled(state, [`offered:${command.direct}>${command.indirect}`])
    }
    if (command.verb === 'homeward') return handled(state, ['You head homeward.'])
    return null
  },
}

const engine: Engine = createEngine(parserWorld)

function run(input: string, from?: GameState) {
  return engine.step(from ?? engine.start(1).state, input)
}

describe('world verbs with adjective + noun phrases', () => {
  it('"ring great bell" resolves the adjective', () => {
    expect(run('ring great bell').output.join('\n')).toContain('rang:great_bell')
  })

  it('"ring small bell" and "ring middle bell" pick different items', () => {
    expect(run('ring small bell').output.join('\n')).toContain('rang:small_bell')
    expect(run('ring middle bell').output.join('\n')).toContain('rang:middle_bell')
  })

  it('"ring bell" is ambiguous and asks which one', () => {
    const state = engine.start(1).state
    const result = run('ring bell', state)
    expect(includes(result.output, 'which do you mean')).toBe(true)
    expect(result.output.join('\n')).not.toContain('rang:')
    expect(result.state.turns).toBe(state.turns)
  })

  it('resolves a unique noun on its own: "kindle lamp"', () => {
    expect(run('kindle lamp').output.join('\n')).toContain('kindled:great_lamp')
  })

  it('"kindle great lamp" resolves the adjective + noun', () => {
    expect(run('kindle great lamp').output.join('\n')).toContain('kindled:great_lamp')
  })

  it('resolves a unique alternative noun: "ring chime"', () => {
    expect(run('ring chime').output.join('\n')).toContain('rang:tuning_bell')
  })

  it('accepts multiword phrases on both sides: "offer brass lantern to pale shade"', () => {
    expect(run('offer brass lantern to pale shade').output.join('\n')).toContain('offered:brass_lantern>pale_shade')
  })

  it('accepts noun-only on both sides: "offer lantern to shade"', () => {
    expect(run('offer lantern to shade').output.join('\n')).toContain('offered:brass_lantern>pale_shade')
  })

  it('accepts a mix: "offer lantern to pale shade"', () => {
    expect(run('offer lantern to pale shade').output.join('\n')).toContain('offered:brass_lantern>pale_shade')
  })

  it('an unknown adjective with a known noun does not silently pick another item', () => {
    const result = run('ring purple bell')
    expect(result.output.join('\n')).not.toContain('rang:')
  })
})

describe('built-in verbs with adjective + noun phrases', () => {
  it('"take tuning bell" takes the portable bell', () => {
    const result = run('take tuning bell')
    expect(result.state.items.tuning_bell).toBe('inventory')
  })

  it('"take bell" is ambiguous', () => {
    const state = engine.start(1).state
    const result = run('take bell', state)
    expect(includes(result.output, 'which do you mean')).toBe(true)
    expect(result.state.items.tuning_bell).toBe('hall')
    expect(result.state.turns).toBe(state.turns)
  })

  it('"examine great bell" shows that bell\'s description', () => {
    expect(includes(run('examine great bell').output, 'the great bell gleams')).toBe(true)
  })

  it('"examine lamp" resolves the noun alone', () => {
    expect(includes(run('examine lamp').output, 'huge lamp bolted')).toBe(true)
  })

  it('"drop brass lantern" drops the carried lantern', () => {
    expect(run('drop brass lantern').state.items.brass_lantern).toBe('hall')
  })

  it('works after another command has run', () => {
    const { state } = play(engine, engine.start(1).state, ['take tuning bell'])
    expect(run('drop tuning bell', state).state.items.tuning_bell).toBe('hall')
  })
})

describe('bare world verbs', () => {
  it('"homeward" with no object reaches the hook', () => {
    const result = run('homeward')
    expect(result.output.join('\n')).toContain('You head homeward.')
  })

  it('"homeward" advances a turn when handled', () => {
    const state = engine.start(1).state
    expect(run('homeward', state).state.turns).toBe(state.turns + 1)
  })

  it('a bare world verb nobody handles prints "Nothing happens." and a turn passes', () => {
    const quiet = createEngine({ ...parserWorld, onCommand: ({ state }) => pass(state) })
    const state = quiet.start(1).state
    const result = quiet.step(state, 'homeward')
    expect(includes(result.output, 'nothing happens')).toBe(true)
    expect(result.state.turns).toBe(state.turns + 1)
  })
})
