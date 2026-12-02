import { describe, expect, it } from 'vitest'
import { carry, newLanternfall, runCommands, teleport, textOf } from './lanternfall-support.ts'

const engine = newLanternfall()

describe('M5 round 7: the ice melt names the flame that is actually lit', () => {
  it('melts with only the candle lit and the lantern out without naming the lantern', () => {
    const base = carry(carry(teleport(engine.start(149).state, 'ice_hall'), 'lantern'), 'tallow_candle')
    const candleOnly = { ...base, lit: ['tallow_candle'] }
    for (const command of ['wait', 'melt ice']) {
      const run = runCommands(engine, candleOnly, [command])
      const text = textOf(run.output)
      expect(text, command).toContain('slumps into a shallow pool')
      expect(text, command).not.toMatch(/lantern/i)
      expect(run.state.items.rime_crown, command).toBe('ice_hall')
    }
  })
})
