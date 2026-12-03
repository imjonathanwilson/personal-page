// Lanternfall light, darkness and falls: what a light left behind does, dim warnings, the tallow vat, blind moves and
// the dark-room fall. The exhaustive version of the light rule is lanternfall-light-invariant.test.ts; these are the
// named cases the playtest ledger found (ledger numbers in the test names).
import { describe, expect, it } from 'vitest'
import { moveItem, setFlag, setFuel } from '../index.ts'
import type { Direction, GameState } from '../index.ts'
import { ROOM_SPECS } from '../worlds/lanternfall/data.ts'
import { MESSAGES } from '../worlds/lanternfall/prose.ts'
import {
  MOTH_LURE_ROUTE, carry, directionBetween, lanternLeftBehind, litAt, newLanternfall, roomSpec, runCommands, say, solve,
  startAt, teleport, textOf, withLight, withLitLantern,
} from './lanternfall-support.ts'

const engine = newLanternfall()

describe('a light left in the dark never strands the player (ledger #17, #18, #34)', () => {
  it.each([
    ['lamp_hall', 'chandlery'],
    ['lamp_hall', 'wick_stair'],
    ['sunwell', 'grinders_shop'],
  ])('%s to %s opens while the lit, never-handled lantern lies beyond', (from, target) => {
    const lying = lanternLeftBehind(engine, from, target, { lit: true, handled: false })
    const moved = say(engine, lying, `go ${directionBetween(from, target)}`)
    expect(moved.state.location).toBe(target)
    expect(moved.text).not.toContain('black as pitch')
  })

  it('still blocks a player with no light when nothing is lit in the dark room', () => {
    const blocked = say(engine, startAt(engine, 'lamp_hall', 2), `go ${directionBetween('lamp_hall', 'chandlery')}`)
    expect(blocked.state.location).toBe('lamp_hall')
    expect(blocked.text).toContain('black as pitch')
  })

  it('repro: drop the lantern in the Chandlery, step out, step back in', () => {
    const run = runCommands(engine, litAt(engine, 'chandlery', 2), [
      'drop lantern', `go ${directionBetween('chandlery', 'lamp_hall')}`, `go ${directionBetween('lamp_hall', 'chandlery')}`,
    ])
    expect(run.state.location).toBe('chandlery')
    expect(run.state.items.lantern).toBe('chandlery')
  })

  it('seed 2 repro: a lantern that burned out in the Chandlery can be felt for and refilled', () => {
    const toChandlery = directionBetween('lamp_hall', 'chandlery')
    const back = directionBetween('chandlery', 'lamp_hall')
    const lying = lanternLeftBehind(engine, 'lamp_hall', 'chandlery', { lit: false, handled: true })
    const run = runCommands(engine, lying, [`go ${toChandlery}`, 'take lantern', `go ${back}`])
    expect(textOf(run.output)).not.toContain('black as pitch')
    expect(textOf(run.output)).toContain('grope in the dark and find')
    expect(run.state.items.lantern).toBe('inventory')
    expect(run.state.location === 'lamp_hall' || run.state.deaths > 0).toBe(true)
    const refilled = runCommands(engine, { ...run.state, location: 'lamp_hall' }, ['fill lantern', 'light lantern', `go ${toChandlery}`])
    expect(refilled.state.location).toBe('chandlery')
  })

  it('Sunwell variant: a dead lantern in the Lens-Grinders Shop can be fetched', () => {
    const lying = lanternLeftBehind(engine, 'sunwell', 'grinders_shop', { lit: false, handled: true })
    const run = runCommands(engine, lying, [`go ${directionBetween('sunwell', 'grinders_shop')}`, 'take lantern'])
    expect(run.state.location).toBe('grinders_shop')
    expect(run.state.items.lantern).toBe('inventory')
  })

  it.each([true, false])('a lantern left two rooms away (lit: %s) still opens the way down from Lantern Hall', (lit) => {
    const lying = lanternLeftBehind(engine, 'lamp_hall', 'dipping_hall', { lit, handled: true })
    const moved = say(engine, lying, `go ${directionBetween('lamp_hall', 'wick_stair')}`)
    expect(moved.state.location).toBe('wick_stair')
    if (lit) expect(moved.text).not.toContain('black as pitch')
  })

  it('a player who never carried a light is still blocked, and so is one whose lantern lies in a lit room', () => {
    const toStair = `go ${directionBetween('lamp_hall', 'wick_stair')}`
    expect(say(engine, startAt(engine, 'lamp_hall', 2), toStair).state.location).toBe('lamp_hall')
    const handled = moveItem(moveItem(engine.start(2).state, 'lantern', 'inventory'), 'lantern', 'lodge')
    expect(say(engine, teleport(handled, 'lamp_hall'), toStair).state.location).toBe('lamp_hall')
  })

  it('feeling for a light works only on light sources', () => {
    const dark = teleport(carry(engine.start(2).state, 'tallow_candle'), 'chandlery')
    const drop = runCommands(engine, { ...dark, lit: [] }, ['drop candle', 'take candle'])
    expect(textOf(drop.output)).toContain('grope in the dark and find')
    const other = say(engine, teleport(moveItem(engine.start(2).state, 'brass_key', 'chandlery'), 'chandlery'), 'take key')
    expect(other.text).toContain("can't see any key")
  })

  it('a dead lantern is not stranded either: the vat refills it and the exits open again', () => {
    const start = engine.start(1).state
    const dead = { ...carry(teleport(start, 'lamp_hall'), 'lantern'), fuel: { ...start.fuel, lantern: 0 } }
    expect(engine.step(dead, 'go down').state.location).toBe('lamp_hall')
    const refilled = runCommands(engine, dead, ['fill lantern', 'light lantern', 'go down'])
    expect(refilled.state.location).toBe('wick_stair')
  })

  it('a dead light in a self-lit cave room lets the player leave through the dark', () => {
    const start = engine.start(1).state
    for (const room of ['moth_choir', 'frost_window', 'sunwell', 'underlight']) {
      const darkExit = roomSpec(room).exits.find((exit) => roomSpec(exit.to).dark)
      if (!darkExit) continue
      const base = ['p_rope', 'p_homeward'].reduce(solve, solve(teleport(start, room), darkExit.condition.replace('puzzle:', '')))
      const dead = { ...carry(base, 'lantern'), fuel: { ...base.fuel, lantern: 0 }, lit: [] as string[] }
      expect(engine.step(dead, `go ${darkExit.direction}`).state.location, room).toBe(darkExit.to)
    }
    const choir = teleport(start, 'moth_choir')
    const deadInChoir = { ...carry(choir, 'lantern'), fuel: { ...choir.fuel, lantern: 0 } }
    expect(engine.step(deadInChoir, 'go east').state.location).toBe('moth_stair')
  })

  it('a lantern that burns out while the player stands in the Moth Choir still lets them leave east', () => {
    const run = runCommands(engine, withLight(startAt(engine, 'moth_choir'), 'lantern', 2), ['wait', 'wait'])
    expect(run.state.lit).toEqual([])
    expect(run.state.fuel.lantern).toBe(0)
    expect(textOf(run.output)).toContain('flickers and dies')
    expect(engine.step(run.state, 'go east').state.location).toBe('moth_stair')
  })

  it('amendment 22: the Moth Choir exit opens with no light to be had, but not with an unlit light that has fuel', () => {
    const choir = startAt(engine, 'moth_choir')
    expect(engine.step(choir, 'go east').state.location).toBe('moth_stair')
    const unlitWithFuel = say(engine, carry(choir, 'lantern'), 'go east')
    expect(unlitWithFuel.state.location).toBe('moth_choir')
    expect(unlitWithFuel.text).toContain('black as pitch')
  })
})

