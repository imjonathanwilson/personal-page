import { describe, expect, it } from 'vitest'
import { createEngine } from '../index.ts'
import { sliceWorld } from '../worlds/slice/index.ts'
import type { GameState } from '../types.ts'
import { WALKTHROUGH_COMMANDS, clone, includes, newEngine, play, playFromStart, shedState, startState } from './helpers.ts'

describe('start', () => {
  it('prints the intro and first room, at turn 0 with score 0', () => {
    const engine = newEngine()
    const result = engine.start(1)
    expect(includes(result.output, sliceWorld.intro[0])).toBe(true)
    expect(includes(result.output, sliceWorld.rooms.trailhead.name)).toBe(true)
    expect(result.state.location).toBe('trailhead')
    expect(result.state.turns).toBe(0)
    expect(result.state.score).toBe(0)
    expect(result.state.ended).toBeNull()
    expect(result.state.worldId).toBe('slice')
    expect(result.state.worldVersion).toBe(1)
  })

  it('puts every item at its defined location', () => {
    const state = startState()
    for (const [id, def] of Object.entries(sliceWorld.items)) {
      expect(state.items[id]).toBe(def.location)
    }
  })

  it('sets rng to seed >>> 0', () => {
    const engine = newEngine()
    expect(engine.start(7).state.rng).toBe(7)
    expect(engine.start(-1).state.rng).toBe(4294967295)
    expect(engine.start(2 ** 32 + 5).state.rng).toBe(5)
  })

  it('maxScore is 15', () => {
    expect(newEngine().maxScore()).toBe(15)
  })
})

describe('world definition', () => {
  it('has the expected identity and rooms', () => {
    expect(sliceWorld.id).toBe('slice')
    expect(sliceWorld.version).toBe(1)
    expect(sliceWorld.title).toBe('Lanternfall: Slice')
    expect(sliceWorld.start).toBe('trailhead')
    expect(sliceWorld.treasureRoom).toBe('shed')
    expect(Object.keys(sliceWorld.rooms).sort()).toEqual(['cave_mouth', 'gallery', 'grotto', 'shed', 'trailhead'])
    expect(sliceWorld.rooms.gallery.dark).toBe(true)
    expect(sliceWorld.rooms.grotto.dark).toBe(true)
    expect(sliceWorld.rooms.shed.dark).toBeFalsy()
  })
})

describe('meta verbs and turn counting', () => {
  it.each(['score', 'help', 'save', 'brief', 'verbose'])('"%s" does not advance turns', (command) => {
    const { engine, state } = shedState()
    const after = engine.step(state, command)
    expect(after.state.turns).toBe(state.turns)
  })

  it.each(['look', 'take lantern', 'wait', 'inventory', 'examine lantern', 'w'])('"%s" advances turns by 1', (command) => {
    const { engine, state } = shedState()
    const after = engine.step(state, command)
    expect(after.state.turns).toBe(state.turns + 1)
  })

  it('shed move counts as a turn', () => {
    const { state } = shedState()
    expect(state.turns).toBe(1)
  })
})

describe('score command', () => {
  it('prints score, maximum and turn count', () => {
    const { engine, state } = shedState()
    const result = engine.step(state, 'score')
    expect(includes(result.output, 'You have scored 0 out of 15')).toBe(true)
    expect(includes(result.output, String(state.turns))).toBe(true)
  })
})

