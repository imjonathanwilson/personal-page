import { describe, expect, it } from 'vitest'
import { moveItem, setFuel } from '../index.ts'
import type { GameState } from '../index.ts'
import { lanternfallWorld } from '../worlds/lanternfall/index.ts'
import { MESSAGES } from '../worlds/lanternfall/prose.ts'
import {
  carry, directionBetween, newLanternfall, runCommands, teleport, textOf, withLitLantern,
} from './lanternfall-support.ts'

const engine = newLanternfall()
const start = engine.start(1).state

function lit(state: GameState, itemId: string, fuel: number): GameState {
  const carried = moveItem(state, itemId, 'inventory')
  return setFuel({ ...carried, lit: carried.lit.includes(itemId) ? carried.lit : [...carried.lit, itemId] }, itemId, fuel)
}

/** Waits until the light is out; returns the fuel level after each turn on which a dim warning printed. */
function warningLevels(state: GameState, lightName: string, maxTurns: number): { levels: number[]; dies: number } {
  const levels: number[] = []
  let dies = 0
  let current = state
  for (let turn = 0; turn < maxTurns; turn += 1) {
    const result = engine.step(current, 'wait')
    const text = textOf(result.output)
    const itemId = lightName === 'storm lantern' ? 'lantern' : 'tallow_candle'
    if (text.includes(`your ${lightName} is growing dim`)) levels.push(result.state.fuel[itemId])
    if (text.includes(`your ${lightName} flickers and dies`)) dies += 1
    current = result.state
  }
  return { levels, dies }
}

describe('lanternfall dim-light warnings', () => {
  it('the lantern warns exactly once each at fuel 60, 25 and 10, then dies once', () => {
    const run = warningLevels(lit(teleport(start, 'pass_road'), 'lantern', 70), 'storm lantern', 75)
    expect(run.levels).toEqual([60, 25, 10])
    expect(run.dies).toBe(1)
  })

  it('the candle warns once, at fuel 10 only, and does not use the lantern thresholds', () => {
    const run = warningLevels(lit(teleport(start, 'pass_road'), 'tallow_candle', 40), 'tallow candle', 45)
    expect(run.levels).toEqual([10])
    expect(run.dies).toBe(1)
  })

  it('an unlit lantern burns nothing and never warns', () => {
    const base = setFuel(carry(teleport(start, 'pass_road'), 'lantern'), 'lantern', 61)
    const run = runCommands(engine, base, Array(5).fill('wait'))
    expect(run.state.fuel.lantern).toBe(61)
    expect(textOf(run.output)).not.toContain('growing dim')
  })
})

describe('lanternfall moth and hood puzzle', () => {
  const inHollow = (state: GameState): GameState => teleport(state, 'hollow')

  it('the hood cannot be taken while the moths cover it, even with a lit light in hand', () => {
    const result = engine.step(inHollow(withLitLantern(start)), 'take hood')
    expect(textOf(result.output)).toContain(MESSAGES.hoodCovered.toLowerCase())
    expect(result.state.items.silk_hood).toBe('hollow')
  })

  it('"take all" in the hollow leaves the hood behind and says why', () => {
    const base = moveItem(inHollow(withLitLantern(start)), 'amber_pane', 'hollow')
    const result = engine.step(base, 'take all')
    expect(result.state.items.silk_hood).toBe('hollow')
    expect(result.state.items.amber_pane).toBe('inventory')
    expect(textOf(result.output)).toContain(MESSAGES.hoodCovered.toLowerCase())
  })

  it('a lit light on the choir floor lures the moths, and then the hood can be taken and scores', () => {
    const lantern = moveItem({ ...withLitLantern(teleport(start, 'moth_choir')) }, 'lantern', 'inventory')
    const dropped = engine.step(lantern, 'drop lantern')
    expect(dropped.state.items.lantern).toBe('moth_choir')
    expect(dropped.state.lit).toContain('lantern')
    expect(textOf(dropped.output)).toContain(MESSAGES.mothsLeave.toLowerCase())
    const hollow = inHollow(dropped.state)
    const taken = engine.step(hollow, 'take hood')
    expect(taken.state.items.silk_hood).toBe('inventory')
    expect(textOf(taken.output)).toContain(MESSAGES.hoodFree.toLowerCase())
  })

  it('an unlit light on the choir floor does not lure them, and picking the light up brings them back', () => {
    const choir = carry(teleport(start, 'moth_choir'), 'lantern')
    const dropped = engine.step(choir, 'drop lantern').state
    expect(engine.step(inHollow(dropped), 'take hood').state.items.silk_hood).toBe('hollow')

    const litDropped = engine.step(withLitLantern(teleport(start, 'moth_choir')), 'drop lantern').state
    expect(engine.step(inHollow(litDropped), 'take hood').state.items.silk_hood).toBe('inventory')
    const back = engine.step(teleport(litDropped, 'moth_choir'), 'take lantern')
    expect(textOf(back.output)).toContain(MESSAGES.mothsReturn.toLowerCase())
    expect(engine.step(inHollow(back.state), 'take hood').state.items.silk_hood).toBe('hollow')
  })

  it('a lit light dropped on the silk ledge or in the hollow does not lure the moths', () => {
    for (const room of ['silk_ledge', 'hollow']) {
      const dropped = engine.step(withLitLantern(teleport(start, room)), 'drop lantern')
      expect(textOf(dropped.output), room).toContain(MESSAGES.mothsIgnore.toLowerCase())
      expect(engine.step(inHollow(moveItem(dropped.state, 'lantern', room)), 'take hood').state.items.silk_hood, room).toBe('hollow')
    }
  })
})

