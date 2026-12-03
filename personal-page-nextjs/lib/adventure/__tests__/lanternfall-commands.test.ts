// How Lanternfall understands what the player types: the other common ways to type each walkthrough action, printed
// names and adjectives, particles, clue words. The exhaustive version (every phrase the game prints parses back to the
// thing it names) is lanternfall-phrasing-invariant.test.ts; these are the named cases the playtest ledger found.
import { describe, expect, it } from 'vitest'
import { moveItem } from '../index.ts'
import type { GameState } from '../index.ts'
import {
  carry, litAt, newLanternfall, runCommands, say, solve, startAt, stateAfter, stateBefore, teleport, textOf,
  withLitLantern,
} from './lanternfall-support.ts'

const engine = newLanternfall()

/** Everything that matters to the world, without bookkeeping that differs between spellings. */
function effect(state: GameState): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...state }
  for (const key of ['rng', 'turns', 'lastItem', 'pending', 'lastCommand']) delete copy[key]
  return copy
}

interface Case {
  golden: string
  occurrence?: number
  variants: string[]
}

const CASES: Case[] = [
  { golden: 'take lantern', variants: [
    'take the lantern', 'get lantern', 'pick up lantern', 'pick lantern up', 'grab the lantern', 'take a lantern',
    'pick up the lantern',
  ] },
  { golden: 'light lantern', variants: [
    'light the lantern', 'turn on lantern', 'turn on the lantern', 'switch on the lantern', 'turn lantern on',
    'switch lantern on', 'light up lantern', 'ignite lantern', 'kindle the lantern',
  ] },
  { golden: 'search hearth', variants: [
    'search the hearth', 'look in hearth', 'look in the hearth', 'look through the hearth', 'search fireplace',
    'search inside the hearth', 'search in the hearth', 'look under hearthstone', 'look under the hearthstone',
    'look under the hearth', 'look beneath the hearthstone', 'look behind the hearthstone', 'search under the hearth',
  ] },
  { golden: 'take key', variants: [
    'take the key', 'take brass key', 'get the brass key', 'pick up the key',
  ] },
  { golden: 'unlock cabinet with key', variants: [
    'unlock the cabinet with the key', 'unlock cabinet using key', 'use key on cabinet', 'use the key on the cabinet',
    'unlock the iron cabinet with the brass key', 'unlock cabinet with the key',
  ] },
  { golden: 'ring great bell', variants: [
    'ring the great bell', 'toll great bell', 'strike the great bell',
  ] },
  { golden: 'ring small bell', variants: [
    'ring the small bell', 'toll the small bell',
  ] },
  { golden: 'turn mirror', variants: [
    'turn the mirror', 'rotate mirror', 'turn mirror west', 'turn the mirror to the west', 'turn mirror to face west',
    'turn the mirror to face west', 'turn mirror towards the west', 'swivel the mirror west',
  ] },
  { golden: 'move sheet', variants: [
    'move the sheet', 'remove sheet', 'remove the sheet', 'lift sheet', 'uncover the sheet', 'pull off sheet',
    'pull off the sheet', 'uncover sheet', 'pull the sheet aside', 'pull the dust sheet off', 'move sheet aside',
    'look under sheet', 'look beneath the dust sheet', 'look under the dust sheet', 'look beneath the sheet',
    'look behind the sheet',
  ] },
  { golden: 'melt ice', variants: [
    'melt the ice', 'thaw ice', 'heat the ice', 'use lantern on ice', 'melt the ice with the lantern',
    'put lantern on ice', 'wait', 'z', 'wait here', 'wait for the ice to melt', 'wait a while', 'wait 3 turns',
    'wait until the ice melts',
  ] },
  { golden: 'drop lantern', variants: [
    'drop the lantern', 'put lantern down', 'put the lantern down', 'put down lantern', 'put down the lantern',
    'put lantern on the floor', 'put the lantern on the ground', 'put lantern onto the floor',
    'put the lantern in the floor', 'put lantern on the ground', 'drop lantern on the ground', 'drop lantern down',
    'drop lantern on the floor', 'drop the lantern on the ground', 'lay lantern down',
    'place the lantern on the floor', 'leave lantern', 'leave the lantern here', 'set lantern down',
    'set the lantern down', 'set down the lantern', 'put lantern here', 'drop lantern here',
  ] },
  { golden: 'fill lantern', variants: [
    'fill the lantern', 'fill lantern from vat', 'fill the lantern from the vat', 'fill lantern at the vat',
    'fill lantern with tallow', 'refill lantern', 'refill the lantern', 'top up lantern', 'top up the lantern',
    'fill up the lantern', 'refuel lantern', 'dip lantern in vat',
  ] },
  { golden: 'put crank in winch', variants: [
    'put the crank in the winch', 'put crank into winch', 'put the crank into the winch', 'put crank inside winch',
    'put the crank inside the winch', 'put crank on winch', 'put the crank onto the winch', 'use crank on winch',
    'use the crank on the winch', 'insert crank in winch', 'insert the crank into the winch', 'fit crank in winch',
    'fit the crank into the winch', 'place crank in winch', 'fit crank to winch', 'put crank to winch',
    'fit crank into winch',
  ] },
  { golden: 'turn wheel', variants: [
    'turn the wheel', 'rotate wheel', 'turn wheel around', 'turn the wheel clockwise', 'turn wheel anticlockwise',
    'spin the wheel',
  ] },
  { golden: 'say homeward', variants: [
    'say "homeward"', 'SAY Homeward', 'speak homeward', 'say homeward.', 'homeward', 'chant homeward',
    'whisper homeward', 'utter homeward',
  ] },
  { golden: 'tie rope', variants: [
    'tie the rope', 'tie rope to ring', 'tie the rope to the ring', 'tie rope around ring',
    'tie the rope around the iron ring', 'tie rope through ring', 'tie the rope through the ring',
    'fasten rope to ring', 'tie rope onto the ring', 'attach rope to ring', 'secure the rope to the ring',
    'knot the rope',
  ] },
  { golden: 'give lantern to shade', variants: [
    'give the lantern to the shade', 'give lantern to the shade', 'give the lantern to shade',
    'hand lantern to shade', 'offer the lantern to the shade', 'present lantern to shade', 'show lantern to shade',
    'give shade the lantern', 'give the shade the lantern', 'give shade lantern', 'hand the shade the lantern',
  ] },
  { golden: 'search shards', variants: [
    'search the shards', 'look in shards', 'look through the shards', 'look in the shards', 'sift shards',
    'sift through the shards', 'search through shards',
  ] },
  { golden: 'take link', variants: [
    'take the link', 'take the gold link',
  ] },
  { golden: 'kindle lamp', variants: [
    'kindle the lamp', 'kindle the great lamp', 'ignite lamp', 'relight the lamp',
  ] },
  { golden: 'drop all', variants: [
    'drop everything', 'drop all items', 'drop all the things',
  ] },
  { golden: 'take crank', variants: [
    'take the crank', 'take the iron crank', 'pick up the crank',
  ] },
  { golden: 'take rope', variants: [
    'take the rope', 'pick up the rope', 'get rope',
  ] },
  { golden: 'take hood', variants: [
    'take the hood', 'pick up the hood',
  ] },
]