describe('effects', () => {
  it('save emits a save effect and "Saved"', () => {
    const { engine, state } = shedState()
    const result = engine.step(state, 'save')
    expect(includes(result.output, 'saved')).toBe(true)
    expect(result.effects).toHaveLength(1)
    const effect = result.effects[0]
    expect(effect.kind).toBe('save')
    if (effect.kind === 'save') expect(effect.data).toBe(engine.save(state))
  })

  it('restore emits a restore effect', () => {
    const { engine, state } = shedState()
    const result = engine.step(state, 'restore')
    expect(result.effects).toEqual([{ kind: 'restore' }])
    expect(result.state.turns).toBe(state.turns)
  })

  it('restart emits a restart effect', () => {
    const { engine, state } = shedState()
    const result = engine.step(state, 'restart')
    expect(result.effects).toEqual([{ kind: 'restart' }])
    expect(result.state.turns).toBe(state.turns)
  })

  it('quit ends the game with a quit effect', () => {
    const { engine, state } = shedState()
    const result = engine.step(state, 'quit')
    expect(result.state.ended).toBe('quit')
    expect(result.effects).toEqual([{ kind: 'quit' }])
    expect(result.state.turns).toBe(state.turns)
  })

  it('ordinary commands emit no effects', () => {
    const { engine, state } = shedState()
    expect(engine.step(state, 'look').effects).toEqual([])
  })
})

describe('items', () => {
  it('take and drop move items and give feedback', () => {
    const { engine, state } = shedState()
    const taken = engine.step(state, 'take lantern')
    expect(taken.state.items.lantern).toBe('inventory')
    expect(taken.output.length).toBeGreaterThan(0)
    const dropped = engine.step(taken.state, 'drop lantern')
    expect(dropped.state.items.lantern).toBe('shed')
  })

  it('inventory lists carried items', () => {
    const { engine, state } = shedState()
    const held = engine.step(state, 'take lantern').state
    expect(includes(engine.step(held, 'inventory').output, 'lantern')).toBe(true)
  })

  it('examine prints the item description', () => {
    const { engine, state } = shedState()
    const result = engine.step(state, 'examine lantern')
    expect(includes(result.output, 'lantern')).toBe(true)
  })

  it('look at the shed lists items there', () => {
    const { engine, state } = shedState()
    const result = engine.step(state, 'look')
    expect(includes(result.output, sliceWorld.rooms.shed.name)).toBe(true)
  })

  it('locked box cannot be opened; unlocking then opening reveals the note', () => {
    const { engine, state } = shedState()
    const attempt = engine.step(state, 'open box')
    expect(includes(attempt.output, "you can't see")).toBe(false)
    expect(engine.step(attempt.state, 'take note').state.items.ranger_note).toBe('in:tin_box')

    const opened = play(engine, state, ['take brass key', 'unlock box with brass key', 'open box']).state
    const note = engine.step(opened, 'take note')
    expect(note.state.items.ranger_note).toBe('inventory')
  })

  it('opening the box mentions its contents or lets the note be examined', () => {
    const { engine, state } = shedState()
    const opened = play(engine, state, ['take brass key', 'unlock box with brass key', 'open box']).state
    expect(includes(engine.step(opened, 'examine note').output, "you can't see")).toBe(false)
  })

  it('read note prints its text', () => {
    const { engine, state } = shedState()
    const held = play(engine, state, ['take brass key', 'unlock box with brass key', 'open box', 'take note']).state
    const result = engine.step(held, 'read note')
    expect(result.output.join('\n').trim().length).toBeGreaterThan(0)
    expect(includes(result.output, "you can't see")).toBe(false)
    expect(includes(result.output, "don't know the word")).toBe(false)
  })

  it('a closed box can be closed again and the note is then out of scope', () => {
    const { engine, state } = shedState()
    const opened = play(engine, state, ['take brass key', 'unlock box with brass key', 'open box']).state
    const closed = engine.step(opened, 'close box')
    expect(includes(engine.step(closed.state, 'take note').output, "you can't see")).toBe(true)
  })
})