describe('lanternfall bells', () => {
  const vault = withLitLantern(teleport(start, 'bell_vault'))
  const ring = (...names: string[]): ReturnType<typeof runCommands> => runCommands(engine, vault, names.map((name) => `ring ${name} bell`))
  const solved = (state: GameState): boolean => state.flags['puzzle:p_bells'] === true

  it('great, middle, small opens the vault and the way up', () => {
    expect(engine.step(vault, 'go up').state.location).toBe('bell_vault')
    const run = ring('great', 'middle', 'small')
    expect(solved(run.state)).toBe(true)
    expect(textOf(run.output)).toContain(MESSAGES.bellsSolved.toLowerCase())
    expect(engine.step(run.state, 'go up').state.location).toBe('bell_niche')
  })

  it('every other order leaves the vault shut', () => {
    for (const order of [
      ['great', 'small', 'middle'], ['middle', 'great', 'small'], ['middle', 'small', 'great'],
      ['small', 'middle', 'great'], ['small', 'great', 'middle'], ['great', 'middle', 'great'],
    ]) {
      const run = ring(...order)
      expect(solved(run.state), order.join(',')).toBe(false)
      expect(engine.step(run.state, 'go up').state.location, order.join(',')).toBe('bell_vault')
    }
  })

  it('a wrong bell resets the sequence: two right bells then a wrong one needs a full restart', () => {
    const wrong = ring('great', 'small')
    expect(textOf(wrong.output)).toContain(MESSAGES.bellsWrongOrder.toLowerCase())
    // After the reset, finishing with the previously correct next bell does nothing.
    const stale = runCommands(engine, wrong.state, ['ring middle bell', 'ring small bell'])
    expect(solved(stale.state)).toBe(false)
    const fresh = runCommands(engine, wrong.state, ['ring great bell', 'ring middle bell', 'ring small bell'])
    expect(solved(fresh.state)).toBe(true)
  })

  it('restarting with the great bell after a mistake counts as a fresh first ring', () => {
    const run = ring('great', 'great', 'middle', 'small')
    expect(solved(run.state)).toBe(true)
  })

  it('ringing a bell after the vault is open changes nothing', () => {
    const done = ring('great', 'middle', 'small').state
    const after = runCommands(engine, done, ['ring small bell', 'ring great bell'])
    expect(solved(after.state)).toBe(true)
    expect(textOf(after.output)).not.toContain(MESSAGES.bellsWrongOrder.toLowerCase())
  })
})

describe('lanternfall rat domain', () => {
  const domain = ['dipping_hall', 'mould_room', 'drying_loft', 'rat_run', 'tallow_cellars', 'rat_nest']
  const treasures = Object.values(lanternfallWorld.items).filter((item) => item.treasure).map((item) => item.id)
  const lights = Object.values(lanternfallWorld.items).filter((item) => item.light).map((item) => item.id)
  const seeds = Array.from({ length: 30 }, (_, index) => index + 1)

  it('never enters Lantern Hall or anything outside its own rooms, and does move around', () => {
    const visited = new Set<string>()
    for (const seed of seeds) {
      let state = teleport(engine.start(seed).state, 'pass_road')
      for (let turn = 0; turn < 150; turn += 1) {
        state = engine.step(state, 'wait').state
        const room = String(state.flags['rat:room'])
        visited.add(room)
        expect(domain, `seed ${seed} turn ${turn}: rat in ${room}`).toContain(room)
        expect(room).not.toBe('lamp_hall')
      }
    }
    expect(visited.size).toBeGreaterThan(2)
  })

  it('never takes lights or treasures, whatever room of its own they are left in, and never reaches Lantern Hall goods', () => {
    const rooms = ['dipping_hall', 'mould_room', 'drying_loft', 'rat_run', 'tallow_cellars']
    for (const seed of seeds) {
      let state = teleport(engine.start(seed).state, 'pass_road')
      const placed: Record<string, string> = {}
      const guarded = [...lights, ...treasures]
      guarded.forEach((itemId, index) => {
        placed[itemId] = rooms[index % rooms.length]
        state = moveItem(state, itemId, placed[itemId])
      })
      state = moveItem(state, 'rope', 'lamp_hall')
      for (let turn = 0; turn < 150; turn += 1) {
        state = engine.step(state, 'wait').state
        for (const itemId of guarded) expect(state.items[itemId], `seed ${seed} turn ${turn} ${itemId}`).toBe(placed[itemId])
        expect(state.items.rope, `seed ${seed} turn ${turn} rope`).toBe('lamp_hall')
      }
    }
  })
})

