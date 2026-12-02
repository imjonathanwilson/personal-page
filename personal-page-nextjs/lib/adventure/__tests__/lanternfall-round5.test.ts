import { describe, expect, it } from 'vitest'
import { moveItem, setFlag, setFuel } from '../index.ts'
import type { Direction } from '../index.ts'
import { ROOM_SPECS } from '../worlds/lanternfall/data.ts'
import { MESSAGES } from '../worlds/lanternfall/prose.ts'
import { WALKTHROUGH_COMMANDS, afterWalkthrough, carry, newLanternfall, runCommands, teleport, textOf, withLitLantern } from './lanternfall-support.ts'

const engine = newLanternfall()

describe('M5 round 5: the moth hood is only covered in the Larval Hollow', () => {
  it('a hood carried out of the hollow can be dropped and picked up again anywhere', () => {
    // Not lamp_hall: a hood dropped there scores and stays home (round 5b, below).
    for (const room of ['lodge', 'pass_road', 'moth_choir', 'silk_ledge', 'ice_hall', 'rime_stair', 'moth_stair']) {
      const base = teleport(carry(withLitLantern(engine.start(1).state), 'silk_hood'), room)
      const run = runCommands(engine, base, ['drop hood', 'take hood'])
      expect(run.state.items.silk_hood, `${room}: ${textOf(run.output)}`).toBe('inventory')
      expect(textOf(run.output)).not.toContain('moths lie too thick')
    }
  })

  it('take all outside the hollow takes a dropped hood too', () => {
    const base = teleport(moveItem(withLitLantern(engine.start(1).state), 'silk_hood', 'moth_choir'), 'moth_choir')
    const run = runCommands(engine, base, ['take all'])
    expect(run.state.items.silk_hood).toBe('inventory')
  })

  it('the hood in the hollow is still covered until the moths are lured away', () => {
    const base = teleport(withLitLantern(engine.start(1).state), 'hollow')
    const run = runCommands(engine, base, ['take hood'])
    expect(run.state.items.silk_hood).toBe('hollow')
    expect(textOf(run.output)).toContain('moths lie too thick')
  })
})

describe('M5 round 5: take all in Lantern Hall answers when nothing can be taken', () => {
  it('prints the plain answer for an empty hall and a hall holding only fixtures', () => {
    const run = runCommands(engine, teleport(engine.start(1).state, 'lamp_hall'), ['take all'])
    expect(run.output.join('').trim()).not.toBe('')
    expect(textOf(run.output)).toContain('nothing here to take')
  })

  it('still takes loose items and refuses a keeping that is home', () => {
    const base = teleport(moveItem(engine.start(1).state, 'rope', 'lamp_hall'), 'lamp_hall')
    expect(textOf(runCommands(engine, base, ['take all']).output)).toContain('coil of rope: taken')
  })
})

describe('M5 round 5: the vat hint belongs to a lantern the player can see', () => {
  const lowLantern = () => setFuel(withLitLantern(engine.start(1).state), 'lantern', 27)

  it('is printed for a carried lantern', () => {
    expect(textOf(runCommands(engine, lowLantern(), ['wait', 'wait']).output)).toContain('tallow vat')
  })

  it('is not printed for a lantern burning in another room', () => {
    const run = runCommands(engine, teleport(lowLantern(), 'lodge'), ['drop lantern', 'e', 'wait', 'wait'])
    expect(textOf(run.output)).not.toContain('tallow vat')
  })

  it('is printed for a lantern burning in the player\'s room', () => {
    const run = runCommands(engine, teleport(lowLantern(), 'lodge'), ['drop lantern', 'wait', 'wait'])
    expect(textOf(run.output)).toContain('tallow vat')
  })
})