describe('darkness', () => {
  function toGalleryWithoutLight() {
    const engine = newEngine()
    return { engine, ...play(engine, startState(engine), ['n', 'd']) }
  }

  it('entering the gallery without light shows pitch dark', () => {
    const { results, state } = toGalleryWithoutLight()
    expect(state.location).toBe('gallery')
    expect(includes(results[1].output, 'pitch dark')).toBe(true)
  })

  it('looking in the dark shows pitch dark', () => {
    const { engine, state } = toGalleryWithoutLight()
    expect(includes(engine.step(state, 'look').output, 'pitch dark')).toBe(true)
  })

  it('items in a dark room are not in scope without light', () => {
    const { engine, state } = toGalleryWithoutLight()
    const withKey: GameState = { ...clone(state), items: { ...clone(state).items, brass_key: 'gallery' } }
    const result = engine.step(withKey, 'take brass key')
    expect(includes(result.output, "you can't see")).toBe(true)
    expect(result.state.items.brass_key).toBe('gallery')
    expect(result.state.turns).toBe(withKey.turns)
  })

  it('inventory items stay in scope in the dark', () => {
    const { engine, state } = toGalleryWithoutLight()
    const carrying: GameState = { ...clone(state), items: { ...clone(state).items, brass_key: 'inventory' } }
    const result = engine.step(carrying, 'examine brass key')
    expect(includes(result.output, "you can't see")).toBe(false)
  })

  it('a lit lantern makes the dark room visible', () => {
    const engine = newEngine()
    const lit = play(engine, startState(engine), ['e', 'take lantern', 'light lantern', 'w', 'n', 'd'])
    expect(lit.state.location).toBe('gallery')
    expect(includes(lit.outputs[5], 'pitch dark')).toBe(false)
    expect(includes(lit.outputs[5], sliceWorld.rooms.gallery.name)).toBe(true)
  })

  it('items in the grotto are in scope only with light', () => {
    const engine = newEngine()
    const base = startState(engine)
    const dark: GameState = { ...clone(base), location: 'grotto' }
    expect(includes(engine.step(dark, 'take geode').output, "you can't see")).toBe(true)

    const lit: GameState = {
      ...clone(base),
      location: 'grotto',
      lit: ['lantern'],
      fuel: { lantern: 30 },
      items: { ...clone(base).items, lantern: 'inventory' },
    }
    const result = engine.step(lit, 'take geode')
    expect(result.state.items.geode).toBe('inventory')
  })

  it('moving out of the dark either falls to death or moves normally', () => {
    let died = 0
    let moved = 0
    for (let seed = 1; seed <= 30; seed += 1) {
      const engine = newEngine()
      const { state } = play(engine, startState(engine, seed), ['n', 'd'])
      const result = engine.step(state, 'u')
      if (result.state.ended === 'died') {
        died += 1
        expect(includes(result.output, 'you fall')).toBe(true)
      } else {
        moved += 1
        expect(result.state.ended).toBeNull()
        expect(result.state.location).toBe('cave_mouth')
      }
    }
    expect(died).toBeGreaterThan(0)
    expect(moved).toBeGreaterThan(0)
  })

  it('moving out of the dark with a lit lantern is always safe', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const engine = newEngine()
      const commands = ['e', 'take lantern', 'light lantern', 'w', 'n', 'd', 'u']
      const { state } = play(engine, startState(engine, seed), commands)
      expect(state.ended).toBeNull()
      expect(state.location).toBe('cave_mouth')
    }
  })
})

