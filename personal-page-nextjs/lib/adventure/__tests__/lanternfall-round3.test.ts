import { describe, expect, it } from 'vitest'
import { moveItem, setFlag } from '../index.ts'
import { newLanternfall, runCommands, teleport, textOf, withLitLantern } from './lanternfall-support.ts'

const engine = newLanternfall()
const start = engine.start(121).state

function litAt(room: string) {
  return teleport(withLitLantern(start), room)
}

describe('M5 round 3: dropping an item on the floor', () => {
  const phrasings = [
    'put lantern down', 'put lantern on the floor', 'put lantern on the ground', 'put lantern onto the floor',
    'drop lantern on the floor', 'drop lantern on the ground', 'lay lantern down', 'drop lantern down', 'put down lantern',
  ]
  for (const phrasing of phrasings) {
    it(`"${phrasing}" drops the lantern`, () => {
      const run = runCommands(engine, litAt('lodge'), [phrasing])
      expect(run.state.items.lantern).toBe('lodge')
      expect(textOf(run.output)).toContain('dropped')
    })
  }

  it('the Moth Choir clue works as printed: put a light on the floor', () => {
    const run = runCommands(engine, litAt('moth_choir'), ['put lantern on the floor'])
    expect(run.state.items.lantern).toBe('moth_choir')
  })

  it('put all down drops everything', () => {
    const run = runCommands(engine, litAt('lodge'), ['put all down'])
    expect(run.state.items.lantern).toBe('lodge')
  })

  it('"put floor" is still refused', () => {
    const run = runCommands(engine, litAt('lodge'), ['put floor'])
    expect(textOf(run.output)).toContain("can't see any floor")
  })
})

describe('M5 round 3: text follows the state of the world', () => {
  it('Near Landing shows the fitted crank once the ferry runs, before the Mere drains', () => {
    const before = engine.step(litAt('north_landing'), 'look')
    expect(textOf(before.output)).toContain('no handle')
    const fitted = engine.step(setFlag(litAt('north_landing'), 'puzzle:p_ferry', true), 'look')
    expect(textOf(fitted.output)).not.toContain('no handle')
    expect(textOf(fitted.output)).toContain('crank fitted')
  })

  it('Lens-Grinders Shop no longer hides anything under the sheet once it is moved', () => {
    const run = runCommands(engine, litAt('grinders_shop'), ['look', 'remove sheet', 'look', 'x sheet'])
    expect(textOf(run.results[0].output)).toContain('over something the size of a lens-frame')
    expect(textOf(run.results[2].output)).not.toContain('over something')
    expect(textOf(run.results[3].output)).not.toContain('could be moved')
  })

  it('the wreck stops gleaming once the link is found', () => {
    const run = runCommands(engine, litAt('wreck_hall'), ['look', 'search the glass', 'take gold', 'look', 'x shards'])
    expect(textOf(run.results[0].output)).toContain('faint gleam of gold')
    expect(textOf(run.results[3].output)).not.toContain('gleam')
    expect(textOf(run.results[4].output)).not.toContain('would repay')
  })

  it('the hood no longer lies in a moth-drift after the moths leave', () => {
    const lured = { ...moveItem(litAt('hollow'), 'lantern', 'moth_choir') }
    const run = runCommands(engine, lured, ['look'])
    expect(textOf(run.output)).not.toContain('moth-drift')
  })

  it('Wickmaster\'s Rest shows the burning lamp once the signet is given', () => {
    const waiting = engine.step(litAt('cenotaph'), 'look')
    expect(textOf(waiting.output)).toContain('empty lamp-bracket')
    const kept = engine.step(setFlag(litAt('cenotaph'), 'puzzle:p_shade', true), 'look')
    const text = textOf(kept.output)
    expect(text).not.toContain('empty lamp-bracket')
    expect(text).not.toContain('only slightly late')
    expect(text).not.toContain('waits in the bracket')
    expect(text).toContain('burning')
  })

  it('a noun printed in the room text is scenery even when another room has an item of that name', () => {
    const run = runCommands(engine, litAt('cenotaph'), ['x bench', 'take bench'])
    expect(textOf(run.results[0].output)).toContain('nothing special')
    expect(textOf(run.results[1].output)).toContain('scenery')
  })

  it('a named item that is elsewhere still reads as not here (Lantern Hall does not make the lantern scenery)', () => {
    const run = runCommands(engine, litAt('lamp_hall'), ['take lantern', 'drop lantern', 'take lantern'])
    expect(textOf(run.results[2].output)).not.toContain('scenery')
    const away = runCommands(engine, teleport(moveItem(withLitLantern(start), 'lantern', 'lodge'), 'lamp_hall'), ['take lantern'])
    expect(textOf(away.output)).toContain("can't see any lantern")
  })
})

describe('M5 round 3: amendment 2, nothing removes a keeping from Lantern Hall', () => {
  it('seed 1 repro: a scored tin star cannot be taken back out of the hall', () => {
    const run = runCommands(engine, engine.start(1).state, ['w', 'take lantern', 'e', 'e', 'take star', 'w', 'n', 'drop star', 'take star', 'take all', 'look'])
    expect(run.state.items.tin_star).toBe('lamp_hall')
    expect(run.state.awarded).toContain('treasure:tin_star')
    expect(textOf(run.results[8].output)).toContain('are home now')
    expect(textOf(run.results[9].output)).toContain('are home now')
    expect(run.state.items.lantern).toBe('inventory')
  })
})
