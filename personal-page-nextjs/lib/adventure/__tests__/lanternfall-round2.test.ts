import { describe, expect, it } from 'vitest'
import { createEngine, moveItem, setFuel } from '../index.ts'
import type { GameState } from '../index.ts'
import { sliceWorld } from '../worlds/slice/index.ts'
import { carry, newLanternfall, roomSpec, runCommands, teleport, textOf, withLitLantern } from './lanternfall-support.ts'

const engine = newLanternfall()
const start = engine.start(2).state

function directionTo(from: string, target: string): string {
  const exit = roomSpec(from).exits.find((candidate) => candidate.to === target)
  if (!exit) throw new Error(`no exit from ${from} to ${target}`)
  return exit.direction
}

/** The lantern the player once handled, now lying in `room` (lit or burnt out), with the player in `from` carrying nothing. */
function lanternLeftBehind(from: string, room: string, lit: boolean): GameState {
  const handled = moveItem(moveItem(start, 'lantern', 'inventory'), 'lantern', room)
  const lying = lit ? { ...handled, lit: ['lantern'] } : setFuel({ ...handled, lit: [] }, 'lantern', 0)
  return teleport(lying, from)
}

describe('M5 round 2: amendment 20, a light left in the dark never strands the player', () => {
  it('seed 2 repro: a lantern that burned out in the Chandlery can be felt for and refilled', () => {
    const toChandlery = directionTo('lamp_hall', 'chandlery')
    const back = directionTo('chandlery', 'lamp_hall')
    const run = runCommands(engine, lanternLeftBehind('lamp_hall', 'chandlery', false), [
      `go ${toChandlery}`, 'take lantern', `go ${back}`,
    ])
    expect(textOf(run.output)).not.toContain('black as pitch')
    expect(textOf(run.output)).toContain('grope in the dark and find')
    expect(run.state.items.lantern).toBe('inventory')
    expect(run.state.location === 'lamp_hall' || run.state.deaths > 0).toBe(true)
    const refilled = runCommands(engine, { ...run.state, location: 'lamp_hall' }, ['fill lantern', 'light lantern', `go ${toChandlery}`])
    expect(refilled.state.location).toBe('chandlery')
  })

  it('Sunwell variant: a dead lantern in the Lens-Grinders Shop can be fetched', () => {
    const run = runCommands(engine, lanternLeftBehind('sunwell', 'grinders_shop', false), [
      `go ${directionTo('sunwell', 'grinders_shop')}`, 'take lantern',
    ])
    expect(run.state.location).toBe('grinders_shop')
    expect(run.state.items.lantern).toBe('inventory')
  })

  it('a lantern left lit two rooms away still opens the way down from Lantern Hall', () => {
    const lying = lanternLeftBehind('lamp_hall', 'dipping_hall', true)
    const moved = engine.step(lying, `go ${directionTo('lamp_hall', 'wick_stair')}`)
    expect(moved.state.location).toBe('wick_stair')
    expect(textOf(moved.output)).not.toContain('black as pitch')
  })

  it('a dead lantern left far below still opens the way down from Lantern Hall', () => {
    const lying = lanternLeftBehind('lamp_hall', 'dipping_hall', false)
    const moved = engine.step(lying, `go ${directionTo('lamp_hall', 'wick_stair')}`)
    expect(moved.state.location).toBe('wick_stair')
  })

  it('a player who never carried a light is still blocked, and so is one whose lantern lies in a lit room', () => {
    const fresh = engine.step(teleport(start, 'lamp_hall'), `go ${directionTo('lamp_hall', 'wick_stair')}`)
    expect(fresh.state.location).toBe('lamp_hall')
    const handled = moveItem(moveItem(start, 'lantern', 'inventory'), 'lantern', 'lodge')
    const lodgeLantern = engine.step(teleport(handled, 'lamp_hall'), `go ${directionTo('lamp_hall', 'wick_stair')}`)
    expect(lodgeLantern.state.location).toBe('lamp_hall')
  })

  it('feeling for a light works only on light sources', () => {
    const dark = teleport(carry(start, 'tallow_candle'), 'chandlery')
    const drop = runCommands(engine, { ...dark, lit: [] }, ['drop candle', 'take candle'])
    expect(textOf(drop.output)).toContain('grope in the dark and find')
    const other = engine.step(teleport(moveItem(start, 'brass_key', 'chandlery'), 'chandlery'), 'take key')
    expect(textOf(other.output)).toContain("can't see any key")
  })
})