describe('lantern', () => {
  function litLantern() {
    const { engine, state } = shedState()
    const lit = play(engine, state, ['take lantern', 'light lantern']).state
    return { engine, state: lit }
  }

  it('lighting adds it to lit', () => {
    const { state } = litLantern()
    expect(state.lit).toContain('lantern')
  })

  it('fuel decreases by one per turn while lit', () => {
    const { engine, state } = litLantern()
    const before = state.fuel.lantern
    expect(before).toBeGreaterThan(0)
    const after = engine.step(state, 'wait').state
    expect(after.fuel.lantern).toBe(before - 1)
    const again = engine.step(after, 'look').state
    expect(again.fuel.lantern).toBe(before - 2)
  })

  it('fuel does not change when the command does not advance turns', () => {
    const { engine, state } = litLantern()
    expect(engine.step(state, 'score').state.fuel.lantern).toBe(state.fuel.lantern)
  })

  it('an unlit lantern keeps its fuel', () => {
    const { engine, state } = shedState()
    const held = engine.step(state, 'take lantern').state
    const after = engine.step(held, 'wait').state
    expect(after.fuel.lantern).toBe(held.fuel.lantern)
  })

  it('warns when growing dim, then flickers and dies', () => {
    const { engine, state } = litLantern()
    let current = state
    let dimAt = -1
    let diedAt = -1
    for (let index = 0; index < 80 && diedAt < 0; index += 1) {
      const result = engine.step(current, 'wait')
      current = result.state
      if (includes(result.output, 'growing dim')) {
        dimAt = dimAt < 0 ? index : dimAt
        expect(current.fuel.lantern).toBe(10)
      }
      if (includes(result.output, 'flickers and dies')) {
        diedAt = index
        expect(current.fuel.lantern).toBe(0)
      }
    }
    expect(dimAt).toBeGreaterThanOrEqual(0)
    expect(diedAt).toBeGreaterThan(dimAt)
    expect(current.lit).not.toContain('lantern')
  })

  it('extinguish removes it from lit', () => {
    const { engine, state } = litLantern()
    expect(engine.step(state, 'extinguish lantern').state.lit).not.toContain('lantern')
  })

  it('a dead lantern leaves a dark room dark', () => {
    const { engine, state } = litLantern()
    let current = state
    for (let index = 0; index < 60; index += 1) current = engine.step(current, 'wait').state
    expect(current.lit).not.toContain('lantern')
    const dark = play(engine, current, ['w', 'n', 'd'])
    expect(includes(dark.outputs[2], 'pitch dark')).toBe(true)
  })
})

describe('scoring', () => {
  it('lighting a lamp the first time awards 5, only once', () => {
    const { engine, state } = shedState()
    const first = play(engine, state, ['take lantern', 'light lantern']).state
    expect(first.score).toBe(5)
    const again = play(engine, first, ['extinguish lantern', 'light lantern']).state
    expect(again.score).toBe(5)
    expect(again.awarded.filter((id) => id === 'first_light')).toHaveLength(1)
  })

  it('treasure is awarded when left in the treasure room, once', () => {
    const { engine } = shedState()
    const result = playFromStart(WALKTHROUGH_COMMANDS)
    expect(result.state.score).toBe(15)
    expect(result.state.awarded.filter((id) => id === 'treasure:geode')).toHaveLength(1)
    expect(engine.maxScore()).toBe(15)
  })

  it('treasure in the treasure room does not score again on later turns', () => {
    const engine = createEngine({ ...sliceWorld, isWon: () => false })
    const base = startState(engine)
    const placed: GameState = { ...clone(base), location: 'shed', items: { ...clone(base).items, geode: 'shed' } }
    const first = engine.step(placed, 'wait')
    expect(first.state.ended).toBeNull()
    expect(first.state.score).toBe(10)
    const later = play(engine, first.state, ['wait', 'wait', 'look', 'wait'])
    expect(later.state.ended).toBeNull()
    expect(later.state.score).toBe(10)
    expect(later.state.awarded.filter((id) => id === 'treasure:geode')).toHaveLength(1)
    for (const output of later.outputs) expect(includes(output, 'score has gone up')).toBe(false)
  })

  it('wait does not mutate its input state', () => {
    const engine = newEngine()
    const before = startState(engine)
    const snapshot = clone(before)
    const result = engine.step(before, 'wait')
    expect(before).toEqual(snapshot)
    expect(result.state).not.toBe(before)
    expect(result.state.turns).toBe(before.turns + 1)
    expect(() => play(engine, before, ['wait', 'wait', 'wait'], { freeze: true })).not.toThrow()
  })

  it('carrying a treasure does not score it', () => {
    const engine = newEngine()
    const base = startState(engine)
    const carrying: GameState = { ...clone(base), location: 'shed', items: { ...clone(base).items, geode: 'inventory' } }
    const after = engine.step(carrying, 'wait').state
    expect(after.score).toBe(0)
    expect(after.awarded).not.toContain('treasure:geode')
  })

  it('score command reflects earned points', () => {
    const { engine, state } = shedState()
    const lit = play(engine, state, ['take lantern', 'light lantern']).state
    expect(includes(engine.step(lit, 'score').output, 'You have scored 5 out of 15')).toBe(true)
  })
})