describe('walkthrough actions typed in other ways have the same effect', () => {
  for (const entry of CASES) {
    const before = stateBefore(engine, entry.golden, entry.occurrence ?? 1)
    const reference = engine.step(before, entry.golden).state
    it(`"${entry.golden}" changes the game`, () => {
      expect(effect(reference), 'the golden command should do something').not.toEqual(effect(before))
    })
    for (const variant of entry.variants) {
      it(`"${variant}" is "${entry.golden}"`, () => {
        const result = engine.step(before, variant)
        expect(effect(result.state), textOf(result.output)).toEqual(effect(reference))
      })
    }
  }
})

describe('going down a tied rope', () => {
  const tied = engine.step(stateBefore(engine, 'tie rope'), 'tie rope').state
  const downhill = engine.step(tied, 'd').state
  for (const variant of ['go down the rope', 'climb down the rope', 'climb down', 'go down', 'climb down the shaft', 'descend']) {
    it(`"${variant}" goes down`, () => {
      const result = engine.step(tied, variant)
      expect(result.state.location, textOf(result.output)).toBe(downhill.location)
    })
  }
})

describe('look', () => {
  const lit = stateBefore(engine, 'take key')
  const here = engine.step(lit, 'look')
  it('"look around" is "look"', () => {
    const result = engine.step(lit, 'look around')
    expect(result.output).toEqual(here.output)
    expect(textOf(result.output)).not.toContain('what do you want')
  })
  for (const variant of ['look about', 'l', 'look']) {
    it(`"${variant}" describes the room`, () => {
      expect(engine.step(lit, variant).output).toEqual(here.output)
    })
  }
  for (const [variant, golden] of [
    ['look at the lantern', 'examine lantern'], ['look at lantern', 'x lantern'], ['look in the cabinet', 'examine cabinet'],
    ['look through the cabinet', 'examine cabinet'], ['look inside the lantern', 'examine lantern'],
  ]) {
    it(`"${variant}" is "${golden}"`, () => {
      const base = stateBefore(engine, 'unlock cabinet with key')
      expect(engine.step(base, variant).output).toEqual(engine.step(base, golden).output)
    })
  }
  it('"look through window" and "go through door" still parse sensibly', () => {
    const base = stateBefore(engine, 'take key')
    expect(textOf(engine.step(base, 'look through window').output)).not.toContain('what do you want')
    expect(textOf(engine.step(base, 'go through door').output)).not.toContain('what do you want')
  })
})

