import { describe, expect, it } from 'vitest'
import {
  awardEvent,
  carriesLitLight,
  createEngine,
  getFlag,
  handled,
  isLit,
  isPresent,
  lightGuard,
  locationOf,
  moveItem,
  pass,
  setContainer,
  setFlag,
  setFuel,
} from '../index.ts'
import type { Engine, GameState, HookResult, WorldDef } from '../types.ts'
import { sliceWorld } from '../worlds/slice/index.ts'
import { clone, deepFreeze, includes, play, startState } from './helpers.ts'

const engine = createEngine(sliceWorld)

function litInShed(): GameState {
  return play(engine, startState(engine), ['e', 'take lantern', 'light lantern']).state
}

describe('moveItem', () => {
  it('relocates an item without mutating the input', () => {
    const before = deepFreeze(startState(engine))
    const snapshot = clone(before)
    const after = moveItem(before, 'lantern', 'trailhead')
    expect(after.items.lantern).toBe('trailhead')
    expect(before).toEqual(snapshot)
    expect(after).not.toBe(before)
  })

  it('leaves every other item where it was', () => {
    const before = startState(engine)
    const after = moveItem(before, 'lantern', 'trailhead')
    for (const itemId of Object.keys(before.items)) {
      if (itemId !== 'lantern') expect(after.items[itemId]).toBe(before.items[itemId])
    }
  })

  it('records the item in moved when it goes to inventory', () => {
    const after = moveItem(startState(engine), 'geode', 'inventory')
    expect(after.items.geode).toBe('inventory')
    expect(after.moved).toContain('geode')
  })

  it('records the item in moved when it leaves inventory', () => {
    const carrying = moveItem(startState(engine), 'geode', 'inventory')
    const withoutMoved: GameState = { ...carrying, moved: [] }
    const dropped = moveItem(withoutMoved, 'geode', 'shed')
    expect(dropped.items.geode).toBe('shed')
    expect(dropped.moved).toContain('geode')
  })

  it('does not duplicate the moved entry', () => {
    const once = moveItem(startState(engine), 'geode', 'inventory')
    const twice = moveItem(once, 'geode', 'inventory')
    expect(twice.moved.filter((itemId) => itemId === 'geode')).toHaveLength(1)
  })

  it('can place an item inside a container', () => {
    const after = moveItem(startState(engine), 'geode', 'in:tin_box')
    expect(after.items.geode).toBe('in:tin_box')
  })

  it("moving a lit item to 'nowhere' puts it out", () => {
    const before = deepFreeze(litInShed())
    expect(before.lit).toContain('lantern')
    const after = moveItem(before, 'lantern', 'nowhere')
    expect(after.items.lantern).toBe('nowhere')
    expect(after.lit).not.toContain('lantern')
  })

  it("moving an unlit item to 'nowhere' leaves lit untouched", () => {
    const after = moveItem(startState(engine), 'lantern', 'nowhere')
    expect(after.items.lantern).toBe('nowhere')
    expect(after.lit).toEqual([])
  })

  it('keeps a lit item lit when moved somewhere real', () => {
    const after = moveItem(litInShed(), 'lantern', 'trailhead')
    expect(after.lit).toContain('lantern')
  })
})

describe('setFuel', () => {
  it('sets the fuel for an item', () => {
    const before = deepFreeze(startState(engine))
    const snapshot = clone(before)
    const after = setFuel(before, 'lantern', 7)
    expect(after.fuel.lantern).toBe(7)
    expect(before).toEqual(snapshot)
  })

  it('does not change the lit list', () => {
    const lit = litInShed()
    expect(setFuel(lit, 'lantern', 3).lit).toEqual(lit.lit)
  })
})

