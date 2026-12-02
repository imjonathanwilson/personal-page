import { describe, expect, it } from 'vitest'
import { newLanternfall, runCommands, teleport, textOf, WALKTHROUGH_COMMANDS, withLitLantern } from './lanternfall-support.ts'

const engine = newLanternfall()

// Walkthrough lines up to and including `give lantern to shade`.
const SHADE_DONE = WALKTHROUGH_COMMANDS.slice(0, WALKTHROUGH_COMMANDS.indexOf('give lantern to shade') + 1)
const CRANK_TAKEN_AGAIN = WALKTHROUGH_COMMANDS.slice(0, WALKTHROUGH_COMMANDS.lastIndexOf('take crank') + 1)

describe('M5 round 9: the shade is content once her lamp burns', () => {
  it('seed 3: any other gift is declined without saying she still waits for a lantern', () => {
    const solved = runCommands(engine, engine.start(3).state, SHADE_DONE)
    expect(solved.state.flags['puzzle:p_shade']).toBe(true)
    for (const gift of ['signet', 'hand-glass', 'ember']) {
      const owned = gift === 'ember' ? 'ember' : gift === 'hand-glass' ? 'hand_glass' : 'signet'
      const carrying = { ...solved.state, items: { ...solved.state.items, [owned]: 'inventory' as const } }
      const reply = textOf(runCommands(engine, carrying, [`give ${gift} to shade`]).output)
      expect(reply, gift).toContain('given what she had to give')
      expect(reply, gift).not.toContain('waiting for')
    }
  })

  it('seed 3: the candles (lit or cold) get the same answer once she is content', () => {
    const solved = runCommands(engine, engine.start(3).state, SHADE_DONE)
    const carrying = { ...solved.state, items: { ...solved.state.items, tallow_candle: 'inventory' as const } }
    const cold = textOf(runCommands(engine, carrying, ['give candle to shade']).output)
    expect(cold).toContain('given what she had to give')
    const lit = { ...carrying, lit: [...carrying.lit, 'tallow_candle'] }
    expect(textOf(runCommands(engine, lit, ['give candle to shade']).output)).not.toContain('not the one')
  })

  it('before she is content the declines still say what she waits for', () => {
    const base = withLitLantern(teleport(engine.start(3).state, 'cenotaph'))
    const carrying = { ...base, items: { ...base.items, signet: 'inventory' as const } }
    expect(textOf(runCommands(engine, carrying, ['give signet to shade']).output)).toContain('lit lantern she is waiting for')
  })
})

describe('M5 round 9: turning the crank where the winch stands fits it', () => {
  const toLanding = [...CRANK_TAKEN_AGAIN, 'd', 'd', 'd', 's']
  const fitting: [string, string][] = [
    ['turn crank', 'turn crank'],
    ['turn crank in winch', 'turn crank in winch'],
    ['turn crank on winch', 'turn crank on winch'],
    ['turn winch with crank', 'turn winch with crank'],
  ]
  for (const [label, command] of fitting) {
    it(`seed 3: ${label} fits the crank, scores 5 and never says there is no square hole`, () => {
      const before = runCommands(engine, engine.start(3).state, toLanding)
      expect(before.state.location).toBe('north_landing')
      expect(before.state.items.crank).toBe('inventory')
      const turned = runCommands(engine, before.state, [command])
      const reply = textOf(turned.output)
      expect(reply).toContain('slot the crank into the winch')
      expect(reply).not.toContain('nothing here has a square hole')
      expect(turned.state.flags['puzzle:p_ferry']).toBe(true)
      expect(turned.state.score).toBe(before.state.score + 5)
    })
  }

  it('seed 3: with the crank lying on the stage the reply says it is not held, not that no hole exists', () => {
    const landing = runCommands(engine, engine.start(3).state, [...toLanding, 'drop crank'])
    const reply = textOf(runCommands(engine, landing.state, ['turn crank']).output)
    expect(reply).toContain('not holding it')
    expect(reply).not.toContain('nothing here has a square hole')
  })

  it('seed 3: away from the winch the crank still says it needs a square hole', () => {
    const away = runCommands(engine, engine.start(3).state, CRANK_TAKEN_AGAIN)
    expect(textOf(runCommands(engine, away.state, ['turn crank']).output)).toContain('nothing here has a square hole')
  })
})

describe('M5 round 9: the tied ring no longer calls the old rope frayed', () => {
  it('seed 2: x ring after the rope is tied drops the frayed end, as the room text does', () => {
    const walk = WALKTHROUGH_COMMANDS.slice(0, WALKTHROUGH_COMMANDS.indexOf('tie rope') + 1)
    const before = runCommands(engine, engine.start(2).state, walk.slice(0, -1))
    expect(textOf(runCommands(engine, before.state, ['x ring']).output)).toContain('frayed end of rope')
    const tied = runCommands(engine, before.state, ['tie rope'])
    const after = textOf(runCommands(engine, tied.state, ['x ring']).output)
    expect(after).toContain('your rope is knotted through it now')
    expect(after).not.toContain('frayed')
  })
})

describe('M5 round 9: the hearthstone stops hinting once the key is found', () => {
  it('seed 163: x hearth before and after the search', () => {
    const lit = ['w', 'take lantern', 'light lantern']
    const before = runCommands(engine, engine.start(163).state, lit)
    expect(textOf(runCommands(engine, before.state, ['x hearth']).output)).toContain('a little proud')
    const searched = runCommands(engine, before.state, ['search hearth'])
    const after = textOf(runCommands(engine, searched.state, ['x hearth']).output)
    expect(after).toContain('nothing lies under it now')
    expect(after).not.toContain('proud')
  })
})
