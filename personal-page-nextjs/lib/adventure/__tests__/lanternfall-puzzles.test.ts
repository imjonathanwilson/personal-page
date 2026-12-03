// Lanternfall puzzle and hook behaviour, grouped by puzzle or area. What the player has to type is in
// lanternfall-commands.test.ts; what the room and item text says is in lanternfall-text.test.ts. Ledger numbers (#nn,
// plans/10-text-adventure/m5-findings.md) are in the test names where a playtest found the bug.
import { describe, expect, it } from 'vitest'
import { moveItem } from '../index.ts'
import type { GameState } from '../index.ts'
import { lanternfallWorld } from '../worlds/lanternfall/index.ts'
import { MESSAGES } from '../worlds/lanternfall/prose.ts'
import {
  MOTH_LURE_ROUTE, carry, directionBetween, fillMessage, litAt, newLanternfall, runCommands, say, solve, startAt,
  stateAfter, teleport, textOf, withLitLantern,
} from './lanternfall-support.ts'

const engine = newLanternfall()

describe('Lantern Hall and the keepings', () => {
  it.each([
    'put star in cradle', 'put star under cage', 'put star on cradle', 'place star in lamp', 'put star under the great lamp', 'drop star',
  ])('(ledger #29) "%s" lays the star under the Great Lamp and scores it', (command) => {
    const result = engine.step(carry(startAt(engine, 'lamp_hall', 2), 'tin_star'), command)
    expect(result.state.items.tin_star).toBe('lamp_hall')
    expect(result.state.score).toBe(5)
    expect(textOf(result.output)).toContain(MESSAGES.keepingLaid.toLowerCase())
  })

  it('a lit lantern put under the lamp is just set down', () => {
    const result = engine.step(litAt(engine, 'lamp_hall', 2), 'put lantern in cradle')
    expect(result.state.items.lantern).toBe('lamp_hall')
  })

  it('(ledger #25) seed 1 repro: a scored tin star cannot be taken back out of the hall', () => {
    const run = runCommands(engine, engine.start(1).state, ['w', 'take lantern', 'e', 'e', 'take star', 'w', 'n', 'drop star', 'take star', 'take all', 'look'])
    expect(run.state.items.tin_star).toBe('lamp_hall')
    expect(run.state.awarded).toContain('treasure:tin_star')
    expect(textOf(run.results[8].output)).toContain('are home now')
    expect(textOf(run.results[9].output)).toContain('are home now')
    expect(run.state.items.lantern).toBe('inventory')
  })

  it.each(['tin_star', 'founder_candle', 'tuning_bell', 'amber_pane', 'prism', 'silk_hood', 'rime_crown', 'hand_glass', 'signet', 'last_link', 'ember'])(
    '(ledger #54) take and take all refuse the scored keeping %s lying in Lantern Hall',
    (keeping) => {
      const laid = runCommands(engine, teleport(carry(withLitLantern(engine.start(1).state), keeping), 'lamp_hall'), ['drop all']).state
      expect(laid.awarded).toContain(`treasure:${keeping}`)
      const noun = keeping === 'silk_hood' ? 'hood' : keeping.replace('_', ' ')
      for (const command of [`take ${noun}`, 'take all', 'get all']) {
        expect(runCommands(engine, laid, [command]).state.items[keeping], command).toBe('lamp_hall')
      }
      expect(textOf(runCommands(engine, laid, [`take ${noun}`]).output)).toContain('home now')
    },
  )

  it('(ledger #51) take all answers plainly when the hall holds nothing to take, and still takes loose items', () => {
    const empty = runCommands(engine, startAt(engine, 'lamp_hall'), ['take all'])
    expect(empty.output.join('').trim()).not.toBe('')
    expect(textOf(empty.output)).toContain('nothing here to take')
    const loose = teleport(moveItem(engine.start(1).state, 'rope', 'lamp_hall'), 'lamp_hall')
    expect(textOf(runCommands(engine, loose, ['take all']).output)).toContain('coil of rope: taken')
  })

  it('kindling with keepings missing reports the count, costs a turn, and does not win', () => {
    const empty = startAt(engine, 'lamp_hall')
    const none = engine.step(empty, 'kindle lamp')
    expect(textOf(none.output)).toContain(fillMessage(MESSAGES.kindleMissing, { count: '11' }))
    expect(none.state.ended).toBeNull()
    expect(none.state.turns).toBe(empty.turns + 1)
    expect(none.state.awarded).not.toContain('e_relight')

    const dropped = runCommands(engine, carry(empty, 'tin_star'), ['drop star']).state
    expect(dropped.score).toBe(5)
    const some = engine.step(dropped, 'kindle lamp')
    expect(textOf(some.output)).toContain(fillMessage(MESSAGES.kindleMissing, { count: '10' }))
    expect(some.state.ended).toBeNull()
    expect(some.state.score).toBe(5)
  })
})