describe('isLit and locationOf', () => {
  it('isLit is false until the item is lit', () => {
    expect(isLit(startState(engine), 'lantern')).toBe(false)
    expect(isLit(litInShed(), 'lantern')).toBe(true)
  })

  it('isLit is false for an item that is not a light', () => {
    expect(isLit(litInShed(), 'geode')).toBe(false)
  })

  it('locationOf reports rooms, inventory, containers and nowhere', () => {
    const state = startState(engine)
    expect(locationOf(state, 'lantern')).toBe('shed')
    expect(locationOf(state, 'ranger_note')).toBe('in:tin_box')
    expect(locationOf(moveItem(state, 'lantern', 'inventory'), 'lantern')).toBe('inventory')
    expect(locationOf(moveItem(state, 'lantern', 'nowhere'), 'lantern')).toBe('nowhere')
  })
})

describe('flags', () => {
  it('getFlag is undefined for an unset flag', () => {
    expect(getFlag(startState(engine), 'missing')).toBeUndefined()
  })

  it('stores booleans, numbers and strings, without mutating', () => {
    const before = deepFreeze(startState(engine))
    const snapshot = clone(before)
    const withBoolean = setFlag(before, 'door_open', true)
    const withNumber = setFlag(withBoolean, 'bells', 3)
    const withString = setFlag(withNumber, 'password', 'sesame')
    expect(getFlag(withString, 'door_open')).toBe(true)
    expect(getFlag(withString, 'bells')).toBe(3)
    expect(getFlag(withString, 'password')).toBe('sesame')
    expect(before).toEqual(snapshot)
    expect(getFlag(before, 'door_open')).toBeUndefined()
  })

  it('keeps falsy values distinct from unset', () => {
    const state = setFlag(setFlag(setFlag(startState(engine), 'off', false), 'zero', 0), 'empty', '')
    expect(getFlag(state, 'off')).toBe(false)
    expect(getFlag(state, 'zero')).toBe(0)
    expect(getFlag(state, 'empty')).toBe('')
  })

  it('overwrites an existing flag', () => {
    const state = setFlag(setFlag(startState(engine), 'count', 1), 'count', 2)
    expect(getFlag(state, 'count')).toBe(2)
  })

  it('leaves the state JSON round-trippable', () => {
    const state = setFlag(startState(engine), 'count', 2)
    expect(JSON.parse(JSON.stringify(state))).toEqual(state)
  })
})

describe('carriesLitLight', () => {
  it('is false when nothing is lit', () => {
    expect(carriesLitLight(startState(engine))).toBe(false)
  })

  it('is false when the light is unlit but carried', () => {
    expect(carriesLitLight(moveItem(startState(engine), 'lantern', 'inventory'))).toBe(false)
  })

  it('is false when the light is lit but lying in a room', () => {
    const dropped = moveItem(litInShed(), 'lantern', 'shed')
    expect(isLit(dropped, 'lantern')).toBe(true)
    expect(carriesLitLight(dropped)).toBe(false)
  })

  it('is false when the light is lit but inside a container', () => {
    expect(carriesLitLight(moveItem(litInShed(), 'lantern', 'in:tin_box'))).toBe(false)
  })

  it('is true when a lit item is in inventory', () => {
    const state = litInShed()
    expect(state.items.lantern).toBe('inventory')
    expect(carriesLitLight(state)).toBe(true)
  })

  it('is false once the lit item is destroyed', () => {
    expect(carriesLitLight(moveItem(litInShed(), 'lantern', 'nowhere'))).toBe(false)
  })
})