describe('a lit lantern left in a dark room comes back with the player after a fall', () => {
  it('(ledger #17) the lantern lies lit in the Dipping Hall and the player falls in the gallery: it returns and the way down works', () => {
    let proven = false
    for (let seed = 1; seed <= 200 && !proven; seed += 1) {
      const lying = { ...moveItem(startAt(engine, 'gallery', seed), 'lantern', 'dipping_hall'), lit: ['lantern'] }
      const result = engine.step(lying, 'go north')
      if (result.state.deaths !== 1) continue
      proven = true
      expect(result.state.location).toBe('lamp_hall')
      expect(result.state.items.lantern).toBe('inventory')
      expect(textOf(result.output)).toContain(MESSAGES.respawnLantern.toLowerCase())
      const onward = runCommands(engine, result.state, ['light lantern', 'go east', 'go west', 'go down'])
      expect(onward.state.location).toBe('wick_stair')
    }
    expect(proven, 'no seed produced a fall').toBe(true)
  })

  it('dropping a lit lantern in a dark room, wandering on and falling returns the lantern at respawn', () => {
    const toGallery = directionBetween('dipping_hall', 'gallery')
    const toHall = directionBetween('gallery', 'dipping_hall')
    let proven = false
    for (let seed = 1; seed <= 200 && !proven; seed += 1) {
      const dropped = engine.step(litAt(engine, 'dipping_hall', seed), 'drop lantern').state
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
})

describe('a lantern left as the moth lure never strands the player (ledger #34, #35)', () => {
  const toLanternHall = (waitCount: number): string[] => [
    ...MOTH_LURE_ROUTE, 's', 'take hood', 'n', 'e', 'e', 'n', 'u', 'u', ...Array.from({ length: waitCount }, () => 'wait'),
  ]

  it('the dead candle in Lantern Hall still lets the player back into the dark', () => {
    const run = runCommands(engine, engine.start(2).state, [...toLanternHall(40), 'd'])
    expect(run.state.items.lantern).toBe('moth_choir')
    expect(run.state.location).not.toBe('lamp_hall')
    expect(textOf(run.output)).not.toContain('black as pitch beyond. You')
  })

  it('a fall does not fetch back a lantern lying in a lit room', () => {
    // Amendment 22: with the lantern left as the lure and the candle dead, nothing usable is on this side, so the
    // dark is open and a fall is possible; the respawn leaves the lure where it is.
    let state = runCommands(engine, engine.start(2).state, toLanternHall(45)).state
    for (let attempt = 0; attempt < 80 && state.deaths === 0; attempt += 1) {
      state = engine.step(state, state.location === 'lamp_hall' ? 'd' : 'u').state
    }
    expect(state.deaths).toBeGreaterThan(0)
    expect(state.items.lantern).toBe('moth_choir')
  })
})

describe('light warnings are only for lights the player can see (ledger #13, #19, #47)', () => {
  /** Waits until the light is out; returns the fuel level after each turn on which a dim warning printed. */
  function warningLevels(state: GameState, lightName: string, maxTurns: number): { levels: number[]; dies: number } {
    const itemId = lightName === 'storm lantern' ? 'lantern' : 'tallow_candle'
    const levels: number[] = []
    let dies = 0
    let current = state
    for (let turn = 0; turn < maxTurns; turn += 1) {
      const result = say(engine, current, 'wait')
      if (result.text.includes(`your ${lightName} is growing dim`)) levels.push(result.state.fuel[itemId])
      if (result.text.includes(`your ${lightName} flickers and dies`)) dies += 1
      current = result.state
    }
    return { levels, dies }
  }

  it('the lantern warns exactly once each at fuel 60, 25 and 10, then dies once', () => {
    const run = warningLevels(withLight(startAt(engine, 'pass_road'), 'lantern', 70), 'storm lantern', 75)
    expect(run.levels).toEqual([60, 25, 10])
    expect(run.dies).toBe(1)
  })

  it('the candle warns once, at fuel 10 only, and does not use the lantern thresholds', () => {
    const run = warningLevels(withLight(startAt(engine, 'pass_road'), 'tallow_candle', 40), 'tallow candle', 45)
    expect(run.levels).toEqual([10])
    expect(run.dies).toBe(1)
  })

  it('an unlit lantern burns nothing and never warns', () => {
    const base = setFuel(carry(startAt(engine, 'pass_road'), 'lantern'), 'lantern', 61)
    const run = runCommands(engine, base, Array(5).fill('wait'))
    expect(run.state.fuel.lantern).toBe(61)
    expect(textOf(run.output)).not.toContain('growing dim')
  })

  describe('a lantern lying elsewhere', () => {
    const dimming = (state: GameState): GameState => setFuel(state, 'lantern', 11)

    it('says nothing about a lantern burning in a distant room', () => {
      const lying = dimming(lanternLeftBehind(engine, 'sunwell', 'moth_choir', { lit: true, handled: true }))
      expect(runCommands(engine, lying, ['wait', 'wait', 'wait']).output.join(' ').toLowerCase()).not.toContain('growing dim')
      const dies = runCommands(engine, setFuel(lying, 'lantern', 1), ['wait'])
      expect(textOf(dies.output)).not.toContain('flickers and dies')
      expect(dies.state.lit).not.toContain('lantern')
    })

    it('still warns when the lantern is carried or lies in the same room', () => {
      const carried = runCommands(engine, dimming(litAt(engine, 'lamp_hall', 2)), ['wait'])
      expect(textOf(carried.output)).toContain('your storm lantern is growing dim')
      const sameRoom = dimming(lanternLeftBehind(engine, 'moth_choir', 'moth_choir', { lit: true, handled: true }))
      expect(say(engine, sameRoom, 'wait').text).toContain('the storm lantern is growing dim')
      expect(say(engine, setFuel(sameRoom, 'lantern', 1), 'wait').text).toContain('the storm lantern flickers and dies')
    })
  })

  describe('the vat hint', () => {
    const lowLantern = (): GameState => setFuel(litAt(engine, 'lodge'), 'lantern', 27)

    it.each([
      ['a carried lantern', ['wait', 'wait'], true],
      ['a lantern burning in the player\'s room', ['drop lantern', 'wait', 'wait'], true],
      ['a lantern burning in another room', ['drop lantern', 'e', 'wait', 'wait'], false],
    ])('is printed for %s: %s', (_label, commands, printed) => {
      expect(textOf(runCommands(engine, lowLantern(), commands).output).includes('tallow vat')).toBe(printed)
    })
  })
})

describe('the tallow vat and the flame', () => {
  const start = engine.start(1).state

  it('filling the lantern at the vat resets its fuel to 400', () => {
    const hall = teleport(start, 'lamp_hall')
    // Lit: the fill sets 400, then the end-of-turn burn takes exactly one unit.
    const litBefore = { ...withLitLantern(hall), fuel: { ...start.fuel, lantern: 100 } }
    expect(engine.step(litBefore, 'fill lantern').state.fuel.lantern).toBe(399)
    // Unlit: nothing burns, so the vat leaves it at exactly 400.
    const unlitBefore = { ...carry(hall, 'lantern'), fuel: { ...start.fuel, lantern: 100 } }
    expect(engine.step(unlitBefore, 'fill lantern').state.fuel.lantern).toBe(400)
  })

  it('refilling a full lantern is told apart from a real refill', () => {
    const hall = carry(teleport(start, 'lamp_hall'), 'lantern')
    const first = say(engine, { ...hall, fuel: { ...hall.fuel, lantern: 100 } }, 'fill lantern')
    expect(first.text).toContain(MESSAGES.vatFill.toLowerCase())
    expect(say(engine, first.state, 'fill lantern').text).toContain(MESSAGES.vatFull.toLowerCase())
  })

  it('refuses to put a light in a container (the flame needs air)', () => {
    const base = litAt(engine, 'mould_room')
    const opened = { ...base, containers: { ...base.containers, cabinet: { open: true, locked: false } } }
    const result = say(engine, opened, 'put lantern in cabinet')
    expect(result.text).toContain(MESSAGES.flameNeedsAir.toLowerCase())
    expect(result.state.items.lantern).toBe('inventory')
    expect(result.state.lit).toContain('lantern')
  })
})

describe('a room entered blind has not been seen (ledger #91)', () => {
  const blindRoute = ['w', 'take lantern', 'light lantern', 'e', 'n', 'd', 'd', 'extinguish lantern', 'e']

  it('a blind move says you feel your way', () => {
    const dark = startAt(engine, 'dipping_hall')
    const fixedRoll = engine.step({ ...dark, rng: 12345 }, 'go east')
    if (fixedRoll.state.deaths === 0) expect(textOf(fixedRoll.output)).toContain('you feel your way east')
    let sawMove = false
    for (let seed = 1; seed <= 40 && !sawMove; seed += 1) {
      const attempt = engine.step({ ...dark, rng: seed }, 'go east')
      if (attempt.state.location === 'mould_room') {
        sawMove = true
        expect(textOf(attempt.output)).toContain('you feel your way east')
      }
    }
    expect(sawMove).toBe(true)
  })

  it('seed 3: the first lit visit after a blind step prints the room in full, the second is brief', () => {
    const blind = runCommands(engine, engine.start(3).state, blindRoute)
    expect(blind.state.location).toBe('mould_room')
    expect(textOf(blind.results[blind.results.length - 1].output)).toContain('feel your way')
    expect(blind.state.visited).not.toContain('mould_room')
    const lit = runCommands(engine, blind.state, ['w', 'light lantern', 'e'])
    const arrival = textOf(lit.results[lit.results.length - 1].output)
    expect(arrival).toContain('lens-moulds crowd the benches')
    expect(arrival).toContain('iron cabinet')
    expect(lit.state.visited).toContain('mould_room')
    const again = runCommands(engine, lit.state, ['w', 'e'])
    expect(textOf(again.results[again.results.length - 1].output)).not.toContain('lens-moulds')
  })

  it('lighting a light in a room entered blind describes it in full and marks it seen', () => {
    const blind = runCommands(engine, engine.start(3).state, blindRoute)
    const lit = runCommands(engine, blind.state, ['light lantern'])
    expect(textOf(lit.output)).toContain('lens-moulds crowd the benches')
    expect(lit.state.visited).toContain('mould_room')
  })
})

describe('a wall in the dark is not a misjudged step (ledger #50)', () => {
  const underground = (): GameState => runCommands(engine, engine.start(1).state, ['w', 'take lantern', 'light lantern', 'e', 'n', 'd', 'extinguish lantern']).state

  it('bumping a missing exit or a shut door never causes a fall', () => {
    const start = underground()
    const bumps = runCommands(engine, start, Array.from({ length: 60 }, () => 'n'))
    expect(bumps.state.deaths).toBe(0)
    expect(bumps.state.location).toBe(start.location)
    expect(textOf(bumps.output)).not.toContain('misjudge')
  })

  it('a real step in the dark can still fall', () => {
    let state = underground()
    for (let attempt = 0; attempt < 200 && state.deaths === 0; attempt += 1) {
      state = engine.step(state, state.location === 'wick_stair' ? 'd' : 'u').state
    }
    expect(state.deaths).toBeGreaterThan(0)
  })

  // The message each puzzle-gated exit prints while its puzzle is unsolved (mirrors BLOCKED_TEXT in the world builder).
  const BLOCKED_MESSAGE: Record<string, string> = {
    p_mirror: MESSAGES.blockedMirror,
    p_bells: MESSAGES.blockedBells,
    p_ferry: MESSAGES.blockedFerry,
    p_sluice: MESSAGES.blockedSluice,
    p_homeward: MESSAGES.blockedHomeward,
    p_rope: MESSAGES.blockedRope,
  }
  const ALL_DIRECTIONS: Direction[] = [
    'north', 'south', 'east', 'west', 'northeast', 'northwest', 'southeast', 'southwest', 'up', 'down', 'in', 'out',
  ]
  const PUZZLE_EXITS = ROOM_SPECS.flatMap((room) =>
    room.exits.filter((exit) => exit.condition !== '').map((exit) => ({ room, exit, label: `${room.id} ${exit.direction}` })),
  )
  const TRIES = 60

  describe('from a room a puzzle holds shut', () => {
    it('finds the puzzle-gated exits in dark rooms to exercise', () => {
      expect(PUZZLE_EXITS.length).toBeGreaterThanOrEqual(6)
      for (const { room, exit } of PUZZLE_EXITS) {
        expect(room.dark, `${room.id} ${exit.direction}`).toBe(true)
        expect(BLOCKED_MESSAGE[exit.condition], exit.condition).toBeDefined()
      }
    })

    it.each(PUZZLE_EXITS)('$label: a shut exit takes no step, never falls, and says why', ({ room, exit }) => {
      const dark = startAt(engine, room.id)
      expect(dark.lit).toEqual([])
      const run = runCommands(engine, dark, Array.from({ length: TRIES }, () => exit.direction))
      expect(run.state.deaths).toBe(0)
      expect(run.state.location).toBe(room.id)
      expect(textOf(run.output)).not.toContain('misjudge')
      expect(textOf(run.output)).not.toContain('feel your way')
      for (const result of run.results) {
        expect(result.output.join('\n')).toContain(BLOCKED_MESSAGE[exit.condition])
        expect(result.state.location).toBe(room.id)
      }
    })

    it.each(PUZZLE_EXITS)('$label: once the puzzle is solved the same step in the dark can fall', ({ room, exit }) => {
      // Control: the exit is now a real step, so the protection above comes from the shut exit and not from the room.
      const open = setFlag(startAt(engine, room.id), `puzzle:${exit.condition}`, true)
      // Each attempt starts from the same position but carries the rolling seed forward.
      let fell = false
      let rng = open.rng
      for (let attempt = 0; attempt < 300 && !fell; attempt += 1) {
        const result = engine.step({ ...open, rng }, exit.direction)
        rng = result.state.rng
        fell = result.state.deaths > 0
      }
      expect(fell).toBe(true)
    })
  })

  it('a direction with no exit prints the engine no-exit text from every dark room, and never falls', () => {
    for (const room of ROOM_SPECS.filter((spec) => spec.dark)) {
      const missing = ALL_DIRECTIONS.filter((direction) => !room.exits.some((exit) => exit.direction === direction))
      expect(missing.length, room.id).toBeGreaterThan(0)
      const run = runCommands(engine, startAt(engine, room.id), Array.from({ length: TRIES }, (_unused, index) => missing[index % missing.length]))
      expect(run.state.deaths, room.id).toBe(0)
      expect(run.state.location, room.id).toBe(room.id)
      for (const result of run.results) expect(result.output.join('\n'), room.id).toContain("You can't go that way.")
    }
  })
})