describe('put, drop and lay on the floor (ledger #21)', () => {
  it.each([
    'put lantern down', 'put lantern on the floor', 'put lantern on the ground', 'put lantern onto the floor',
    'drop lantern on the floor', 'drop lantern on the ground', 'lay lantern down', 'drop lantern down', 'put down lantern',
  ])('"%s" drops the lantern and says so', (phrasing) => {
    const run = say(engine, litAt(engine, 'lodge', 121), phrasing)
    expect(run.state.items.lantern).toBe('lodge')
    expect(run.text).toContain('dropped')
  })

  it('the Moth Choir clue works as printed: put a light on the floor', () => {
    expect(say(engine, litAt(engine, 'moth_choir', 121), 'put lantern on the floor').state.items.lantern).toBe('moth_choir')
  })

  it('put all down drops everything', () => {
    expect(say(engine, litAt(engine, 'lodge', 121), 'put all down').state.items.lantern).toBe('lodge')
  })

  it('"put floor" is still refused', () => {
    expect(say(engine, litAt(engine, 'lodge', 121), 'put floor').text).toContain("can't see any floor")
  })

  it('(ledger #29) "put X into Y" is "put X in Y"', () => {
    const run = say(engine, litAt(engine, 'lodge', 128), 'put lantern into cabinet')
    expect(run.text).not.toContain('scenery')
    expect(run.text).not.toContain('into')
  })

  it('(ledger #61) "drop glass" drops the hand-glass although the amber pane lies in the room, and still asks when two carried things match', () => {
    const lying = moveItem(moveItem(litAt(engine, 'lamp_hall', 142), 'amber_pane', 'lamp_hall'), 'hand_glass', 'inventory')
    const run = say(engine, lying, 'drop glass')
    expect(run.text).not.toContain('which do you mean')
    expect(run.state.items.hand_glass).toBe('lamp_hall')
    const both = moveItem(moveItem(litAt(engine, 'lodge', 142), 'amber_pane', 'inventory'), 'hand_glass', 'inventory')
    expect(say(engine, both, 'drop glass').text).toContain('which do you mean')
    expect(say(engine, litAt(engine, 'lodge', 142), 'drop ledger').text).toContain("aren't carrying")
  })
})