describe('M5 round 2: light warnings are only for lights the player can see', () => {
  const dimming = (state: GameState): GameState => setFuel(state, 'lantern', 11)

  it('says nothing about a lantern burning in a distant room', () => {
    const lying = dimming(lanternLeftBehind('sunwell', 'moth_choir', true))
    const run = runCommands(engine, lying, ['wait', 'wait', 'wait'])
    expect(textOf(run.output)).not.toContain('growing dim')
    const dies = runCommands(engine, setFuel(lying, 'lantern', 1), ['wait'])
    expect(textOf(dies.output)).not.toContain('flickers and dies')
    expect(dies.state.lit).not.toContain('lantern')
  })

  it('still warns when the lantern is carried or lies in the same room', () => {
    const carried = runCommands(engine, dimming(withLitLantern(teleport(start, 'lamp_hall'))), ['wait'])
    const carriedText = textOf(carried.output)
    expect(carriedText).toContain('your storm lantern is growing dim')
    const sameRoom = dimming(lanternLeftBehind('moth_choir', 'moth_choir', true))
    expect(textOf(engine.step(sameRoom, 'wait').output)).toContain('the storm lantern is growing dim')
    expect(textOf(engine.step(setFuel(sameRoom, 'lantern', 1), 'wait').output)).toContain('the storm lantern flickers and dies')
  })
})

describe('M5 round 2: parser', () => {
  const lit = withLitLantern(teleport(start, 'lamp_hall'))

  it('apostrophe names are one word: the founder candle and the wickmaster signet', () => {
    const founder = carry(lit, 'founder_candle')
    for (const command of ["x founder's candle", 'examine the founder’s candle', "drop founder's candle"]) {
      const output = textOf(engine.step(founder, command).output)
      expect(output, command).not.toContain('scenery')
      expect(output, command).not.toContain('nothing special about the founder s')
    }
    expect(engine.step(founder, "drop founder's candle").state.items.founder_candle).toBe('lamp_hall')
    const signet = carry(lit, 'signet')
    expect(textOf(engine.step(signet, "x the wickmaster's signet").output)).not.toContain("can't see")
    expect(engine.step(carry(teleport(start, 'lamp_hall'), 'lantern'), 'take lantern').state.items.lantern).toBe('inventory')
  })

  it('a word that names a real item is never scenery', () => {
    const absent = teleport(start, 'lamp_hall')
    const output = textOf(engine.step(absent, 'take lantern').output)
    expect(output).toContain("can't see any lantern here")
    expect(output).not.toContain('scenery')
  })

  it('draw, pull and open work on the sluice wheel; remove and pull off work on the dust sheet', () => {
    for (const command of ['draw sluice', 'pull wheel', 'open sluice', 'turn wheel']) {
      const result = engine.step(withLitLantern(teleport(start, 'sluice_house')), command)
      expect(result.state.flags['puzzle:p_sluice'], command).toBe(true)
    }
    for (const command of ['remove sheet', 'pull off the sheet', 'uncover sheet']) {
      const result = engine.step(withLitLantern(teleport(start, 'grinders_shop')), command)
      expect(result.state.items.amber_pane, command).toBe('grinders_shop')
    }
  })

  it('moths announce themselves from the right direction', () => {
    const lured = engine.step(withLitLantern(teleport(start, 'moth_choir')), 'drop lantern')
    const text = textOf(lured.output)
    expect(text).not.toContain('drift north')
    expect(text).toContain('gathers over the light on the floor')
  })
})

describe('M5 round 2: engine scenery fallback on a fixture world', () => {
  it('never calls a word that names a real item scenery', () => {
    const trailhead = sliceWorld.rooms.trailhead
    const world = {
      ...sliceWorld,
      rooms: {
        ...sliceWorld.rooms,
        trailhead: { ...trailhead, description: `${trailhead.description} A lantern once hung here.` },
      },
    }
    const fixtureEngine = createEngine(world)
    const state = fixtureEngine.start(1).state
    const output = textOf(fixtureEngine.step(state, 'take lantern').output)
    expect(output).toContain("can't see any lantern here")
    expect(textOf(fixtureEngine.step(state, 'take snow').output)).toContain("can't see any snow here")
  })
})