describe('winning and the ended game', () => {
  const won = () => playFromStart(WALKTHROUGH_COMMANDS)

  it('dropping the geode in the shed wins', () => {
    const { state, outputs } = won()
    expect(state.ended).toBe('won')
    const last = outputs[outputs.length - 1]
    for (const line of sliceWorld.ending) expect(includes(last, line)).toBe(true)
    expect(includes(last, 'You have scored 15 out of 15')).toBe(true)
  })

  it('does not win before the geode is in the shed', () => {
    const { state } = playFromStart(WALKTHROUGH_COMMANDS.slice(0, -1))
    expect(state.ended).toBeNull()
  })

  it('after winning, movement prints "The game is over" and changes nothing', () => {
    const { engine, state } = won()
    const result = engine.step(state, 'n')
    expect(includes(result.output, 'the game is over')).toBe(true)
    expect(result.state.turns).toBe(state.turns)
    expect(result.state.location).toBe(state.location)
    expect(result.state.ended).toBe('won')
  })

  it('after winning, score, help, restart, restore and quit are still accepted', () => {
    const { engine, state } = won()
    expect(includes(engine.step(state, 'score').output, 'you have scored 15 out of 15')).toBe(true)
    expect(includes(engine.step(state, 'score').output, 'the game is over')).toBe(false)
    expect(includes(engine.step(state, 'help').output, 'the game is over')).toBe(false)
    expect(engine.step(state, 'restart').effects).toEqual([{ kind: 'restart' }])
    expect(engine.step(state, 'restore').effects).toEqual([{ kind: 'restore' }])
    expect(engine.step(state, 'quit').effects).toEqual([{ kind: 'quit' }])
  })

  it('after quitting, ordinary commands print "The game is over"', () => {
    const { engine, state } = shedState()
    const quit = engine.step(state, 'quit').state
    const result = engine.step(quit, 'take lantern')
    expect(includes(result.output, 'the game is over')).toBe(true)
    expect(result.state.items.lantern).toBe('shed')
    expect(result.state.turns).toBe(quit.turns)
  })

  it('after dying, ordinary commands print "The game is over"', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const engine = newEngine()
      const { state } = play(engine, startState(engine, seed), ['n', 'd'])
      const result = engine.step(state, 'u')
      if (result.state.ended !== 'died') continue
      const after = engine.step(result.state, 'look')
      expect(includes(after.output, 'the game is over')).toBe(true)
      expect(after.state.turns).toBe(result.state.turns)
      return
    }
    throw new Error('no seed in 1..30 produced a fall')
  })
})