describe('isPresent', () => {
  const world = sliceWorld

  it('is true for an item in the current room', () => {
    const state = play(engine, startState(engine), ['e']).state
    expect(isPresent(state, world, 'lantern')).toBe(true)
  })

  it('is false for an item in another room', () => {
    expect(isPresent(startState(engine), world, 'lantern')).toBe(false)
  })

  it('is true for an item in inventory anywhere', () => {
    const state = moveItem(startState(engine), 'geode', 'inventory')
    expect(isPresent(state, world, 'geode')).toBe(true)
  })

  it('is false for items that are nowhere', () => {
    const state = play(engine, startState(engine), ['e']).state
    expect(isPresent(moveItem(state, 'lantern', 'nowhere'), world, 'lantern')).toBe(false)
  })

  it('is true for an item in an open container in the room, false when closed', () => {
    const state = play(engine, startState(engine), ['e']).state
    expect(isPresent(state, world, 'ranger_note')).toBe(false)
    const opened = setContainer(state, 'tin_box', { open: true }, sliceWorld)
    expect(isPresent(opened, world, 'ranger_note')).toBe(true)
  })

  it('is true for an item in an open container carried in inventory', () => {
    const carried = moveItem(startState(engine), 'tin_box', 'inventory')
    expect(isPresent(carried, world, 'ranger_note')).toBe(false)
    expect(isPresent(setContainer(carried, 'tin_box', { open: true }, sliceWorld), world, 'ranger_note')).toBe(true)
  })

  it('is false for an item in an open container located in another room', () => {
    const opened = setContainer(startState(engine), 'tin_box', { open: true }, sliceWorld)
    expect(isPresent(opened, world, 'ranger_note')).toBe(false)
  })

  it('ignores darkness', () => {
    const dark = play(engine, startState(engine), ['n', 'd']).state
    const withGeode = moveItem(dark, 'geode', 'gallery')
    expect(isPresent(withGeode, world, 'geode')).toBe(true)
  })

  it('does not mutate a frozen state', () => {
    const state = deepFreeze(startState(engine))
    expect(() => isPresent(state, world, 'lantern')).not.toThrow()
  })
})

describe('setContainer', () => {
  it('starts from the ItemDef defaults and merges a partial update', () => {
    const before = deepFreeze(startState(engine))
    const snapshot = clone(before)
    const opened = setContainer(before, 'tin_box', { open: true }, sliceWorld)
    expect(opened.containers.tin_box).toEqual({ open: true, locked: true })
    expect(before).toEqual(snapshot)
  })

  it('merges with the effective current state across calls', () => {
    const opened = setContainer(startState(engine), 'tin_box', { open: true }, sliceWorld)
    const unlocked = setContainer(opened, 'tin_box', { locked: false }, sliceWorld)
    expect(unlocked.containers.tin_box).toEqual({ open: true, locked: false })
  })

  it('can set both fields at once', () => {
    const state = setContainer(startState(engine), 'tin_box', { open: false, locked: false }, sliceWorld)
    expect(state.containers.tin_box).toEqual({ open: false, locked: false })
  })

  it('an empty patch records the effective state', () => {
    const state = setContainer(startState(engine), 'tin_box', {}, sliceWorld)
    expect(state.containers.tin_box).toEqual({ open: false, locked: true })
  })

  it('agrees with what the engine does when the player opens the box', () => {
    const viaHelper = setContainer(setContainer(play(engine, startState(engine), ['e']).state, 'tin_box', { locked: false }, sliceWorld), 'tin_box', { open: true }, sliceWorld)
    const viaEngine = play(engine, startState(engine), ['e', 'take brass key', 'unlock box with brass key', 'open box']).state
    expect(viaHelper.containers.tin_box).toEqual(viaEngine.containers.tin_box)
  })
})

describe('handled, pass and awardEvent', () => {
  it('handled returns a handled hook result', () => {
    const state = startState(engine)
    const result: HookResult = handled(state, ['Done.'])
    expect(result).toEqual({ state, output: ['Done.'], handled: true })
  })

  it('pass returns an unhandled result with empty output by default', () => {
    const state = startState(engine)
    expect(pass(state)).toEqual({ state, output: [], handled: false })
  })

  it('pass carries optional output', () => {
    const state = startState(engine)
    expect(pass(state, ['A draught.'])).toEqual({ state, output: ['A draught.'], handled: false })
  })

  it('awardEvent adds points once, and the helpers module re-exports it', async () => {
    const helpersModule = await import('../helpers.ts')
    expect(helpersModule.awardEvent).toBe(awardEvent)
    const state = deepFreeze(startState(engine))
    const first = awardEvent(state, sliceWorld, 'first_light')
    expect(first.state.score).toBe(state.score + 5)
    expect(first.state.awarded).toContain('first_light')
    const second = awardEvent(first.state, sliceWorld, 'first_light')
    expect(second.state.score).toBe(first.state.score)
  })
})