describe('the moths and the hood', () => {
  const inHollow = (state: GameState): GameState => teleport(state, 'hollow')
  const start = engine.start(1).state

  it('the hood cannot be taken while the moths cover it, even with a lit light in hand', () => {
    const result = engine.step(inHollow(withLitLantern(start)), 'take hood')
    expect(textOf(result.output)).toContain(MESSAGES.hoodCovered.toLowerCase())
    expect(textOf(result.output)).toContain('moths lie too thick')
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
    const taken = engine.step(inHollow(dropped.state), 'take hood')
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
      expect(dropped.state.items.lantern, room).toBe(room)
      expect(engine.step(inHollow(moveItem(dropped.state, 'lantern', room)), 'take hood').state.items.silk_hood, room).toBe('hollow')
    }
  })

  it.each(['lodge', 'pass_road', 'moth_choir', 'silk_ledge', 'ice_hall', 'rime_stair', 'moth_stair'])(
    '(ledger #46) a hood carried out of the hollow can be dropped and picked up again in %s',
    (room) => {
      // Not lamp_hall: a hood dropped there scores and stays home.
      const base = teleport(carry(withLitLantern(engine.start(1).state), 'silk_hood'), room)
      const run = runCommands(engine, base, ['drop hood', 'take hood'])
      expect(run.state.items.silk_hood, textOf(run.output)).toBe('inventory')
      expect(textOf(run.output)).not.toContain('moths lie too thick')
    },
  )

  it('(ledger #46) take all outside the hollow takes a dropped hood too', () => {
    const base = teleport(moveItem(withLitLantern(engine.start(1).state), 'silk_hood', 'moth_choir'), 'moth_choir')
    expect(runCommands(engine, base, ['take all']).state.items.silk_hood).toBe('inventory')
  })

  it('(ledger #33) the moths do not flutter in the Larval Hollow once they have been lured away', () => {
    const lured = runCommands(engine, engine.start(128).state, [...MOTH_LURE_ROUTE.slice(0, -1), 'drop candle', 's'])
    const waiting = textOf(runCommands(engine, lured.state, Array.from({ length: 12 }, () => 'wait')).output)
    for (const flutter of ['hums a note', 'drifts past your face', 'sleeve']) expect(waiting).not.toContain(flutter)
  })
})

describe('the bells', () => {
  const vault = litAt(engine, 'bell_vault')
  const ring = (...names: string[]): ReturnType<typeof runCommands> => runCommands(engine, vault, names.map((name) => `ring ${name} bell`))
  const solved = (state: GameState): boolean => state.flags['puzzle:p_bells'] === true

  it('great, middle, small opens the vault and the way up', () => {
    expect(engine.step(vault, 'go up').state.location).toBe('bell_vault')
    const run = ring('great', 'middle', 'small')
    expect(solved(run.state)).toBe(true)
    expect(textOf(run.output)).toContain(MESSAGES.bellsSolved.toLowerCase())
    expect(engine.step(run.state, 'go up').state.location).toBe('bell_niche')
  })

  it.each([
    [['great', 'small', 'middle']], [['middle', 'great', 'small']], [['middle', 'small', 'great']],
    [['small', 'middle', 'great']], [['small', 'great', 'middle']], [['great', 'middle', 'great']],
  ])('the order %j leaves the vault shut', (order) => {
    const run = ring(...order)
    expect(solved(run.state)).toBe(false)
    expect(engine.step(run.state, 'go up').state.location).toBe('bell_vault')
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
    expect(solved(ring('great', 'great', 'middle', 'small').state)).toBe(true)
  })

  it('ringing a bell after the vault is open changes nothing', () => {
    const done = ring('great', 'middle', 'small').state
    const after = runCommands(engine, done, ['ring small bell', 'ring great bell'])
    expect(solved(after.state)).toBe(true)
    expect(textOf(after.output)).not.toContain(MESSAGES.bellsWrongOrder.toLowerCase())
  })
})