describe('state fields', () => {
  it('a new game starts with empty containers, moved, flags, pending and lastCommand, and verbose false', () => {
    const state = startState()
    expect(state.containers).toEqual({})
    expect(state.moved).toEqual([])
    expect(state.verbose).toBe(false)
    expect(state.flags).toEqual({})
    expect(state.pending).toBeNull()
    expect(state.lastCommand).toBeNull()
  })

  it('open, unlock and close update state.containers; a locked box stays closed', () => {
    const { engine, state } = shedState()
    expect(engine.step(state, 'open box').state.containers.tin_box?.open ?? false).toBe(false)
    const held = play(engine, state, ['take brass key']).state
    const unlocked = engine.step(held, 'unlock box with brass key').state
    expect(unlocked.containers.tin_box.locked).toBe(false)
    const opened = engine.step(unlocked, 'open box').state
    expect(opened.containers.tin_box.open).toBe(true)
    expect(opened.containers.tin_box.locked).toBe(false)
    const closed = engine.step(opened, 'close box').state
    expect(closed.containers.tin_box.open).toBe(false)
  })

  it('take lantern records it in state.moved once, and initialText is not shown after it has been moved', () => {
    const { engine, state } = shedState()
    expect(state.moved).not.toContain('lantern')
    const taken = engine.step(state, 'take lantern').state
    expect(taken.moved).toContain('lantern')
    const dropped = engine.step(taken, 'drop lantern')
    expect(dropped.state.moved.filter((id) => id === 'lantern')).toHaveLength(1)
    expect(includes(engine.step(dropped.state, 'look').output, 'hangs from a nail')).toBe(false)
  })

  it('verbose and brief toggle state.verbose without a turn, and verbose shows full descriptions on revisit', () => {
    const { engine, state } = shedState()
    const brief = engine.step(engine.step(state, 'w').state, 'e')
    expect(includes(brief.output, 'rain has worked its way')).toBe(false)
    const verbose = engine.step(state, 'verbose')
    expect(verbose.state.verbose).toBe(true)
    expect(verbose.state.turns).toBe(state.turns)
    const revisit = engine.step(engine.step(verbose.state, 'w').state, 'e')
    expect(includes(revisit.output, 'rain has worked its way')).toBe(true)
    expect(engine.step(verbose.state, 'brief').state.verbose).toBe(false)
  })

  it('first visit to a room is based on state.visited', () => {
    const { engine, state } = shedState()
    expect(state.visited).toContain('shed')
    const revisit = play(engine, state, ['w', 'e'])
    expect(includes(revisit.outputs[1], 'rain has worked its way')).toBe(false)
    const north = engine.step(engine.step(state, 'w').state, 'n')
    expect(includes(north.output, 'daylight reaches')).toBe(true)
    expect(north.state.visited).toContain('cave_mouth')
  })
})

describe('again', () => {
  it('repeats the last command', () => {
    const { engine, state: shed } = shedState()
    const state = play(engine, shed, ['take lantern', 'drop lantern']).state
    const result = engine.step(state, 'again')
    expect(result.state.items.lantern).toBe('shed')
    const taken = engine.step(engine.step(state, 'take lantern').state, 'g')
    expect(taken.state.turns).toBe(state.turns + 2)
  })

  it('repeats the earlier good command after an unparsed input', () => {
    const { engine, state } = shedState()
    const moved = engine.step(state, 'wait').state
    const garbled = engine.step(moved, 'xyzzy').state
    expect(garbled.lastCommand).toBe('wait')
    expect(engine.step(garbled, 'again').state.turns).toBe(moved.turns + 1)
  })

  it('is not overwritten by meta commands', () => {
    const { engine, state: shed } = shedState()
    const state = engine.step(shed, 'wait').state
    const after = play(engine, state, ['score', 'verbose', 'save', 'restart']).state
    expect(after.lastCommand).toBe('wait')
  })

  it('with nothing to repeat prints a message and costs no turn', () => {
    const engine = newEngine()
    const result = engine.step(startState(engine), 'again')
    expect(result.output).toHaveLength(1)
    expect(result.state.turns).toBe(0)
    expect(result.state.lastCommand).toBeNull()
  })

  it('does not repeat an answered clarification as a question', () => {
    const { engine, state } = shedState()
    const asked = engine.step(state, 'take key')
    const answered = engine.step(asked.state, 'iron')
    expect(answered.state.lastCommand).toContain('iron')
    expect(engine.step(answered.state, 'again').state.pending).toBeNull()
  })
})
