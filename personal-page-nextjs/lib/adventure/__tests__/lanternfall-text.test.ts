// Lanternfall room and item text that has to follow the state of the world (ledger #4, #22, #66, #88-#91, #103, #104,
// each a playtest finding). The mechanical sweep over every room and state is lanternfall-text-state.test.ts; these are
// the named cases with the exact wording each one pins.
import { describe, expect, it } from 'vitest'
import { moveItem } from '../index.ts'
import { MESSAGES } from '../worlds/lanternfall/prose.ts'
import {
  carry, litAt, newLanternfall, runCommands, say, solve, startAt, stateBefore, textOf,
} from './lanternfall-support.ts'

const engine = newLanternfall()

describe('room text follows puzzle state (ledger #22)', () => {
  it('Near Landing shows the fitted crank once the ferry runs, before the Mere drains', () => {
    expect(say(engine, litAt(engine, 'north_landing', 121), 'look').text).toContain('no handle')
    const fitted = say(engine, solve(litAt(engine, 'north_landing', 121), 'p_ferry'), 'look').text
    expect(fitted).not.toContain('no handle')
    expect(fitted).toContain('crank fitted')
  })

  it('Lens-Grinders Shop no longer hides anything under the sheet once it is moved', () => {
    const run = runCommands(engine, litAt(engine, 'grinders_shop', 121), ['look', 'remove sheet', 'look', 'x sheet'])
    expect(textOf(run.results[0].output)).toContain('over something the size of a lens-frame')
    expect(textOf(run.results[2].output)).not.toContain('over something')
    expect(textOf(run.results[3].output)).not.toContain('could be moved')
  })

  it('the wreck stops gleaming once the link is found', () => {
    const run = runCommands(engine, litAt(engine, 'wreck_hall', 121), ['look', 'search the glass', 'take gold', 'look', 'x shards'])
    expect(textOf(run.results[0].output)).toContain('faint gleam of gold')
    expect(textOf(run.results[3].output)).not.toContain('gleam')
    expect(textOf(run.results[4].output)).not.toContain('would repay')
  })

  it('the hood no longer lies in a moth-drift after the moths leave', () => {
    const lured = moveItem(litAt(engine, 'hollow', 121), 'lantern', 'moth_choir')
    expect(say(engine, lured, 'look').text).not.toContain('moth-drift')
  })

  it("Wickmaster's Rest shows the burning lamp once the signet is given", () => {
    expect(say(engine, litAt(engine, 'cenotaph', 121), 'look').text).toContain('empty lamp-bracket')
    const kept = say(engine, solve(litAt(engine, 'cenotaph', 121), 'p_shade'), 'look').text
    for (const stale of ['empty lamp-bracket', 'only slightly late', 'waits in the bracket']) expect(kept).not.toContain(stale)
    expect(kept).toContain('burning')
  })

  it('(ledger #66) Far Shore, the door and the wheel report the solved state', () => {
    const opened = solve(litAt(engine, 'far_shore', 142), 'p_homeward')
    expect(say(engine, opened, 'look').text).toContain('standing open')
    expect(say(engine, opened, 'x door').text).toContain('standing open')
    expect(say(engine, opened, 'x door').text).not.toContain('no handle')
    expect(say(engine, litAt(engine, 'far_shore', 142), 'x door').text).toContain('no handle')
    expect(say(engine, solve(litAt(engine, 'sluice_house', 142), 'p_sluice'), 'x wheel').text).not.toContain('could be turned')
    expect(say(engine, litAt(engine, 'sluice_house', 142), 'x wheel').text).toContain('could be turned')
  })

  it('fixtures named in the room text are not repeated as item lines', () => {
    expect(say(engine, startAt(engine, 'north_landing'), 'look').text).not.toContain('there is a ferry winch here')
    expect(say(engine, startAt(engine, 'wreck_hall'), 'look').text).not.toContain('glass shards here')
  })
})

