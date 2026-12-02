import { describe, expect, it } from 'vitest'
import { moveItem, runTranscript } from '../index.ts'
import type { GameState } from '../index.ts'
import { MESSAGES } from '../worlds/lanternfall/prose.ts'
import { clone, deepFreeze } from './helpers.ts'
import {
  WALKTHROUGH_COMMANDS, WALKTHROUGH_STEPS, afterWalkthrough, carry, directionBetween, newLanternfall, roomSpec,
  runCommands, teleport, textOf, withLitLantern,
} from './lanternfall-support.ts'

const engine = newLanternfall()

function fill(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, value), template).toLowerCase()
}

describe('lanternfall golden walkthrough', () => {
  it('has the 120 designed commands', () => {
    expect(WALKTHROUGH_COMMANDS).toHaveLength(120)
  })

  it('wins with 150 points for seeds 1..100', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const run = runTranscript(engine, seed, WALKTHROUGH_STEPS)
      expect(run.failures, `seed ${seed}`).toEqual([])
      expect(run.state.ended, `seed ${seed} ended`).toBe('won')
      expect(run.state.score, `seed ${seed} score`).toBe(150)
    }
  })
})

describe('lanternfall light budget, played', () => {
  it('the lantern never runs dry on the golden walkthrough and ends with at least a 25% margin, for seeds 1..5', () => {
    for (let seed = 1; seed <= 5; seed += 1) {
      let state = engine.start(seed).state
      let litTurnsUsed = 0
      let lowestFuel = state.fuel.lantern
      for (const command of WALKTHROUGH_COMMANDS) {
        const before = state.fuel.lantern
        state = engine.step(state, command).state
        // a refill at the vat raises the fuel; only the turns actually burned count as used
        if (state.fuel.lantern < before) litTurnsUsed += before - state.fuel.lantern
        lowestFuel = Math.min(lowestFuel, state.fuel.lantern)
        expect(state.fuel.lantern, `seed ${seed} after "${command}"`).toBeGreaterThan(0)
      }
      expect(state.ended, `seed ${seed}`).toBe('won')
      expect(litTurnsUsed, `seed ${seed} lit turns`).toBeGreaterThan(0)
      expect(lowestFuel, `seed ${seed} lowest fuel`).toBeGreaterThan(0)
      expect(state.fuel.lantern, `seed ${seed} final fuel`).toBeGreaterThanOrEqual(0.25 * litTurnsUsed)
      expect(state.fuel.lantern, `seed ${seed} final fuel vs commands`).toBeGreaterThanOrEqual(0.25 * WALKTHROUGH_COMMANDS.length)
    }
  })
})

describe('lanternfall purity sweep', () => {
  const EVERY_VERB = [
    'look', 'n', 's', 'e', 'w', 'u', 'd', 'ne', 'nw', 'se', 'sw', 'in', 'out', 'take all', 'drop all', 'take lantern',
    'drop lantern', 'inventory', 'examine lantern', 'examine hearth', 'open cabinet', 'close cabinet',
    'unlock cabinet with key', 'lock cabinet with key', 'light lantern', 'extinguish lantern', 'read ledger',
    'put lantern in cabinet', 'put key in cabinet', 'wait', 'score', 'save', 'restore', 'restart', 'quit', 'help', 'brief',
    'verbose', 'give lantern to shade', 'give candle to shade', 'throw lantern', 'attack shade', 'eat lantern',
    'drink lantern', 'fill lantern', 'fill', 'pour lantern', 'push mirror', 'pull rope', 'move sheet', 'turn lantern',
    'climb', 'jump', 'listen', 'smell', 'search hearth', 'search shards', 'say hello', 'say homeward', 'xyzzy', '',
    'take rope', 'take crank', 'take star', 'ring great bell', 'ring middle bell', 'ring small bell', 'ring bell',
    'melt ice', 'tie rope', 'tie rope to ring', 'kindle lamp', 'kindle', 'homeward', 'turn mirror', 'turn wheel',
    'put crank in winch', 'take glass', 'take founder', 'take hood', 'examine mirror',
  ]
  const checkpoints = [0, 2, 5, 17, 24, 33, 44, 47, 61, 68, 77, 84, 89, 101, 107, 112, 117, 119]

  for (const checkpoint of checkpoints) {
    it(`no command mutates its input after ${checkpoint} walkthrough steps`, () => {
      const base = afterWalkthrough(engine, checkpoint)
      for (const command of EVERY_VERB) {
        const snapshot = clone(base)
        const frozen = deepFreeze(clone(base))
        const result = engine.step(frozen, command)
        expect(frozen, `"${command}" mutated its input`).toEqual(snapshot)
        expect(JSON.parse(JSON.stringify(result.state)), `"${command}" produced non-JSON state`).toEqual(result.state)
      }
    })
  }
})

