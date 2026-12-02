// Phrasing sweep: every walkthrough action that takes an object must work when it is typed in the other common
// ways. Each variant is run from the same state as the golden command and must leave the game in the same state.
import { describe, expect, it } from 'vitest'
import type { GameState } from '../index.ts'
import { WALKTHROUGH_COMMANDS, afterWalkthrough, newLanternfall, textOf } from './lanternfall-support.ts'

const engine = newLanternfall()

/** Everything that matters to the world, without bookkeeping that differs between spellings. */
function effect(state: GameState): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...state }
  for (const key of ['rng', 'turns', 'lastItem', 'pending', 'lastCommand']) delete copy[key]
  return copy
}

/** The state just before the nth (1-based) time the golden walkthrough types `command`. */
function stateBefore(command: string, occurrence = 1): GameState {
  let seen = 0
  for (let index = 0; index < WALKTHROUGH_COMMANDS.length; index += 1) {
    if (WALKTHROUGH_COMMANDS[index] !== command) continue
    seen += 1
    if (seen === occurrence) return afterWalkthrough(engine, index)
  }
  throw new Error(`walkthrough has no ${occurrence}th "${command}"`)
}

interface Case {
  golden: string
  occurrence?: number
  variants: string[]
}

const CASES: Case[] = [
  { golden: 'take lantern', variants: ['take the lantern', 'get lantern', 'pick up lantern', 'pick lantern up', 'grab the lantern', 'take a lantern', 'pick up the lantern'] },
  { golden: 'light lantern', variants: ['light the lantern', 'turn on lantern', 'turn on the lantern', 'switch on the lantern'] },
  { golden: 'search hearth', variants: ['search the hearth', 'look in hearth', 'look in the hearth', 'look through the hearth'] },
  { golden: 'take key', variants: ['take the key', 'take brass key', 'get the brass key', 'pick up the key'] },
  { golden: 'unlock cabinet with key', variants: [
    'unlock the cabinet with the key', 'unlock cabinet using key', 'use key on cabinet', 'use the key on the cabinet',
    'unlock the iron cabinet with the brass key', 'unlock cabinet with the key',
  ] },
  { golden: 'ring great bell', variants: ['ring the great bell', 'toll great bell', 'strike the great bell', 'ring the great bell'] },
  { golden: 'ring small bell', variants: ['ring the small bell', 'toll the small bell'] },
  { golden: 'turn mirror', variants: [
    'turn the mirror', 'rotate mirror', 'turn mirror west', 'turn the mirror to the west', 'turn mirror to face west',
    'turn the mirror to face west', 'turn mirror towards the west', 'swivel the mirror west',
  ] },
  { golden: 'move sheet', variants: ['move the sheet', 'remove sheet', 'remove the sheet', 'lift sheet', 'uncover the sheet', 'pull off sheet'] },
  { golden: 'melt ice', variants: ['melt the ice', 'thaw ice', 'heat the ice'] },
  { golden: 'drop lantern', variants: [
    'drop the lantern', 'put lantern down', 'put the lantern down', 'put down lantern', 'put down the lantern',
    'put lantern on the floor', 'put the lantern on the ground', 'put lantern onto the floor', 'put the lantern in the floor',
    'drop lantern on the floor', 'drop the lantern on the ground', 'lay lantern down', 'place the lantern on the floor',
  ] },
  { golden: 'fill lantern', variants: ['fill the lantern', 'fill lantern from vat', 'fill the lantern from the vat', 'fill lantern at the vat', 'fill lantern with tallow'] },
  { golden: 'put crank in winch', variants: [
    'put the crank in the winch', 'put crank into winch', 'put the crank into the winch', 'put crank inside winch',
    'put the crank inside the winch', 'put crank on winch', 'put the crank onto the winch', 'use crank on winch',
    'use the crank on the winch', 'insert crank in winch', 'insert the crank into the winch', 'fit crank in winch',
    'fit the crank into the winch', 'place crank in winch', 'fit crank to winch', 'put crank to winch',
  ] },
  { golden: 'turn wheel', variants: ['turn the wheel', 'rotate wheel', 'turn wheel around'] },
  { golden: 'say homeward', variants: ['say "homeward"', 'SAY Homeward', 'speak homeward', 'say homeward.', 'homeward'] },
  { golden: 'tie rope', variants: [
    'tie the rope', 'tie rope to ring', 'tie the rope to the ring', 'tie rope around ring', 'tie the rope around the iron ring',
    'tie rope through ring', 'tie the rope through the ring', 'fasten rope to ring', 'tie rope onto the ring',
  ] },
  { golden: 'give lantern to shade', variants: ['give the lantern to the shade', 'give lantern to the shade', 'give the lantern to shade'] },
  { golden: 'search shards', variants: ['search the shards', 'look in shards', 'look through the shards', 'look in the shards'] },
  { golden: 'take link', variants: ['take the link', 'take the gold link'] },
  { golden: 'kindle lamp', variants: ['kindle the lamp', 'kindle the great lamp'] },
  { golden: 'drop all', variants: ['drop everything'] },
  { golden: 'take crank', variants: ['take the crank', 'take the iron crank', 'pick up the crank'] },
  { golden: 'take rope', variants: ['take the rope', 'pick up the rope', 'get rope'] },
  { golden: 'take hood', variants: ['take the hood', 'pick up the hood'] },
  // Round 4b (verifier) additions.
  { golden: 'melt ice', variants: ['use lantern on ice', 'melt the ice with the lantern', 'put lantern on ice'] },
  { golden: 'turn wheel', variants: ['turn the wheel clockwise', 'turn wheel anticlockwise', 'spin the wheel'] },
  { golden: 'say homeward', variants: ['chant homeward', 'whisper homeward', 'utter homeward'] },
  { golden: 'give lantern to shade', variants: ['hand lantern to shade', 'offer the lantern to the shade', 'present lantern to shade', 'show lantern to shade'] },
  { golden: 'kindle lamp', variants: ['ignite lamp', 'relight the lamp'] },
  { golden: 'move sheet', variants: ['pull the sheet aside', 'pull the dust sheet off', 'move sheet aside'] },
  { golden: 'tie rope', variants: ['attach rope to ring', 'secure the rope to the ring', 'knot the rope'] },
  { golden: 'search hearth', variants: ['search fireplace', 'search inside the hearth', 'search in the hearth'] },
  { golden: 'search shards', variants: ['sift shards', 'sift through the shards', 'search through shards'] },
  { golden: 'drop all', variants: ['drop all items', 'drop all the things'] },
  // Round 5 additions.
  { golden: 'search hearth', variants: [
    'look under hearthstone', 'look under the hearthstone', 'look under the hearth', 'look beneath the hearthstone',
    'look behind the hearthstone', 'search under the hearth',
  ] },
  { golden: 'melt ice', variants: ['wait', 'z', 'wait here', 'wait for the ice to melt', 'wait a while', 'wait 3 turns', 'wait until the ice melts'] },
  { golden: 'fill lantern', variants: ['refill lantern', 'refill the lantern', 'top up lantern', 'top up the lantern', 'fill up the lantern', 'refuel lantern', 'dip lantern in vat'] },
  { golden: 'give lantern to shade', variants: ['give shade the lantern', 'give the shade the lantern', 'give shade lantern', 'hand the shade the lantern'] },
  { golden: 'drop lantern', variants: ['leave lantern', 'leave the lantern here', 'set lantern down', 'set the lantern down', 'set down the lantern', 'put lantern here', 'drop lantern here'] },
  { golden: 'move sheet', variants: ['look under sheet', 'look beneath the dust sheet'] },
]

describe('lanternfall phrasings: variants of the walkthrough actions have the same effect', () => {
  for (const entry of CASES) {
    const before = stateBefore(entry.golden, entry.occurrence ?? 1)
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

describe('lanternfall phrasings: going down a tied rope', () => {
  const tied = engine.step(stateBefore('tie rope'), 'tie rope').state
  const downhill = engine.step(tied, 'd').state
  for (const variant of ['go down the rope', 'climb down the rope', 'climb down', 'go down', 'climb down the shaft', 'descend']) {
    it(`"${variant}" goes down`, () => {
      const result = engine.step(tied, variant)
      expect(result.state.location, textOf(result.output)).toBe(downhill.location)
    })
  }
})

describe('lanternfall phrasings: look', () => {
  const lit = stateBefore('take key')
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
      const base = stateBefore('unlock cabinet with key')
      expect(engine.step(base, variant).output).toEqual(engine.step(base, golden).output)
    })
  }
  it('"look through window" and "go through door" still parse sensibly', () => {
    const base = stateBefore('take key')
    expect(textOf(engine.step(base, 'look through window').output)).not.toContain('what do you want')
    expect(textOf(engine.step(base, 'go through door').output)).not.toContain('what do you want')
  })
})