describe('take X from, off or out of a fixture (ledger #58)', () => {
  it.each([
    'take lantern from peg', 'get the lantern from the peg', 'take lantern off the peg', 'take the lantern off the peg', 'get lantern out of the peg',
  ])('"%s" takes the lantern from the peg', (command) => {
    const run = say(engine, startAt(engine, 'lodge', 142), command)
    expect(run.state.items.lantern, run.text).toBe('inventory')
  })

  it.each([
    ['chandlery', 'take rope from hook', 'rope'],
    ['chandlery', 'take the candle off the shelf', 'tallow_candle'],
    ['lodge', 'take ledger from table', 'ledger'],
  ])('in %s, "%s" takes %s from where it lies', (room, command, itemId) => {
    const run = say(engine, litAt(engine, room, 142), command)
    expect(run.state.items[itemId], run.text).toBe('inventory')
  })

  it.each(['take crank from cabinet', 'get the crank out of the cabinet', 'take crank out of cabinet', 'remove crank from cabinet'])(
    '"%s" takes the crank out of the open cabinet',
    (command) => {
      const open = {
        ...moveItem(litAt(engine, 'mould_room', 142), 'crank', 'in:cabinet'),
        containers: { cabinet: { open: true, locked: false } },
      }
      const run = say(engine, open, command)
      expect(run.state.items.crank, run.text).toBe('inventory')
    },
  )
})

describe('adjectives and nouns copied from the printed text (ledger #59, #62, #63)', () => {
  it.each([
    ['lodge', 'take small brass key', 'brass_key'],
    ['mould_room', 'take the heavy iron crank', 'crank'],
    ['moth_choir', 'take pale silk hood', 'silk_hood'],
    ['rat_nest', 'take the founders candle', 'founder_candle'],
    ['lens_vault', 'take long sunstone prism', 'prism'],
    ['wreck_hall', 'take golden link', 'last_link'],
    ['ice_hall', 'take white crown', 'rime_crown'],
    ['grinders_shop', 'take pane of amber glass', 'amber_pane'],
    ['chandlery', 'take the coil of rope', 'rope'],
  ])('in %s, "%s" takes %s', (room, command, itemId) => {
    const run = say(engine, moveItem(litAt(engine, room, 142), itemId, room), command)
    expect(run.state.items[itemId], run.text).toBe('inventory')
  })

  it('names a lit light as lit, and an unlit one as not', () => {
    expect(say(engine, litAt(engine, 'cenotaph', 142), 'give the lit lantern to the shade').text).toContain('gold signet')
    expect(say(engine, litAt(engine, 'lodge', 142), 'drop the lit lantern').state.items.lantern).toBe('lodge')
    const cold = say(engine, teleport(carry(engine.start(142).state, 'lantern'), 'lodge'), 'x lit lantern')
    expect(cold.text).toContain("can't see any lit lantern")
  })

  it('addresses the lock and key by their printed names', () => {
    const base = carry(startAt(engine, 'mould_room', 142), 'brass_key')
    const carried = { ...base, lit: ['lantern'], items: { ...base.items, lantern: 'inventory' } }
    expect(say(engine, carried, 'unlock the iron cabinet with the small brass key').text).not.toContain("can't see")
  })

  it('does not let an unrelated adjective match', () => {
    expect(say(engine, startAt(engine, 'lodge', 142), 'take red lantern').text).toContain("can't see any red lantern")
  })

  it('"of" is skipped, so printed names with "of" can be typed: coil of rope and sheet of ice', () => {
    expect(say(engine, litAt(engine, 'chandlery', 142), 'take the coil of rope').state.items.rope).toBe('inventory')
    expect(say(engine, litAt(engine, 'ice_hall', 142), 'melt the sheet of ice').text).toContain('crown')
    expect(say(engine, litAt(engine, 'ice_hall', 142), 'x sheet of ice').text).not.toContain('nothing special')
  })

  it.each([
    ['grinders_shop', 'read engraving', true], ['grinders_shop', 'read letters', true], ['lodge', 'read letters', false],
  ])('(ledger #5) in %s, "%s" reads the printed word (lit: %s)', (room, command, lit) => {
    const state = lit ? litAt(engine, room, 2) : startAt(engine, room, 2)
    expect(say(engine, state, command).text).not.toContain('nothing special')
  })

  it.each(['x amber glass', 'x glass'])('(ledger #5) "%s" reaches the amber pane', (command) => {
    const held = carry(litAt(engine, 'grinders_shop', 2), 'amber_pane')
    expect(say(engine, held, command).text).toContain('late afternoon')
  })

  it("apostrophe names are one word: the founder's candle and the wickmaster's signet (ledger #12)", () => {
    const lit = litAt(engine, 'lamp_hall', 2)
    const founder = carry(lit, 'founder_candle')
    for (const command of ["x founder's candle", 'examine the founder’s candle', "drop founder's candle"]) {
      const output = say(engine, founder, command).text
      expect(output, command).not.toContain('scenery')
      expect(output, command).not.toContain('nothing special about the founder s')
    }
    expect(say(engine, founder, "drop founder's candle").state.items.founder_candle).toBe('lamp_hall')
    expect(say(engine, carry(lit, 'signet'), "x the wickmaster's signet").text).not.toContain("can't see")
    expect(engine.step(carry(startAt(engine, 'lamp_hall', 2), 'lantern'), 'take lantern').state.items.lantern).toBe('inventory')
  })
})