describe('lanternfall respawn', () => {
  it('a fall in the dark returns the player to Lantern Hall with inventory, one death and the game still running', () => {
    let proven = false
    for (let seed = 1; seed <= 200 && !proven; seed += 1) {
      const start = engine.start(seed).state
      // Standing in the dark stair with the lantern carried but out.
      const before = carry(teleport(start, 'wick_stair'), 'lantern')
      expect(before.lit).toEqual([])
      const result = engine.step(before, 'go down')
      if (result.state.deaths === 1) {
        expect(result.state.location).toBe('lamp_hall')
        expect(result.state.ended).toBeNull()
        expect(result.state.items.lantern).toBe('inventory')
        expect(result.state.score).toBe(before.score)
        expect(result.state.turns).toBe(before.turns + 1)
        expect(textOf(result.output)).toContain('you fall')
        proven = true
      } else {
        expect(result.state.deaths).toBe(0)
        expect(result.state.ended).toBeNull()
      }
    }
    expect(proven, 'no seed in 1..200 produced a fall').toBe(true)
  })
})

describe('lanternfall tallow rat fairness', () => {
  const ratRoom = 'dipping_hall'
  const seeds = Array.from({ length: 50 }, (_, index) => index + 1)

  function inRatRoom(seed: number, carried: string[]): GameState {
    let state = withLitLantern(teleport(engine.start(seed).state, ratRoom))
    for (const itemId of carried) state = carry(state, itemId)
    return state
  }

  it('never takes the dropped lit lantern', () => {
    for (const seed of seeds) {
      const dropped = engine.step(inRatRoom(seed, []), 'drop lantern').state
      const { state } = runCommands(engine, dropped, Array(30).fill('wait'))
      expect(state.items.lantern, `seed ${seed}`).toBe(ratRoom)
      expect(state.location).toBe(ratRoom)
    }
  })

  it('never takes a dropped treasure', () => {
    for (const seed of seeds) {
      const dropped = engine.step(inRatRoom(seed, ['tin_star']), 'drop star').state
      expect(dropped.items.tin_star).toBe(ratRoom)
      const { state } = runCommands(engine, dropped, Array(30).fill('wait'))
      expect(state.items.tin_star, `seed ${seed}`).toBe(ratRoom)
    }
  })

  it('tells the player when it takes the rope, and the rope can be fetched from the nest', () => {
    const backDirection = directionBetween('mould_room', ratRoom)
    const outDirection = directionBetween(ratRoom, 'mould_room')
    expect(backDirection).toBeDefined()
    expect(outDirection).toBeDefined()
    let steals = 0
    for (const seed of seeds) {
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
          const atNest = withLitLantern(teleport(run.state, 'rat_nest'))
          const taken = engine.step(atNest, 'take rope')
          expect(taken.state.items.rope, `seed ${seed} ${mode} retrieval`).toBe('inventory')
        }
      }
    }
    // Informational: a rat that never steals would make this test vacuous.
    expect(steals).toBeGreaterThan(0)
  })
})