describe('lightGuard', () => {
  const DEFAULT_TEXT = "It's black as pitch beyond. You'd want a light before going on."

  it('builds an exit with the given destination, carriesLitLight and the default blocked text', () => {
    const exit = lightGuard('vault')
    expect(exit.to).toBe('vault')
    expect(exit.when).toBe(carriesLitLight)
    expect(exit.blocked).toBe(DEFAULT_TEXT)
  })

  it('uses a custom blocked message when given', () => {
    expect(lightGuard('vault', 'Too dark.').blocked).toBe('Too dark.')
  })

  const guardedWorld: WorldDef = {
    id: 'guarded',
    version: 1,
    title: 'Guarded',
    intro: ['GUARDED'],
    start: 'hall',
    treasureRoom: 'hall',
    scoreEvents: [],
    isWon: () => false,
    ending: ['The end.'],
    rooms: {
      hall: {
        id: 'hall',
        name: 'Hall',
        description: 'A plain stone hall.',
        exits: { north: lightGuard('vault'), east: lightGuard('annex', 'A heavy curtain of dark hangs there.') },
      },
      vault: { id: 'vault', name: 'Vault', description: 'A silent vault.', exits: { south: 'hall' } },
      annex: { id: 'annex', name: 'Annex', description: 'A tiny annex.', exits: { west: 'hall' } },
    },
    items: {
      torch: {
        id: 'torch',
        name: 'a pitch torch',
        nouns: ['torch'],
        adjectives: ['pitch'],
        description: 'A torch.',
        location: 'hall',
        portable: true,
        light: { fuel: 50 },
      },
    },
  }

  function guardedEngine(): Engine {
    return createEngine(guardedWorld)
  }

  it('blocks with the default text when not carrying a lit light', () => {
    const guarded = guardedEngine()
    const state = guarded.start(1).state
    const result = guarded.step(state, 'north')
    expect(result.state.location).toBe('hall')
    expect(result.output.join('\n')).toContain(DEFAULT_TEXT)
  })

  it('blocks with the custom text', () => {
    const guarded = guardedEngine()
    const result = guarded.step(guarded.start(1).state, 'east')
    expect(result.state.location).toBe('hall')
    expect(result.output.join('\n')).toContain('A heavy curtain of dark hangs there.')
  })

  it('still blocks when the torch is carried but not lit', () => {
    const guarded = guardedEngine()
    const state = play(guarded, guarded.start(1).state, ['take torch']).state
    const result = guarded.step(state, 'north')
    expect(result.state.location).toBe('hall')
    expect(result.output.join('\n')).toContain(DEFAULT_TEXT)
  })

  it('allows the move when carrying a lit light', () => {
    const guarded = guardedEngine()
    const state = play(guarded, guarded.start(1).state, ['take torch', 'light torch']).state
    const result = guarded.step(state, 'north')
    expect(result.state.location).toBe('vault')
    expect(result.output.join('\n')).not.toContain(DEFAULT_TEXT)
  })

  it('blocks when the lit torch has been dropped in the hall', () => {
    const guarded = guardedEngine()
    const state = play(guarded, guarded.start(1).state, ['take torch', 'light torch', 'drop torch']).state
    const result = guarded.step(state, 'north')
    expect(result.state.location).toBe('hall')
    expect(includes(result.output, "black as pitch")).toBe(true)
  })
})