describe('a word that names a real item is never scenery (ledger #23)', () => {
  it('a named item that is elsewhere reads as not here, and the same word printed in a room is scenery', () => {
    const away = say(engine, teleport(moveItem(withLitLantern(engine.start(121).state), 'lantern', 'lodge'), 'lamp_hall'), 'take lantern')
    expect(away.text).toContain("can't see any lantern here")
    expect(away.text).not.toContain('scenery')
    const cycle = runCommands(engine, litAt(engine, 'lamp_hall', 121), ['take lantern', 'drop lantern', 'take lantern'])
    expect(textOf(cycle.results[2].output)).not.toContain('scenery')
    const bench = runCommands(engine, litAt(engine, 'cenotaph', 121), ['x bench', 'take bench'])
    expect(textOf(bench.results[0].output)).toContain('nothing special')
    expect(textOf(bench.results[1].output)).toContain('scenery')
  })

  it.each([
    ['pass_road', 'examine bracket'], ['pass_road', 'examine snow'], ['cairn', 'examine stones'], ['lamp_hall', 'examine boots'],
    ['lodge', 'examine pegs'], ['silk_ledge', 'examine looms'],
  ])('words the room text highlights are not reported as absent: in %s, "%s"', (room, command) => {
    const text = say(engine, litAt(engine, room), command).text
    expect(text).not.toContain("can't see any")
    expect(text).toContain('nothing special')
  })

  it('a word the room does not print is still absent', () => {
    expect(say(engine, startAt(engine, 'lodge'), 'examine banana').text).toContain("can't see any banana")
  })
})

describe('movement words, wait and inspect (ledger #45, #48)', () => {
  it('walk, run, head, move and proceed go the same way as go', () => {
    const start = engine.start(5).state
    const reference = engine.step(start, 'go west').state
    for (const phrasing of ['walk west', 'walk w', 'run west', 'head west', 'move west', 'walk to the west', 'head towards west', 'proceed west', 'travel west']) {
      const result = say(engine, start, phrasing)
      expect(result.state.location, `${phrasing}: ${result.text}`).toBe(reference.location)
    }
  })

  it('inspect and check examine', () => {
    const base = stateBefore(engine, 'take key')
    const reference = engine.step(base, 'examine lantern').output
    expect(engine.step(base, 'inspect lantern').output).toEqual(reference)
    expect(engine.step(base, 'check lantern').output).toEqual(reference)
  })

  it.each(['wait here', 'wait for the ice to melt', 'wait a turn', 'wait a while', 'wait 3 turns', 'wait until the ice melts'])(
    '"%s" is a plain wait',
    (phrasing) => {
      const start = engine.start(1).state
      const result = say(engine, start, phrasing)
      expect(result.text).toBe('time passes.')
      expect(result.state.turns).toBe(start.turns + 1)
    },
  )
})

describe('the iron cabinet: open with the key, use the key (ledger #29, #44)', () => {
  const beforeUnlock = stateBefore(engine, 'unlock cabinet with key')
  const golden = runCommands(engine, beforeUnlock, ['unlock cabinet with key', 'open cabinet'])

  it.each(['open cabinet with key', 'open the iron cabinet with the brass key', 'open cabinet using key', 'open the cabinet with the key'])(
    '"%s" unlocks and opens the cabinet',
    (phrasing) => {
      const run = runCommands(engine, beforeUnlock, [phrasing])
      expect(textOf(run.output)).toContain('unlocked')
      expect(run.state.containers).toEqual(golden.state.containers)
    },
  )

  it('opening a locked cabinet with the wrong thing says it does not fit, and a bare open stays locked', () => {
    expect(say(engine, carry(beforeUnlock, 'rope'), 'open cabinet with rope').text).toContain("doesn't fit")
    expect(say(engine, beforeUnlock, 'open cabinet').text).toContain("it's locked")
  })

  it('"use key" with nothing to use it on asks', () => {
    const base = carry(litAt(engine, 'mould_room', 128), 'brass_key')
    expect(say(engine, base, 'use key').text).toContain('use')
  })
})