describe('lanternfall hooks and messages', () => {
  const start = engine.start(1).state

  it('refuses to put a light in a container (the flame needs air)', () => {
    const base = withLitLantern(teleport(start, 'mould_room'))
    const opened = { ...base, containers: { ...base.containers, cabinet: { open: true, locked: false } } }
    const result = engine.step(opened, 'put lantern in cabinet')
    expect(textOf(result.output)).toContain(MESSAGES.flameNeedsAir.toLowerCase())
    expect(result.state.items.lantern).toBe('inventory')
    expect(result.state.lit).toContain('lantern')
  })

  it('the sunwell mirror starts south and cycles west, north, east, south, announcing each facing', () => {
    let state = teleport(start, 'sunwell')
    for (const facing of ['west', 'north', 'east', 'south', 'west']) {
      const result = engine.step(state, 'turn mirror')
      expect(textOf(result.output), `facing ${facing}`).toContain(fill(MESSAGES.mirrorFacing, { facing }))
      state = result.state
    }
  })

  it('aiming the mirror east scores once and the score stays after turning on', () => {
    let state = teleport(start, 'sunwell')
    state = runCommands(engine, state, ['turn mirror', 'turn mirror', 'turn mirror']).state
    expect(state.awarded).toContain('e_mirror')
    expect(state.score).toBe(5)
    const later = runCommands(engine, state, ['turn mirror', 'turn mirror', 'turn mirror', 'turn mirror']).state
    expect(later.awarded.filter((eventId) => eventId === 'e_mirror')).toHaveLength(1)
    expect(later.score).toBe(5)
  })

  it('kindling with keepings missing reports the count, costs a turn, and does not win', () => {
    const empty = teleport(start, 'lamp_hall')
    const none = engine.step(empty, 'kindle lamp')
    expect(textOf(none.output)).toContain(fill(MESSAGES.kindleMissing, { count: '11' }))
    expect(none.state.ended).toBeNull()
    expect(none.state.turns).toBe(empty.turns + 1)
    expect(none.state.awarded).not.toContain('e_relight')

    const dropped = runCommands(engine, carry(empty, 'tin_star'), ['drop star']).state
    expect(dropped.score).toBe(5)
    const some = engine.step(dropped, 'kindle lamp')
    expect(textOf(some.output)).toContain(fill(MESSAGES.kindleMissing, { count: '10' }))
    expect(some.state.ended).toBeNull()
    expect(some.state.score).toBe(5)
  })

  it('the shade refuses an unlit lantern and a lit candle, and accepts a lit lantern', () => {
    const candleLit = (state: GameState): GameState => ({ ...carry(state, 'tallow_candle'), lit: ['tallow_candle'], fuel: { ...state.fuel, tallow_candle: 40 } })
    const cenotaph = teleport(start, 'cenotaph')

    const unlit = engine.step(candleLit(carry(cenotaph, 'lantern')), 'give lantern to shade')
    expect(textOf(unlit.output)).toContain(MESSAGES.shadeUnlit.toLowerCase())
    expect(unlit.state.items.lantern).toBe('inventory')
    expect(unlit.state.items.signet).toBe('nowhere')

    const candle = engine.step(candleLit(carry(cenotaph, 'lantern')), 'give candle to shade')
    expect(textOf(candle.output)).toContain(MESSAGES.shadeDeclinesCandle.toLowerCase())
    expect(candle.state.items.tallow_candle).toBe('inventory')
    expect(candle.state.items.signet).toBe('nowhere')

    const accepted = engine.step(withLitLantern(cenotaph), 'give lantern to shade')
    expect(accepted.state.items.signet).toBe('inventory')
    expect(accepted.state.items.lantern).toBe('inventory')
    expect(accepted.state.lit).toContain('lantern')
  })

  it('HOMEWARD does nothing away from the far shore', () => {
    for (const room of ['lamp_hall', 'chain_gallery', 'north_landing']) {
      for (const command of ['say homeward', 'homeward']) {
        // One wait first, so the one-time lantern-lighting award is already in `before`.
        const before = engine.step(withLitLantern(teleport(start, room)), 'wait').state
        const result = engine.step(before, command)
        expect(textOf(result.output), `${room} ${command}`).toContain(MESSAGES.homewardElsewhere.toLowerCase())
        expect(result.state.awarded).not.toContain('e_homeward')
        expect(result.state.awarded, `${room} ${command}`).toEqual(before.awarded)
        expect(result.state.score, `${room} ${command}`).toBe(before.score)
      }
    }
  })

  it('searching the hearth reveals the key and prints the carving', () => {
    const result = engine.step(teleport(start, 'lodge'), 'search hearth')
    expect(result.state.items.brass_key).not.toBe('nowhere')
    expect(textOf(result.output)).toContain('the light goes homeward, hearth to hearth')
  })

  it('filling the lantern at the vat resets its fuel to 400', () => {
    const hall = teleport(start, 'lamp_hall')
    // Lit: the fill sets 400, then the end-of-turn burn takes exactly one unit.
    const litBefore = { ...withLitLantern(hall), fuel: { ...start.fuel, lantern: 100 } }
    expect(engine.step(litBefore, 'fill lantern').state.fuel.lantern).toBe(399)
    // Unlit: nothing burns, so the vat leaves it at exactly 400.
    const unlitBefore = { ...carry(hall, 'lantern'), fuel: { ...start.fuel, lantern: 100 } }
    expect(engine.step(unlitBefore, 'fill lantern').state.fuel.lantern).toBe(400)
  })

  it('every dark-room fall can only happen after a light is out (lit lantern never falls)', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const before = withLitLantern(teleport(engine.start(seed).state, 'wick_stair'))
      const result = engine.step(before, 'go down')
      expect(result.state.deaths, `seed ${seed}`).toBe(0)
      expect(result.state.location).toBe('dipping_hall')
    }
    expect(roomSpec('wick_stair').dark).toBe(true)
  })
})