describe('item text follows what lies in the room (ledger #4, #88-#90, #103, #104)', () => {
  it('(ledger #4) examining the shade after the gift no longer says she waits', () => {
    const given = engine.step(litAt(engine, 'cenotaph', 2), 'give lantern to wickmaster').state
    const examined = say(engine, given, 'x woman').text
    expect(examined).not.toContain('waiting for a flame')
    expect(examined).toContain('content')
  })

  it('(ledger #4, #103) the Chain Gallery and the iron ring stop mentioning a frayed end once the rope is tied', () => {
    const before = say(engine, litAt(engine, 'chain_gallery', 2), 'look').text
    expect(before).toContain('frayed end of rope')
    const tied = engine.step(carry(litAt(engine, 'chain_gallery', 2), 'rope'), 'tie rope to ring').state
    expect(say(engine, tied, 'look').text).not.toContain('frayed')

    const walkthroughBefore = stateBefore(engine, 'tie rope', 1, 2)
    expect(say(engine, walkthroughBefore, 'x ring').text).toContain('frayed end of rope')
    const after = say(engine, say(engine, walkthroughBefore, 'tie rope').state, 'x ring').text
    expect(after).toContain('your rope is knotted through it now')
    expect(after).not.toContain('frayed')
  })

  it('(ledger #88) seed 156: examining the fitted winch no longer calls the socket empty', () => {
    const toDippingHall = ['w', 'take lantern', 'search hearthstone', 'take key', 'light lantern', 'e', 'n', 'd', 'd']
    const run = runCommands(engine, engine.start(156).state, [
      ...toDippingHall, 'e', 'unlock cabinet with key', 'open cabinet', 'take crank', 'w', 'd', 's', 'x winch', 'put crank in winch', 'x winch',
    ])
    const before = textOf(run.results[run.results.length - 3].output)
    const after = textOf(run.results[run.results.length - 1].output)
    expect(before).toContain('socket is square and empty')
    expect(after).toContain('crank sits in its handle socket')
    expect(after).not.toContain('empty')
  })

  it('(ledger #89) the Underlight stops showing the ember in the bowl once it is carried, and shows it again when put back', () => {
    const base = startAt(engine, 'underlight')
    const look = (state: typeof base): string => say(engine, state, 'look').text
    expect(look(base)).toContain('in the bowl an ember')
    const taken = runCommands(engine, base, ['take ember'])
    expect(taken.state.items.ember).toBe('inventory')
    const after = look(taken.state)
    expect(after).not.toContain('ember')
    expect(after).toContain('bowl of rough glass')
    expect(after).toContain('plinth')
    expect(look(runCommands(engine, taken.state, ['drop ember']).state)).toContain('in the bowl an ember')
  })

  it('(ledger #90) seed 2: the moth-filled hollow stops promising a hidden thing once the hood is taken, and hints while it lies there', () => {
    const run = runCommands(engine, engine.start(2).state, [
      'w', 'take lantern', 'light lantern', 'e', 'n', 'd', 'd', 's', 'w', 'w', 'drop lantern', 's', 'take hood', 'n', 'take lantern', 's', 'look',
    ])
    expect(run.state.items.silk_hood).toBe('inventory')
    const text = textOf(run.results[run.results.length - 1].output)
    expect(text).toContain('moths smother the floor')
    expect(text).not.toContain('something pale')
    expect(say(engine, startAt(engine, 'hollow', 2), 'look').text).toContain('something pale lies hidden')
  })

  it('(ledger #104) seed 163: x hearth before and after the search', () => {
    const lit = runCommands(engine, engine.start(163).state, ['w', 'take lantern', 'light lantern']).state
    expect(say(engine, lit, 'x hearth').text).toContain('a little proud')
    const after = say(engine, say(engine, lit, 'search hearth').state, 'x hearth').text
    expect(after).toContain('nothing lies under it now')
    expect(after).not.toContain('proud')
  })
})

describe('messages that say who does what', () => {
  it('moths announce themselves from the right direction', () => {
    const lured = say(engine, litAt(engine, 'moth_choir', 2), 'drop lantern').text
    expect(lured).not.toContain('drift north')
    expect(lured).toContain('gathers over the light on the floor')
  })

  it('the rat names a direction when it steals, and its flavour lines are plainly not a theft', () => {
    expect(MESSAGES.ratSteals).toContain('{escape}')
    for (const key of ['ratFlavour1', 'ratFlavour2', 'ratFlavour3', 'ratFlavour4'] as const) {
      expect(MESSAGES[key]).not.toMatch(/seiz|took|stole/i)
    }
  })
})