describe('the shrine lamp, the graffiti and the workbench (ledger #49)', () => {
  it.each(['light shrine lamp', 'light shrine lamp with lantern', 'light bronze lamp'])(
    '"%s" points the player at handing her the flame',
    (command) => {
      const base = stateBefore(engine, 'give lantern to shade')
      expect(say(engine, base, command).text).toContain('handed to her')
    },
  )

  it('"light shrine lamp" says it burns once she has been given the flame', () => {
    const given = stateAfter(engine, 'give lantern to shade')
    expect(say(engine, given, 'light shrine lamp').text).toContain('already burning')
  })

  it('the shrine lamp words are readable', () => {
    expect(say(engine, litAt(engine, 'cenotaph'), 'read words').text).toContain('promise kept')
  })

  it('the Silk Ledge graffiti names the choir', () => {
    expect(say(engine, litAt(engine, 'silk_ledge'), 'read graffiti').text).toContain('floor of the choir')
  })

  it('the workbench says mirror, and amber answers to its own name', () => {
    expect(say(engine, litAt(engine, 'grinders_shop'), 'read bench').text).toContain('mirror')
    const pane = moveItem(litAt(engine, 'grinders_shop'), 'amber_pane', 'grinders_shop')
    expect(say(engine, pane, 'examine amber').text).toContain('amber glass')
  })
})

describe('turning, switching and blowing a light (ledger #64)', () => {
  it.each(['turn lantern off', 'switch lantern off', 'blow lantern out', 'put lantern out', 'put out lantern', 'snuff the lantern out'])(
    '"%s" puts the lantern out',
    (command) => {
      const run = say(engine, litAt(engine, 'lodge', 142), command)
      expect(run.state.lit, `${command}: ${run.text}`).not.toContain('lantern')
    },
  )

  it('kindle with no Great Lamp here is unchanged, and turning the mirror is unchanged', () => {
    expect(say(engine, litAt(engine, 'lodge', 142), 'kindle').text).toContain('nothing here to kindle')
    expect(say(engine, litAt(engine, 'sunwell', 142), 'turn mirror east').text).toContain('east')
  })
})

describe('the bells by their adjectives (ledger #65, #94)', () => {
  const vault = litAt(engine, 'bell_vault', 142)

  it.each([
    ['ring the middle one', 'middle bell'], ['ring the great one', 'great bell'],
  ])('"%s" rings the %s', (command, expected) => {
    expect(say(engine, vault, command).text).toContain(expected)
  })

  it('"x small one" examines a bell', () => {
    expect(say(engine, vault, 'x small one').text).not.toContain('nothing special')
  })

  it('answers the which-bell question with "the middle one"', () => {
    const asked = runCommands(engine, vault, ['ring bell', 'the middle one'])
    expect(textOf(asked.output)).toContain('middle bell')
    expect(textOf(asked.output)).not.toContain("don't know the word")
  })

  it.each(['ring all bells', 'ring every bell', 'ring each bell', 'ring both bells', 'x all bells'])(
    '(ledger #94) "%s" asks which bell, never a mangled scenery reply',
    (command) => {
      const seedOneVault = { ...carry(startAt(engine, 'bell_vault'), 'lantern'), lit: ['lantern'] }
      const text = engine.step(seedOneVault, command).output.join(' ')
      expect(text).toContain('Which do you mean, the great bell, the middle bell or the small bell?')
      expect(text).not.toMatch(/all bells|every bell|each bell|both bells|part of the scenery/i)
    },
  )

  it('keeps a bare all: drop all and take all still mean everything', () => {
    const base = { ...carry(startAt(engine, 'lodge', 1), 'lantern'), lit: ['lantern'] }
    expect(textOf(runCommands(engine, base, ['drop all', 'take all']).output)).toContain('lantern: dropped')
  })
})