describe('lanternfall save and restore', () => {
  it('a save/restore round-trip mid-walkthrough equals an uninterrupted run', () => {
    const seed = 7
    const uninterrupted = runCommands(engine, engine.start(seed).state, WALKTHROUGH_COMMANDS).state
    for (const splitAt of [10, 47, 75, 110]) {
      const first = runCommands(engine, engine.start(seed).state, WALKTHROUGH_COMMANDS.slice(0, splitAt)).state
      const restored = engine.restore(engine.save(first))
      expect(restored.ok, `split ${splitAt}`).toBe(true)
      if (!restored.ok) continue
      expect(restored.state).toEqual(first)
      const finished = runCommands(engine, restored.state, WALKTHROUGH_COMMANDS.slice(splitAt)).state
      expect(finished).toEqual(uninterrupted)
    }
    expect(uninterrupted.ended).toBe('won')
  })
})

describe('lanternfall playtest regressions', () => {
  const start = engine.start(1).state
  const solvedFlag = (state: GameState, puzzleId: string): GameState => ({ ...state, flags: { ...state.flags, [`puzzle:${puzzleId}`]: true } })

  describe('light is never lost for good', () => {
    it('a lantern left lit in a dark room comes back with the player after a fall, and the way down works', () => {
      let proven = false
      for (let seed = 1; seed <= 200 && !proven; seed += 1) {
        // The lit lantern lies in the dipping hall; the player walks the dark gallery with nothing.
        let before = teleport(engine.start(seed).state, 'gallery')
        before = { ...moveItem(before, 'lantern', 'dipping_hall'), lit: ['lantern'] }
        const result = engine.step(before, 'go north')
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

    it('a burnt-out lantern is not stranded either: the vat refills it and the exits open again', () => {
      const dead = { ...carry(teleport(start, 'lamp_hall'), 'lantern'), fuel: { ...start.fuel, lantern: 0 } }
      expect(engine.step(dead, 'go down').state.location).toBe('lamp_hall')
      const refilled = runCommands(engine, dead, ['fill lantern', 'light lantern', 'go down'])
      expect(refilled.state.location).toBe('wick_stair')
    })

    it('a dead light in a self-lit cave room lets the player leave through the dark', () => {
      for (const room of ['moth_choir', 'frost_window', 'sunwell', 'underlight']) {
        const spec = roomSpec(room)
        const darkExit = spec.exits.find((exit) => roomSpec(exit.to).dark)
        if (!darkExit) continue
        const base = solvedFlag(solvedFlag(solvedFlag(teleport(start, room), darkExit.condition.replace('puzzle:', '')), 'p_rope'), 'p_homeward')
        const dead = { ...carry(base, 'lantern'), fuel: { ...base.fuel, lantern: 0 }, lit: [] as string[] }
        const result = engine.step(dead, `go ${darkExit.direction}`)
        expect(result.state.location, room).toBe(darkExit.to)
      }
      const choir = teleport(start, 'moth_choir')
      expect(engine.step({ ...carry(choir, 'lantern'), fuel: { ...choir.fuel, lantern: 0 } }, 'go east').state.location).toBe('moth_stair')
    })

    it('the dead-light pass does not open for a player carrying an unlit light with fuel left', () => {
      const choir = teleport(start, 'moth_choir')
      const unlitWithFuel = engine.step(carry(choir, 'lantern'), 'go east')
      expect(unlitWithFuel.state.location).toBe('moth_choir')
      expect(textOf(unlitWithFuel.output)).toContain('black as pitch')
      // Amendment 22 supersedes "no light at all stays shut": with no light to be had on this side, it is open.
      const noLight = engine.step(choir, 'go east')
      expect(noLight.state.location).toBe('moth_stair')
    })
  })

  describe('parser', () => {
    const lodge = teleport(start, 'lodge')

    it('words the room text highlights are not reported as absent', () => {
      const cases: Array<[string, string]> = [
        ['pass_road', 'examine bracket'], ['pass_road', 'examine snow'], ['cairn', 'examine stones'], ['lamp_hall', 'examine boots'],
        ['lodge', 'examine pegs'], ['silk_ledge', 'examine looms'],
      ]
      for (const [room, command] of cases) {
        const text = textOf(engine.step(withLitLantern(teleport(start, room)), command).output)
        expect(text, `${room}: ${command}`).not.toContain("can't see any")
        expect(text, `${room}: ${command}`).toContain('nothing special')
      }
      expect(textOf(engine.step(lodge, 'examine banana').output)).toContain("can't see any banana")
    })

    it('examining yourself gets a line', () => {
      for (const command of ['x me', 'examine myself']) {
        const text = textOf(engine.step(lodge, command).output)
        expect(text, command).not.toContain("can't see")
        expect(text, command).not.toContain("don't know")
      }
    })

    it('a clause the parser cannot split gets a plain explanation, not a mangled noun', () => {
      for (const command of ['take lantern and ledger', 'take lantern, then go east', 'take lantern. e']) {
        const text = textOf(engine.step(lodge, command).output)
        expect(text, command).toContain('one simple command')
        expect(text, command).not.toContain("can't see any")
      }
    })

    it('an ambiguity or missing-object prompt is a plain question the next input answers', () => {
      const vault = withLitLantern(teleport(start, 'bell_vault'))
      const ambiguous = engine.step(vault, 'ring bell')
      expect(textOf(ambiguous.output)).toContain('which do you mean')
      expect(textOf(ambiguous.output)).not.toContain('whole command')
      expect(textOf(engine.step(ambiguous.state, 'middle').output)).toContain('middle bell')
      const missing = engine.step(lodge, 'unlock')
      expect(textOf(missing.output)).toContain('what do you want to unlock?')
      expect(textOf(missing.output)).not.toContain('whole command')
    })

    it('an adjective alone, a plural, "using" and "pick up" resolve', () => {
      const vault = withLitLantern(teleport(start, 'bell_vault'))
      expect(textOf(engine.step(vault, 'ring great').output)).toContain('great bell speaks')
      expect(textOf(engine.step(vault, 'strike small bell').output)).toContain('small bell')
      const cabinetRoom = { ...carry(withLitLantern(teleport(start, 'mould_room')), 'brass_key') }
      const unlocked = engine.step(cabinetRoom, 'unlock the cabinet using the brass key')
      expect(textOf(unlocked.output)).toContain('unlocked')
      expect(engine.step(lodge, 'pick lantern up').state.items.lantern).toBe('inventory')
      expect(engine.step(withLitLantern(teleport(start, 'lamp_hall')), 'climb down').state.location).toBe('wick_stair')
    })

    it('"take everything" and "drop everything" mean all', () => {
      const taken = engine.step(lodge, 'take everything')
      expect(taken.state.items.lantern).toBe('inventory')
      expect(engine.step(taken.state, 'drop everything').state.items.lantern).toBe('lodge')
    })
  })

  describe('clues', () => {
    const shore = withLitLantern(teleport(start, 'far_shore'))

    it('"words", "inscription" and "stone" read the ring-door; opening or unlocking it hints at the word', () => {
      for (const command of ['read words', 'read inscription', 'read stone']) {
        expect(textOf(engine.step(shore, command).output), command).toContain('name the way the light goes')
      }
      for (const command of ['open door', 'unlock door', 'knock door']) {
        const text = textOf(engine.step(shore, command).output)
        expect(text, command).not.toContain('what do you want')
        expect(text, command).not.toContain("isn't something you can open")
        expect(text, command).toMatch(/word|door/)
      }
      expect(textOf(engine.step(solvedFlag(shore, 'p_homeward'), 'open door').output)).toContain('already stands open')
    })

    it('the shrine lamp words resolve too', () => {
      expect(textOf(engine.step(withLitLantern(teleport(start, 'cenotaph')), 'read words').output)).toContain('promise kept')
    })

    it('the graffiti names the choir, and a light dropped on the ledge gets a nudge', () => {
      expect(textOf(engine.step(withLitLantern(teleport(start, 'silk_ledge')), 'read graffiti').output)).toContain('floor of the choir')
      const dropped = engine.step(withLitLantern(teleport(start, 'silk_ledge')), 'drop lantern')
      expect(textOf(dropped.output)).toContain(MESSAGES.mothsIgnore.toLowerCase())
      expect(dropped.state.items.lantern).toBe('silk_ledge')
    })

    it('the workbench says mirror, amber answers to its own name, and the mirror can be turned to a compass point', () => {
      expect(textOf(engine.step(withLitLantern(teleport(start, 'grinders_shop')), 'read bench').output)).toContain('mirror')
      const pane = moveItem(withLitLantern(teleport(start, 'grinders_shop')), 'amber_pane', 'grinders_shop')
      expect(textOf(engine.step(pane, 'examine amber').output)).toContain('amber glass')
      const sunwell = withLitLantern(teleport(start, 'sunwell'))
      const west = engine.step(sunwell, 'turn mirror west')
      expect(textOf(west.output)).toContain(fill(MESSAGES.mirrorFacing, { facing: 'west' }))
      expect(west.state.flags['mirror:facing']).toBe(1)
      const east = engine.step(sunwell, 'turn mirror to the east')
      expect(east.state.awarded).toContain('e_mirror')
      expect(textOf(engine.step(sunwell, 'rotate mirror up').output)).toContain(MESSAGES.mirrorFourWays.toLowerCase())
    })
  })

  describe('feedback lines', () => {
    it('a blind move says you feel your way', () => {
      const dark = teleport(start, 'dipping_hall')
      const result = engine.step({ ...dark, rng: 12345 }, 'go east')
      if (result.state.deaths === 0) {
        expect(textOf(result.output)).toContain('you feel your way east')
      }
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

    it('laying a treasure in Lantern Hall is acknowledged in the world', () => {
      const result = engine.step(carry(teleport(start, 'lamp_hall'), 'tin_star'), 'drop star')
      expect(textOf(result.output)).toContain(MESSAGES.keepingLaid.toLowerCase())
      expect(result.state.score).toBe(5)
    })

    it('refilling a full lantern is told apart from a real refill', () => {
      const hall = carry(teleport(start, 'lamp_hall'), 'lantern')
      const first = engine.step({ ...hall, fuel: { ...hall.fuel, lantern: 100 } }, 'fill lantern')
      expect(textOf(first.output)).toContain(MESSAGES.vatFill.toLowerCase())
      expect(textOf(engine.step(first.state, 'fill lantern').output)).toContain(MESSAGES.vatFull.toLowerCase())
    })

    it('the rat names a direction and is plainly not a theft when it only passes', () => {
      expect(MESSAGES.ratSteals).toContain('{escape}')
      for (const key of ['ratFlavour1', 'ratFlavour2', 'ratFlavour3', 'ratFlavour4'] as const) {
        expect(MESSAGES[key]).not.toMatch(/seiz|took|stole/i)
      }
    })

    it('fixtures named in the room text are not repeated as item lines', () => {
      const lines = engine.step(teleport(start, 'north_landing'), 'look').output
      expect(textOf(lines)).not.toContain('there is a ferry winch here')
      expect(textOf(engine.step(teleport(start, 'wreck_hall'), 'look').output)).not.toContain('glass shards here')
    })
  })
})