describe('M5 round 5: a wall in the dark is not a misjudged step', () => {
  it('bumping a missing exit or a shut door never causes a fall', () => {
    const lit = engine.start(1).state
    const underground = runCommands(engine, lit, ['w', 'take lantern', 'light lantern', 'e', 'n', 'd', 'extinguish lantern']).state
    const bumps = runCommands(engine, underground, Array.from({ length: 60 }, () => 'n'))
    expect(bumps.state.deaths).toBe(0)
    expect(bumps.state.location).toBe(underground.location)
    expect(textOf(bumps.output)).not.toContain('misjudge')
  })

  it('a real step in the dark can still fall', () => {
    const lit = engine.start(1).state
    let state = runCommands(engine, lit, ['w', 'take lantern', 'light lantern', 'e', 'n', 'd', 'extinguish lantern']).state
    for (let attempt = 0; attempt < 200 && state.deaths === 0; attempt += 1) {
      state = engine.step(state, state.location === 'wick_stair' ? 'd' : 'u').state
    }
    expect(state.deaths).toBeGreaterThan(0)
  })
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
  room.exits.filter((exit) => exit.condition !== '').map((exit) => ({ room, exit })),
)
const TRIES = 60

describe('M5 round 5: a wall in the dark, from a room a puzzle holds shut', () => {
  it('finds the puzzle-gated exits in dark rooms to exercise', () => {
    expect(PUZZLE_EXITS.length).toBeGreaterThanOrEqual(6)
    for (const { room, exit } of PUZZLE_EXITS) {
      expect(room.dark, `${room.id} ${exit.direction}`).toBe(true)
      expect(BLOCKED_MESSAGE[exit.condition], exit.condition).toBeDefined()
    }
  })

  for (const { room, exit } of PUZZLE_EXITS) {
    it(`${room.id} ${exit.direction}: a shut ${exit.condition} exit takes no step, never falls, and says why`, () => {
      const dark = teleport(engine.start(1).state, room.id)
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

    it(`${room.id} ${exit.direction}: once ${exit.condition} is solved the same step in the dark can fall`, () => {
      // Control: the exit is now a real step, so the protection above comes from the shut exit and not from the room.
      const open = setFlag(teleport(engine.start(1).state, room.id), `puzzle:${exit.condition}`, true)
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
  }

  it('a direction with no exit prints the engine no-exit text from every dark room, and never falls', () => {
    for (const room of ROOM_SPECS.filter((spec) => spec.dark)) {
      const missing = ALL_DIRECTIONS.filter((direction) => !room.exits.some((exit) => exit.direction === direction))
      expect(missing.length, room.id).toBeGreaterThan(0)
      const dark = teleport(engine.start(1).state, room.id)
      const run = runCommands(engine, dark, Array.from({ length: TRIES }, (_unused, index) => missing[index % missing.length]))
      expect(run.state.deaths, room.id).toBe(0)
      expect(run.state.location, room.id).toBe(room.id)
      for (const result of run.results) expect(result.output.join('\n'), room.id).toContain("You can't go that way.")
    }
  })
})

describe('M5 round 5: open with the key, movement words, wait phrasings', () => {
  const beforeUnlock = afterWalkthrough(engine, WALKTHROUGH_COMMANDS.indexOf('unlock cabinet with key'))
  const golden = runCommands(engine, beforeUnlock, ['unlock cabinet with key', 'open cabinet'])

  for (const phrasing of ['open cabinet with key', 'open the iron cabinet with the brass key', 'open cabinet using key', 'open the cabinet with the key']) {
    it(`"${phrasing}" unlocks and opens the cabinet`, () => {
      const run = runCommands(engine, beforeUnlock, [phrasing])
      expect(textOf(run.output)).toContain('unlocked')
      expect(run.state.containers).toEqual(golden.state.containers)
    })
  }

  it('opening a locked cabinet with the wrong thing says it does not fit, and a bare open stays locked', () => {
    const wrong = runCommands(engine, carry(beforeUnlock, 'rope'), ['open cabinet with rope'])
    expect(textOf(wrong.output)).toContain("doesn't fit")
    expect(textOf(runCommands(engine, beforeUnlock, ['open cabinet']).output)).toContain("it's locked")
  })

  it('walk, run, head, move and proceed go the same way as go', () => {
    const start = engine.start(5).state
    const reference = engine.step(start, 'go west').state
    for (const phrasing of ['walk west', 'walk w', 'run west', 'head west', 'move west', 'walk to the west', 'head towards west', 'proceed west', 'travel west']) {
      const result = engine.step(start, phrasing)
      expect(result.state.location, `${phrasing}: ${textOf(result.output)}`).toBe(reference.location)
    }
  })

  it('inspect and check examine', () => {
    const base = afterWalkthrough(engine, WALKTHROUGH_COMMANDS.indexOf('take key'))
    const reference = engine.step(base, 'examine lantern').output
    expect(engine.step(base, 'inspect lantern').output).toEqual(reference)
    expect(engine.step(base, 'check lantern').output).toEqual(reference)
  })

  it('wait with words after it is a plain wait', () => {
    const start = engine.start(1).state
    for (const phrasing of ['wait here', 'wait for the ice to melt', 'wait a turn', 'wait a while', 'wait 3 turns', 'wait until the ice melts']) {
      const result = engine.step(start, phrasing)
      expect(textOf(result.output), phrasing).toBe('time passes.')
      expect(result.state.turns).toBe(start.turns + 1)
    }
  })

  it('"look under the sheet" lifts it like "move sheet"', () => {
    const base = afterWalkthrough(engine, WALKTHROUGH_COMMANDS.indexOf('move sheet'))
    const reference = engine.step(base, 'move sheet').state
    for (const phrasing of ['look under sheet', 'look under the dust sheet', 'look beneath the sheet', 'look behind the sheet']) {
      expect(engine.step(base, phrasing).state.items.amber_pane, phrasing).toBe(reference.items.amber_pane)
    }
  })

  it('"light shrine lamp" points the player at handing her the flame, then says it burns', () => {
    const base = afterWalkthrough(engine, WALKTHROUGH_COMMANDS.indexOf('give lantern to shade'))
    expect(textOf(engine.step(base, 'light shrine lamp').output)).toContain('handed to her')
    expect(textOf(engine.step(base, 'light shrine lamp with lantern').output)).toContain('handed to her')
    const given = engine.step(base, 'give lantern to shade').state
    expect(textOf(engine.step(given, 'light shrine lamp').output)).toContain('already burning')
  })
})

describe('M5 round 5b: every scored keeping stays home, the hood included', () => {
  const KEEPINGS = ['tin_star', 'founder_candle', 'tuning_bell', 'amber_pane', 'prism', 'silk_hood', 'rime_crown', 'hand_glass', 'signet', 'last_link', 'ember']

  it('take and take all refuse a scored keeping lying in Lantern Hall', () => {
    for (const keeping of KEEPINGS) {
      const laid = runCommands(engine, teleport(carry(withLitLantern(engine.start(1).state), keeping), 'lamp_hall'), ['drop all']).state
      expect(laid.awarded, keeping).toContain(`treasure:${keeping}`)
      const noun = keeping === 'silk_hood' ? 'hood' : keeping.replace('_', ' ')
      for (const command of [`take ${noun}`, 'take all', 'get all']) {
        const run = runCommands(engine, laid, [command])
        expect(run.state.items[keeping], `${keeping}: ${command}`).toBe('lamp_hall')
      }
      expect(textOf(runCommands(engine, laid, [`take ${noun}`]).output), keeping).toContain('home now')
    }
  })
})