describe('climbing the rope and the shaft (ledger #30, #57)', () => {
  const tied = (): GameState => solve(moveItem(litAt(engine, 'chain_gallery', 142), 'rope', 'nowhere'), 'p_rope')

  it.each([
    'climb shaft', 'climb the shaft', 'climb rope', 'climb the rope', 'descend rope', 'descend the rope', 'climb the rope down',
    'descend into the shaft',
  ])('"%s" climbs down from the Chain Gallery', (command) => {
    const run = say(engine, tied(), command)
    expect(run.state.location, `${command}: ${run.text}`).toBe('shaft_mid')
  })

  it('the tied rope is addressable: x rope does not say it cannot be seen (seed 128)', () => {
    const start = litAt(engine, 'chain_gallery', 128)
    const roped = runCommands(engine, { ...start, items: { ...start.items, rope: 'inventory' } }, ['tie rope to ring']).state
    expect(say(engine, roped, 'x rope').text).not.toContain("can't see any rope")
  })

  it('asks which way when both are open', () => {
    const middle = { ...tied(), location: 'shaft_mid' }
    const run = say(engine, middle, 'climb rope')
    expect(run.text).toContain('up or down')
    expect(run.state.location).toBe('shaft_mid')
    expect(say(engine, middle, 'ascend rope').state.location).toBe('chain_gallery')
  })

  it('before the rope is tied, the shaft stays shut and says why', () => {
    const run = say(engine, litAt(engine, 'chain_gallery', 142), 'climb shaft')
    expect(run.state.location).toBe('chain_gallery')
    expect(run.text).toContain('rope')
  })

  it('climbing something that is not a way still fails plainly', () => {
    expect(say(engine, litAt(engine, 'lodge', 142), 'climb tree').text).toContain("can't see any tree")
  })
})

describe('sentence shapes the parser handles', () => {
  const lodge = startAt(engine, 'lodge')

  it.each(['x me', 'examine myself'])('"%s" gets a line about yourself', (command) => {
    const text = say(engine, lodge, command).text
    expect(text).not.toContain("can't see")
    expect(text).not.toContain("don't know")
  })

  it.each(['take lantern and ledger', 'take lantern, then go east', 'take lantern. e'])(
    '"%s" gets a plain explanation, not a mangled noun',
    (command) => {
      const text = say(engine, lodge, command).text
      expect(text).toContain('one simple command')
      expect(text).not.toContain("can't see any")
    },
  )

  it('an ambiguity or missing-object prompt is a plain question the next input answers', () => {
    const ambiguous = engine.step(litAt(engine, 'bell_vault'), 'ring bell')
    expect(textOf(ambiguous.output)).toContain('which do you mean')
    expect(textOf(ambiguous.output)).not.toContain('whole command')
    expect(say(engine, ambiguous.state, 'middle').text).toContain('middle bell')
    const missing = say(engine, lodge, 'unlock')
    expect(missing.text).toContain('what do you want to unlock?')
    expect(missing.text).not.toContain('whole command')
  })

  it('an adjective alone, a plural, "using" and "pick up" resolve', () => {
    const vault = litAt(engine, 'bell_vault')
    expect(say(engine, vault, 'ring great').text).toContain('great bell speaks')
    expect(say(engine, vault, 'strike small bell').text).toContain('small bell')
    expect(say(engine, carry(litAt(engine, 'mould_room'), 'brass_key'), 'unlock the cabinet using the brass key').text).toContain('unlocked')
    expect(say(engine, lodge, 'pick lantern up').state.items.lantern).toBe('inventory')
    expect(say(engine, litAt(engine, 'lamp_hall'), 'climb down').state.location).toBe('wick_stair')
  })

  it('"take everything" and "drop everything" mean all', () => {
    const taken = engine.step(lodge, 'take everything')
    expect(taken.state.items.lantern).toBe('inventory')
    expect(engine.step(taken.state, 'drop everything').state.items.lantern).toBe('lodge')
  })
})