describe('lanternfall mirror and the Eye door', () => {
  const sunwell = withLitLantern(teleport(start, 'sunwell'))
  const eyeDirection = directionBetween('eye_corridor', 'lens_vault') ?? 'east'

  function tryEye(state: GameState): GameState {
    return engine.step(teleport(state, 'eye_corridor'), `go ${eyeDirection}`).state
  }

  it('the Eye door is shut before the mirror is touched', () => {
    const result = engine.step(teleport(sunwell, 'eye_corridor'), `go ${eyeDirection}`)
    expect(result.state.location).toBe('eye_corridor')
    expect(textOf(result.output)).toContain(MESSAGES.blockedMirror.toLowerCase())
  })

  it('facing east opens the door, and it stays open after turning the mirror away', () => {
    const east = engine.step(sunwell, 'turn mirror east').state
    expect(tryEye(east).location).toBe('lens_vault')
    const away = engine.step(east, 'turn mirror south').state
    expect(tryEye(away).location).toBe('lens_vault')
  })

  it('the cycle of plain turns opens it on the third turn, not before', () => {
    const first = engine.step(sunwell, 'turn mirror').state
    const second = engine.step(first, 'turn mirror').state
    expect(tryEye(first).location).toBe('eye_corridor')
    expect(tryEye(second).location).toBe('eye_corridor')
    const third = engine.step(second, 'turn mirror').state
    expect(tryEye(third).location).toBe('lens_vault')
  })

  it('facing west, north or south does not open it and does not score', () => {
    // Settle the one-time lantern-lighting award first so only the mirror could change the score.
    const settled = engine.step(sunwell, 'wait').state
    for (const facing of ['west', 'north', 'south']) {
      const turned = engine.step(settled, `turn mirror ${facing}`).state
      expect(turned.awarded, facing).toEqual(settled.awarded)
      expect(turned.score, facing).toBe(settled.score)
      expect(tryEye(turned).location, facing).toBe('eye_corridor')
    }
  })
})

describe('lanternfall softlock regressions', () => {
  it('dropping a lit lantern in a dark room, wandering on and falling returns the lantern at respawn', () => {
    const toGallery = directionBetween('dipping_hall', 'gallery')
    const toHall = directionBetween('gallery', 'dipping_hall')
    expect(toGallery).toBeDefined()
    expect(toHall).toBeDefined()
    let proven = false
    for (let seed = 1; seed <= 200 && !proven; seed += 1) {
      const dropped = engine.step(withLitLantern(teleport(engine.start(seed).state, 'dipping_hall')), 'drop lantern').state
      expect(dropped.items.lantern).toBe('dipping_hall')
      // Walking into the dark gallery and back out repeatedly gives the dark a chance to claim a fall.
      let state = dropped
      for (let step = 0; step < 40 && state.deaths === 0; step += 1) {
        state = engine.step(state, `go ${state.location === 'dipping_hall' ? toGallery : toHall}`).state
      }
      if (state.deaths === 0) continue
      proven = true
      expect(state.location).toBe('lamp_hall')
      expect(state.items.lantern).toBe('inventory')
    }
    expect(proven, 'no seed produced a fall').toBe(true)
  })

  it('a lantern that burns out while the player stands in the Moth Choir still lets them leave east', () => {
    const base = lit(teleport(start, 'moth_choir'), 'lantern', 2)
    const run = runCommands(engine, base, ['wait', 'wait'])
    expect(run.state.lit).toEqual([])
    expect(run.state.fuel.lantern).toBe(0)
    expect(textOf(run.output)).toContain('flickers and dies')
    expect(engine.step(run.state, 'go east').state.location).toBe('moth_stair')
  })

  it('with no light at all, and none to be had on this side, the choir exit is open (amendment 22)', () => {
    expect(engine.step(teleport(start, 'moth_choir'), 'go east').state.location).toBe('moth_stair')
  })
})