describe('the mirror and the Eye door', () => {
  const sunwell = litAt(engine, 'sunwell')
  const eyeDirection = directionBetween('eye_corridor', 'lens_vault')
  const tryEye = (state: GameState): GameState => engine.step(teleport(state, 'eye_corridor'), `go ${eyeDirection}`).state

  it('the Eye door is shut before the mirror is touched', () => {
    const result = engine.step(teleport(sunwell, 'eye_corridor'), `go ${eyeDirection}`)
    expect(result.state.location).toBe('eye_corridor')
    expect(textOf(result.output)).toContain(MESSAGES.blockedMirror.toLowerCase())
  })

  it('facing east opens the door, and it stays open after turning the mirror away', () => {
    const east = engine.step(sunwell, 'turn mirror east').state
    expect(tryEye(east).location).toBe('lens_vault')
    expect(tryEye(engine.step(east, 'turn mirror south').state).location).toBe('lens_vault')
  })

  it('the cycle of plain turns opens it on the third turn, not before', () => {
    const first = engine.step(sunwell, 'turn mirror').state
    const second = engine.step(first, 'turn mirror').state
    expect(tryEye(first).location).toBe('eye_corridor')
    expect(tryEye(second).location).toBe('eye_corridor')
    expect(tryEye(engine.step(second, 'turn mirror').state).location).toBe('lens_vault')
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

  it('the mirror starts south and cycles west, north, east, south, announcing each facing', () => {
    let state = startAt(engine, 'sunwell')
    for (const facing of ['west', 'north', 'east', 'south', 'west']) {
      const result = engine.step(state, 'turn mirror')
      expect(textOf(result.output), `facing ${facing}`).toContain(fillMessage(MESSAGES.mirrorFacing, { facing }))
      state = result.state
    }
  })

  it('aiming the mirror east scores once and the score stays after turning on', () => {
    const state = runCommands(engine, startAt(engine, 'sunwell'), ['turn mirror', 'turn mirror', 'turn mirror']).state
    expect(state.awarded).toContain('e_mirror')
    expect(state.score).toBe(5)
    const later = runCommands(engine, state, ['turn mirror', 'turn mirror', 'turn mirror', 'turn mirror']).state
    expect(later.awarded.filter((eventId) => eventId === 'e_mirror')).toHaveLength(1)
    expect(later.score).toBe(5)
  })

  it('(ledger #31) a compass point works as a facing, with or without "to face", and a non-compass word asks for one', () => {
    const west = engine.step(sunwell, 'turn mirror west')
    expect(textOf(west.output)).toContain(fillMessage(MESSAGES.mirrorFacing, { facing: 'west' }))
    expect(west.state.flags['mirror:facing']).toBe(1)
    for (const command of ['turn mirror to the east', 'turn mirror to face east']) {
      const east = say(engine, litAt(engine, 'sunwell', 128), command)
      expect(east.state.awarded, command).toContain('e_mirror')
      expect(east.text, command).not.toContain("can't see any face")
    }
    expect(say(engine, sunwell, 'rotate mirror up').text).toContain(MESSAGES.mirrorFourWays.toLowerCase())
    expect(say(engine, litAt(engine, 'sunwell', 128), 'turn mirror towards the eye').text).toContain('four points of the compass')
  })

  it('(ledger #6) the natural verbs aim, point, push, pull and move all swing the mirror', () => {
    const swung = (command: string): GameState => engine.step(startAt(engine, 'sunwell', 2), command).state
    expect(swung('aim mirror east').flags['puzzle:p_mirror']).toBe(true)
    expect(swung('point mirror east').flags['puzzle:p_mirror']).toBe(true)
    for (const verb of ['push', 'pull', 'move']) {
      expect(say(engine, startAt(engine, 'sunwell', 2), `${verb} mirror`).text, verb).toContain('west')
    }
  })
})

describe('the ferry winch and the crank', () => {
  const crankTaken = stateAfter(engine, 'take crank', 'last', 3)
  const atLanding = runCommands(engine, crankTaken, ['d', 'd', 'd', 's'])

  it.each(['turn crank', 'turn crank in winch', 'turn crank on winch', 'turn winch with crank'])(
    '(ledger #98) seed 3: "%s" fits the crank, scores 5 and never says there is no square hole',
    (command) => {
      expect(atLanding.state.location).toBe('north_landing')
      expect(atLanding.state.items.crank).toBe('inventory')
      const turned = say(engine, atLanding.state, command)
      expect(turned.text).toContain('slot the crank into the winch')
      expect(turned.text).not.toContain('nothing here has a square hole')
      expect(turned.state.flags['puzzle:p_ferry']).toBe(true)
      expect(turned.state.score).toBe(atLanding.state.score + 5)
    },
  )

  it('seed 3: with the crank lying on the stage the reply says it is not held, not that no hole exists', () => {
    const dropped = engine.step(atLanding.state, 'drop crank').state
    const reply = say(engine, dropped, 'turn crank').text
    expect(reply).toContain('not holding it')
    expect(reply).not.toContain('nothing here has a square hole')
  })

  it('seed 3: away from the winch the crank still says it needs a square hole', () => {
    expect(say(engine, crankTaken, 'turn crank').text).toContain('nothing here has a square hole')
  })
})

describe('the tallow rat', () => {
  const ratRoom = 'dipping_hall'
  const domain = ['dipping_hall', 'mould_room', 'drying_loft', 'rat_run', 'tallow_cellars', 'rat_nest']
  const treasures = Object.values(lanternfallWorld.items).filter((item) => item.treasure).map((item) => item.id)
  const lights = Object.values(lanternfallWorld.items).filter((item) => item.light).map((item) => item.id)
  const seeds = Array.from({ length: 30 }, (_, index) => index + 1)
  const fairnessSeeds = Array.from({ length: 50 }, (_, index) => index + 1)

  function inRatRoom(seed: number, carried: string[]): GameState {
    return carried.reduce(carry, litAt(engine, ratRoom, seed))
  }

  it('never enters Lantern Hall or anything outside its own rooms, and does move around', () => {
    const visited = new Set<string>()
    for (const seed of seeds) {
      let state = startAt(engine, 'pass_road', seed)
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
    const guarded = [...lights, ...treasures]
    for (const seed of seeds) {
      const placed: Record<string, string> = {}
      let state = startAt(engine, 'pass_road', seed)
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

  it('never takes the dropped lit lantern', () => {
    for (const seed of fairnessSeeds) {
      const dropped = engine.step(inRatRoom(seed, []), 'drop lantern').state
      const { state } = runCommands(engine, dropped, Array(30).fill('wait'))
      expect(state.items.lantern, `seed ${seed}`).toBe(ratRoom)
      expect(state.location).toBe(ratRoom)
    }
  })

  it('never takes a dropped treasure', () => {
    for (const seed of fairnessSeeds) {
      const dropped = engine.step(inRatRoom(seed, ['tin_star']), 'drop star').state
      expect(dropped.items.tin_star).toBe(ratRoom)
      const { state } = runCommands(engine, dropped, Array(30).fill('wait'))
      expect(state.items.tin_star, `seed ${seed}`).toBe(ratRoom)
    }
  })

  it('tells the player when it takes the rope, and the rope can be fetched from the nest', () => {
    const backDirection = directionBetween('mould_room', ratRoom)
    const outDirection = directionBetween(ratRoom, 'mould_room')
    let steals = 0
    for (const seed of fairnessSeeds) {
      for (const mode of ['wait', 'leave'] as const) {
        const dropped = engine.step(inRatRoom(seed, ['rope']), 'drop rope')
        expect(dropped.state.items.rope).toBe(ratRoom)
        const commands = mode === 'wait' ? Array(30).fill('wait') : [`go ${outDirection}`, ...Array(10).fill('wait'), `go ${backDirection}`, ...Array(20).fill('wait')]
        const run = runCommands(engine, dropped.state, commands)
        const where = run.state.items.rope
        if (where !== ratRoom) {
          steals += 1
          expect(where, `seed ${seed} ${mode}`).toBe('rat_nest')
          expect(textOf([...dropped.output, ...run.output]), `seed ${seed} ${mode} silent theft`).toMatch(/\brat\b/)
          const taken = engine.step(withLitLantern(teleport(run.state, 'rat_nest')), 'take rope')
          expect(taken.state.items.rope, `seed ${seed} ${mode} retrieval`).toBe('inventory')
        }
      }
    }
    // A rat that never steals would make this test vacuous.
    expect(steals).toBeGreaterThan(0)
  })
})

describe('the ice in the Ice Hall', () => {
  it('(ledger #1) waiting with a lit lantern melts it, waiting without a flame does not', () => {
    const lit = engine.step(litAt(engine, 'ice_hall', 2), 'wait')
    expect(lit.state.items.rime_crown).toBe('ice_hall')
    expect(textOf(lit.output)).toContain('slumps into a shallow pool')
    const cold = engine.step(carry(startAt(engine, 'ice_hall', 2), 'tallow_candle'), 'wait')
    expect(cold.state.items.rime_crown).toBe('nowhere')
    expect(textOf(cold.output)).toContain('time passes')
  })

  it.each(['heat', 'warm'])('(ledger #1) "%s ice with lantern" melts it', (verb) => {
    expect(say(engine, litAt(engine, 'ice_hall', 2), `${verb} ice with lantern`).state.items.rime_crown).toBe('ice_hall')
  })

  it.each(['wait', 'melt ice'])('(ledger #83) "%s" with only the candle lit melts it without naming the lantern', (command) => {
    const base = carry(carry(startAt(engine, 'ice_hall', 149), 'lantern'), 'tallow_candle')
    const run = say(engine, { ...base, lit: ['tallow_candle'] }, command)
    expect(run.text).toContain('slumps into a shallow pool')
    expect(run.text).not.toMatch(/lantern/i)
    expect(run.state.items.rime_crown).toBe('ice_hall')
  })
})

describe('the Wickmaster\'s shade', () => {
  const start = engine.start(1).state
  const SHADE_DONE_SEED_3 = stateAfter(engine, 'give lantern to shade', 1, 3)

  it('the shade refuses an unlit lantern and a lit candle, and accepts a lit lantern', () => {
    const candleLit = (state: GameState): GameState => ({ ...carry(state, 'tallow_candle'), lit: ['tallow_candle'], fuel: { ...state.fuel, tallow_candle: 40 } })
    const cenotaph = teleport(start, 'cenotaph')

    const unlit = say(engine, candleLit(carry(cenotaph, 'lantern')), 'give lantern to shade')
    expect(unlit.text).toContain(MESSAGES.shadeUnlit.toLowerCase())
    expect(unlit.state.items.lantern).toBe('inventory')
    expect(unlit.state.items.signet).toBe('nowhere')

    const candle = say(engine, candleLit(carry(cenotaph, 'lantern')), 'give candle to shade')
    expect(candle.text).toContain(MESSAGES.shadeDeclinesCandle.toLowerCase())
    expect(candle.state.items.tallow_candle).toBe('inventory')
    expect(candle.state.items.signet).toBe('nowhere')

    const accepted = engine.step(withLitLantern(cenotaph), 'give lantern to shade')
    expect(accepted.state.items.signet).toBe('inventory')
    expect(accepted.state.items.lantern).toBe('inventory')
    expect(accepted.state.lit).toContain('lantern')
  })

  it('declines a carried ember plainly', () => {
    const result = say(engine, carry(litAt(engine, 'cenotaph', 2), 'ember'), 'give ember to woman')
    expect(result.text).toContain(MESSAGES.shadeDeclinesOther.toLowerCase())
    expect(result.state.items.ember).toBe('inventory')
  })

  it('(ledger #60) an unlit candle is not called a flame; a burning candle still gets the flame answer', () => {
    const cold = say(engine, carry(litAt(engine, 'cenotaph', 142), 'tallow_candle'), 'give candle to woman')
    expect(cold.text).not.toContain('that flame')
    expect(cold.text).toContain('lit lantern she is waiting for')
    const base = carry(litAt(engine, 'cenotaph', 142), 'tallow_candle')
    const burning = say(engine, { ...base, lit: [...base.lit, 'tallow_candle'] }, 'give candle to woman')
    expect(burning.text).toContain('that flame is not the one')
  })

  it('(ledger #97) seed 3: once she is content, any other gift is declined without saying she still waits', () => {
    expect(SHADE_DONE_SEED_3.flags['puzzle:p_shade']).toBe(true)
    const owned: Array<[string, string]> = [['signet', 'signet'], ['hand-glass', 'hand_glass'], ['ember', 'ember'], ['candle', 'tallow_candle']]
    for (const [gift, itemId] of owned) {
      const carrying = { ...SHADE_DONE_SEED_3, items: { ...SHADE_DONE_SEED_3.items, [itemId]: 'inventory' as const } }
      const reply = say(engine, carrying, `give ${gift} to shade`).text
      expect(reply, gift).toContain('given what she had to give')
      expect(reply, gift).not.toContain('waiting for')
    }
    const candle = { ...SHADE_DONE_SEED_3, items: { ...SHADE_DONE_SEED_3.items, tallow_candle: 'inventory' as const } }
    const burning = { ...candle, lit: [...candle.lit, 'tallow_candle'] }
    expect(say(engine, burning, 'give candle to shade').text).not.toContain('not the one')
  })

  it('(ledger #97) before she is content the declines still say what she waits for', () => {
    const base = litAt(engine, 'cenotaph', 3)
    const carrying = { ...base, items: { ...base.items, signet: 'inventory' as const } }
    expect(say(engine, carrying, 'give signet to shade').text).toContain('lit lantern she is waiting for')
  })
})

describe('the hearthstone, the brass key and the iron cabinet', () => {
  it('searching the hearth reveals the key and prints the carving', () => {
    const result = say(engine, startAt(engine, 'lodge'), 'search hearth')
    expect(result.state.items.brass_key).not.toBe('nowhere')
    expect(result.text).toContain('the light goes homeward, hearth to hearth')
  })

  it.each(['lift hearthstone', 'move hearthstone', 'push hearthstone'])('(ledger #6) "%s" reveals the key', (command) => {
    expect(say(engine, startAt(engine, 'lodge', 2), command).state.items.brass_key).toBe('lodge')
  })

  it('(ledger #58) the key stays hidden until the hearth is searched, then comes out from under the hearthstone', () => {
    const lodge = startAt(engine, 'lodge', 142)
    expect(say(engine, lodge, 'take key from under hearthstone').text).toContain("can't see any key")
    const searched = runCommands(engine, lodge, ['look under hearthstone', 'take key from under hearthstone'])
    expect(searched.state.items.brass_key).toBe('inventory')
  })
})

describe('the sluice wheel and the amber pane', () => {
  it.each(['draw sluice', 'pull wheel', 'open sluice', 'turn wheel'])('(ledger #14) "%s" opens the sluice', (command) => {
    expect(say(engine, litAt(engine, 'sluice_house', 2), command).state.flags['puzzle:p_sluice']).toBe(true)
  })

  it('(ledger #58) "remove the dust sheet from the frame" lifts the sheet', () => {
    expect(say(engine, litAt(engine, 'grinders_shop', 142), 'remove the dust sheet from the frame').state.items.amber_pane).toBe('grinders_shop')
  })
})

describe('the ring-door and HOMEWARD', () => {
  const shore = litAt(engine, 'far_shore')

  it.each(['lamp_hall', 'chain_gallery', 'north_landing'].flatMap((room) => ['say homeward', 'homeward'].map((command) => [room, command])))(
    'HOMEWARD does nothing away from the far shore (%s, "%s")',
    (room, command) => {
      // One wait first, so the one-time lantern-lighting award is already in `before`.
      const before = engine.step(litAt(engine, room), 'wait').state
      const result = say(engine, before, command)
      expect(result.text).toContain(MESSAGES.homewardElsewhere.toLowerCase())
      expect(result.state.awarded).not.toContain('e_homeward')
      expect(result.state.awarded).toEqual(before.awarded)
      expect(result.state.score).toBe(before.score)
    },
  )

  it.each(['read words', 'read inscription', 'read stone'])('"%s" reads the ring-door', (command) => {
    expect(say(engine, shore, command).text).toContain('name the way the light goes')
  })

  it.each(['open door', 'unlock door', 'knock door'])('"%s" at the shut ring-door hints at the word', (command) => {
    const text = say(engine, shore, command).text
    expect(text).not.toContain('what do you want')
    expect(text).not.toContain("isn't something you can open")
    expect(text).toMatch(/word|door/)
  })

  it('opening the ring-door once it stands open says so', () => {
    expect(say(engine, solve(shore, 'p_homeward'), 'open door').text).toContain('already stands open')
  })
})
