import { describe, expect, it } from 'vitest'
import { newLanternfall, runCommands, teleport, textOf, withLitLantern } from './lanternfall-support.ts'

const engine = newLanternfall()

const LURE_ROUTE = [
  'w', 'take lantern', 'light lantern', 'e', 'n', 'e', 'take candle', 'w', 'd', 'd', 's', 'w', 'w', 'light candle', 'drop lantern',
]

describe('M5 round 4: a lantern left as the moth lure never strands the player', () => {
  it('the dead candle in Lantern Hall still lets the player back into the dark', () => {
    const waits = Array.from({ length: 40 }, () => 'wait')
    const run = runCommands(engine, engine.start(2).state, [
      ...LURE_ROUTE, 's', 'take hood', 'n', 'e', 'e', 'n', 'u', 'u', ...waits, 'd',
    ])
    expect(run.state.items.lantern).toBe('moth_choir')
    expect(run.state.location).not.toBe('lamp_hall')
    expect(textOf(run.output)).not.toContain('black as pitch beyond. You')
  })

  it('a fall does not fetch back a lantern lying in a lit room', () => {
    // Amendment 22: with the lantern left as the lure and the candle dead, nothing usable is on this side, so the
    // dark is open and a fall is possible; the respawn leaves the lure where it is.
    const waits = Array.from({ length: 45 }, () => 'wait')
    const run = runCommands(engine, engine.start(2).state, [
      ...LURE_ROUTE, 's', 'take hood', 'n', 'e', 'e', 'n', 'u', 'u', ...waits,
    ])
    let state = run.state
    for (let attempt = 0; attempt < 80 && state.deaths === 0; attempt += 1) {
      state = engine.step(state, state.location === 'lamp_hall' ? 'd' : 'u').state
    }
    expect(state.deaths).toBeGreaterThan(0)
    expect(state.items.lantern).toBe('moth_choir')
  })

  it('moths do not flutter in the Larval Hollow once they have been lured away', () => {
    const lured = runCommands(engine, engine.start(128).state, [...LURE_ROUTE.slice(0, -1), 'drop candle', 's'])
    const waiting = runCommands(engine, lured.state, Array.from({ length: 12 }, () => 'wait'))
    expect(textOf(waiting.output)).not.toContain('hums a note')
    expect(textOf(waiting.output)).not.toContain('drifts past your face')
    expect(textOf(waiting.output)).not.toContain('sleeve')
  })
})

describe('M5 round 4: put into, use, fit and insert', () => {
  const litAt = (room: string) => teleport(withLitLantern(engine.start(128).state), room)

  it('"put X into Y" is "put X in Y"', () => {
    const run = runCommands(engine, litAt('lodge'), ['put lantern into cabinet'])
    expect(textOf(run.output)).not.toContain('scenery')
    expect(textOf(run.output)).not.toContain('into')
  })

  it('the crank goes into the winch by into, use, fit and insert', () => {
    for (const phrasing of ['put crank into winch', 'use crank on winch', 'fit crank to winch', 'insert crank in winch', 'fit crank into winch']) {
      const lit = withLitLantern(engine.start(128).state)
      const state = teleport({ ...lit, items: { ...lit.items, crank: 'inventory' } }, 'north_landing')
      const run = runCommands(engine, state, [phrasing])
      expect(run.state.flags['puzzle:p_ferry'], phrasing).toBe(true)
    }
  })

  it('"use key on cabinet" unlocks it, and use with nothing to use it on asks', () => {
    const start = withLitLantern(engine.start(128).state)
    const state = teleport({ ...start, items: { ...start.items, brass_key: 'inventory' } }, 'mould_room')
    const run = runCommands(engine, state, ['use key on cabinet'])
    expect(textOf(run.output)).toContain('unlocked')
    expect(textOf(runCommands(engine, state, ['use key']).output)).toContain('use')
  })
})

describe('M5 round 4: climbing a rope and turning the mirror', () => {
  it('"climb down the rope" and "climb down the shaft" go down, and the tied rope is scenery', () => {
    const start = withLitLantern(engine.start(128).state)
    const tied = teleport({ ...start, items: { ...start.items, rope: 'inventory' } }, 'chain_gallery')
    const roped = runCommands(engine, tied, ['tie rope to ring']).state
    expect(textOf(runCommands(engine, roped, ['x rope']).output)).not.toContain("can't see any rope")
    const down = runCommands(engine, roped, ['climb down the rope'])
    expect(down.state.location).not.toBe('chain_gallery')
  })

  it('"turn mirror to face east" works and "to face it" asks for a compass word', () => {
    const state = teleport(withLitLantern(engine.start(128).state), 'sunwell')
    const bare = runCommands(engine, state, ['turn mirror to face east'])
    expect(textOf(bare.output)).not.toContain("can't see any face")
    expect(textOf(runCommands(engine, state, ['turn mirror towards the eye']).output)).toContain('four points of the compass')
  })
})
