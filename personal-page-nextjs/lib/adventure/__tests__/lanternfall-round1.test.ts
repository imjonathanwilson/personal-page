import { describe, expect, it } from 'vitest'
import { moveItem } from '../index.ts'
import type { GameState } from '../index.ts'
import { MESSAGES } from '../worlds/lanternfall/prose.ts'
import { carry, newLanternfall, roomSpec, runCommands, teleport, textOf, withLitLantern } from './lanternfall-support.ts'

const engine = newLanternfall()
const start = engine.start(2).state

/** A lit lantern lying on the floor of `room`, with the player standing in `from` carrying nothing. */
function lanternLeftBehind(from: string, room: string): GameState {
  const lying = { ...moveItem(start, 'lantern', room), lit: ['lantern'] }
  return teleport(lying, from)
}

describe('M5 round 1 fixes', () => {
  describe('a lit lantern left in the dark never strands the player on the lit side', () => {
    const cases: Array<[string, string, string]> = [
      ['lamp_hall', 'chandlery', 'east'],
      ['lamp_hall', 'wick_stair', 'down'],
      ['sunwell', 'grinders_shop', 'west'],
    ]
    for (const [from, target, direction] of cases) {
      it(`${from} to ${target}`, () => {
        const exit = roomSpec(from).exits.find((candidate) => candidate.to === target)
        expect(exit, `${from} has an exit to ${target}`).toBeDefined()
        const moved = engine.step(lanternLeftBehind(from, target), `go ${exit?.direction ?? direction}`)
        expect(moved.state.location).toBe(target)
        expect(textOf(moved.output)).not.toContain('black as pitch')
      })
    }

    it('still blocks a player with no light when nothing is lit in the dark room', () => {
      const exit = roomSpec('lamp_hall').exits.find((candidate) => candidate.to === 'chandlery')
      const blocked = engine.step(teleport(start, 'lamp_hall'), `go ${exit?.direction}`)
      expect(blocked.state.location).toBe('lamp_hall')
      expect(textOf(blocked.output)).toContain('black as pitch')
    })

    it('repro: drop the lantern in the Chandlery, step out, step back in', () => {
      const exit = roomSpec('lamp_hall').exits.find((candidate) => candidate.to === 'chandlery')
      const back = roomSpec('chandlery').exits.find((candidate) => candidate.to === 'lamp_hall')
      const run = runCommands(engine, withLitLantern(teleport(start, 'chandlery')), [
        'drop lantern', `go ${back?.direction}`, `go ${exit?.direction}`,
      ])
      expect(run.state.location).toBe('chandlery')
      expect(run.state.items.lantern).toBe('chandlery')
    })
  })

  describe('the ice answers to waiting, as its text promises', () => {
    it('wait with a lit lantern melts it, wait without a flame does not', () => {
      const lit = engine.step(withLitLantern(teleport(start, 'ice_hall')), 'wait')
      expect(lit.state.items.rime_crown).toBe('ice_hall')
      expect(textOf(lit.output)).toContain('slumps into a shallow pool')
      const cold = engine.step(carry(teleport(start, 'ice_hall'), 'tallow_candle'), 'wait')
      expect(cold.state.items.rime_crown).toBe('nowhere')
      expect(textOf(cold.output)).toContain('time passes')
    })
    it('heat and warm are melt', () => {
      for (const verb of ['heat', 'warm']) {
        const result = engine.step(withLitLantern(teleport(start, 'ice_hall')), `${verb} ice with lantern`)
        expect(result.state.items.rime_crown, verb).toBe('ice_hall')
      }
    })
  })

  describe('putting a keeping under the Great Lamp works like dropping it', () => {
    for (const command of [
      'put star in cradle', 'put star under cage', 'put star on cradle', 'place star in lamp', 'put star under the great lamp',
    ]) {
      it(command, () => {
        const result = engine.step(carry(teleport(start, 'lamp_hall'), 'tin_star'), command)
        expect(result.state.items.tin_star).toBe('lamp_hall')
        expect(result.state.score).toBeGreaterThan(0)
        expect(textOf(result.output)).toContain(MESSAGES.keepingLaid.toLowerCase())
      })
    }
    it('a lit lantern put under the lamp is just set down', () => {
      const result = engine.step(withLitLantern(teleport(start, 'lamp_hall')), 'put lantern in cradle')
      expect(result.state.items.lantern).toBe('lamp_hall')
    })
  })

  describe('the Wickmaster answers every gift and her text follows the state', () => {
    it('declines a carried ember plainly', () => {
      const result = engine.step(carry(withLitLantern(teleport(start, 'cenotaph')), 'ember'), 'give ember to woman')
      expect(textOf(result.output)).toContain(MESSAGES.shadeDeclinesOther.toLowerCase())
      expect(result.state.items.ember).toBe('inventory')
    })
    it('examining her after the gift no longer says she waits', () => {
      const given = engine.step(withLitLantern(teleport(start, 'cenotaph')), 'give lantern to wickmaster').state
      const examined = engine.step(given, 'x woman')
      expect(textOf(examined.output)).not.toContain('waiting for a flame')
      expect(textOf(examined.output)).toContain('content')
    })
    it('the Chain Gallery stops mentioning a frayed end once the rope is tied', () => {
      const before = engine.step(withLitLantern(teleport(start, 'chain_gallery')), 'look')
      expect(textOf(before.output)).toContain('frayed end of rope')
      const tied = engine.step(carry(withLitLantern(teleport(start, 'chain_gallery')), 'rope'), 'tie rope to ring').state
      expect(textOf(engine.step(tied, 'look').output)).not.toContain('frayed')
    })
  })

  describe('nouns match the words the game prints', () => {
    it('read engraving and read letters at the workbench', () => {
      const shop = withLitLantern(teleport(start, 'grinders_shop'))
      for (const noun of ['engraving', 'letters']) {
        expect(textOf(engine.step(shop, `read ${noun}`).output), noun).not.toContain("nothing special")
      }
    })
    it('read letters at the hearthstone', () => {
      const lodge = teleport(start, 'lodge')
      expect(textOf(engine.step(lodge, 'read letters').output)).not.toContain('nothing special')
    })
    it('x amber glass and x glass reach the pane', () => {
      const held = carry(withLitLantern(teleport(start, 'grinders_shop')), 'amber_pane')
      for (const phrase of ['x amber glass', 'x glass']) {
        expect(textOf(engine.step(held, phrase).output), phrase).toContain('late afternoon')
      }
    })
  })

  describe('the mirror and the hearthstone take natural verbs', () => {
    it('aim, point, push, pull and move all swing the mirror', () => {
      const sunwell = teleport(start, 'sunwell')
      expect(engine.step(sunwell, 'aim mirror east').state.flags['puzzle:p_mirror']).toBe(true)
      expect(engine.step(sunwell, 'point mirror east').state.flags['puzzle:p_mirror']).toBe(true)
      for (const verb of ['push', 'pull', 'move']) {
        const result = engine.step(sunwell, `${verb} mirror`)
        expect(textOf(result.output), verb).toContain('west')
      }
    })
    it('lifting or moving the hearthstone reveals the key', () => {
      for (const command of ['lift hearthstone', 'move hearthstone', 'push hearthstone']) {
        const result = engine.step(teleport(start, 'lodge'), command)
        expect(result.state.items.brass_key, command).toBe('lodge')
      }
    })
  })
})
