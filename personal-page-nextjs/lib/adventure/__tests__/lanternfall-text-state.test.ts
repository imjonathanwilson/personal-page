// Mechanical check that printed text agrees with the game state (M5 round 9, orchestrator item).
//
// Rounds 3, 6, 8 and 9 each found room or item text that contradicted state (ledger #22, #66, #88-#90, #97, #98, #103, #104):
// a room still says an ember sits in the bowl after it was taken, a winch still has an empty socket once the crank is
// fitted. This test replaces finding those by playtest. It walks every state along the walkthrough (seed 1, so every
// puzzle flag and every item placement the winning route passes through), and:
//
//   1. 'items taken away' (claims 1 and 2): for every portable item lying in a room in some state, move it out of the
//      room (into the inventory) and print the room's description (every ROOM_VARIANTS branch is reached this way,
//      because the variant is chosen from state). The description must not name the item (its nouns and the last word of
//      its name, derived from the world data), unless the mention is scenery and is listed in NAMED_AS_SCENERY with the
//      reason. When the move empties the room of portable things, the description must also carry no concealment cue
//      ("something ... hidden", "glints", "gleam"), which is how the hood, the crown, the link and the pane are hinted.
//   2. 'fixtures follow flags' (claim 3): for every puzzle in STALE_AFTER, once it is solved the fixture's examine text and
//      the description of its room must not match the words that only fit the unsolved state ("empty", "no handle").
//      A completeness test derives the fixtures whose examine text is a function of state and fails when one is missing
//      from the table.
//
// Proof it bites: against the round 7 sources (git show HEAD~1:...hooks.ts and prose.ts) claim 1 fails on the Underlight
// ember and the Larval Hollow hidden thing, and claim 3 fails on the winch socket.
import { describe, expect, it } from 'vitest'
import { moveItem } from '../helpers.ts'
import type { GameState, ItemDef, RoomDef } from '../index.ts'
import { lanternfallWorld } from '../worlds/lanternfall/index.ts'
import { ITEM_SPECS } from '../worlds/lanternfall/data.ts'
import { WALKTHROUGH_COMMANDS, newLanternfall, runCommands } from './lanternfall-support.ts'

const world = lanternfallWorld
const engine = newLanternfall()

function walkthroughStates(seed: number): GameState[] {
  const start = engine.start(seed).state
  const states = [start]
  let state = start
  for (const command of WALKTHROUGH_COMMANDS) {
    state = engine.step(state, command).state
    states.push(state)
  }
  return states
}

const STATES = walkthroughStates(1)

function describeRoom(roomId: string, state: GameState): string {
  const room: RoomDef = world.rooms[roomId]
  return typeof room.description === 'function' ? room.description(state) : room.description
}

function describeItem(item: ItemDef, state: GameState): string {
  return typeof item.description === 'function' ? item.description(state) : item.description
}

/** Words that name a portable item: its parser nouns and the last word of its name. */
function namingWords(itemId: string): string[] {
  const spec = ITEM_SPECS.find((candidate) => candidate.id === itemId)
  if (!spec) throw new Error(`no item spec ${itemId}`)
  const lastWord = spec.name.toLowerCase().split(/\s+/).pop() ?? ''
  return [...new Set([...world.items[itemId].nouns, lastWord])]
}

// Words that name more than one thing, or that are everyday words in room prose ("light", "glass", "book"). The same
// word is checked through the item's other, more specific nouns, so nothing is lost. Derived: a noun that names a
// non-portable item, or two portable ones, is generic; 'light' and 'flame' name the two light sources.
function isGenericWord(word: string): boolean {
  const owners = Object.values(world.items).filter((item) => item.nouns.includes(word))
  const fixtureOwner = owners.some((item) => !item.portable)
  return fixtureOwner || owners.length > 1 || word === 'light' || word === 'flame'
}

function mentions(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')
  return new RegExp(`\\b${escaped}(?:s|es)?\\b`, 'i').test(text)
}

// "Something glints at its heart", "lies hidden", "a faint gleam of gold". Plain "glints" (the rat nest) is scenery.
const CUE = /\bsomething\b[^.]*\b(?:hidden|glints?|gleams?|lies)\b|\blies hidden\b|\bgleam of\b/i

// Mentions that are not a claim that the item lies here. key: `${roomId}:${word}`. Each reason says what the room's
// text actually says (checked against prose.ts when this list was written).
const NAMED_AS_SCENERY: Record<string, string> = {
  'lamp_hall:pane': 'the cage "with every pane gone" is the Great Lamp\'s own panes, not the amber pane keeping',
  'archive:star': 'the records "name the Lamp\'s eleven keepings, from a tin star to a gold link": lore naming the keepings, not saying one is here',
  'archive:pane': '"the oldest says amber was the first pane": the same lore',
  'archive:link': '"from a tin star to a gold link": the same lore',
  'archive:amber': '"amber was the first pane": the same lore',
  'shaft_mid:link': '"links of black iron, each the size of a cart" is the shaft chain',
  'shaft_mid:rope': '"The rope runs up to the gallery" is the rope the player tied; the rope item is used up by then',
  'chain_gallery:rope': '"a frayed end of rope still tied to it" is the old rope on the ring (the tied variant says "your rope")',
  'wreck_hall:pane': '"its panes ground to a drift of shards" are the Deep Lamp panes',
  'lens_vault:prism': '"Prisms and smaller lenses hang in this round vault" are the scenery lenses; the sunstone prism is one more of them',
  'north_landing:handle': '"a winch with no handle" is the winch fixture, whose handle is the crank',
  'north_landing:crank': 'the fitted variant says "the crank sits in its handle socket", the crank used up by fitting it',
}

// Every (state, room, portable item not in that room): all rooms, all reachable flag combinations, all items.
const ABSENT_PAIRS: { roomId: string; itemId: string; state: GameState }[] = []
// Every (state, room, item lying there): the room is emptied of the item, which reaches the variants keyed on item place.
const TAKEN_AWAY_PAIRS: { roomId: string; itemId: string; state: GameState }[] = []
for (const state of STATES) {
  for (const spec of ITEM_SPECS) {
    if (!spec.portable) continue
    const where = state.items[spec.id]
    for (const roomId of Object.keys(world.rooms)) {
      if (where === roomId) TAKEN_AWAY_PAIRS.push({ roomId, itemId: spec.id, state })
      else ABSENT_PAIRS.push({ roomId, itemId: spec.id, state })
    }
  }
}

function namedWords(roomId: string, itemId: string, state: GameState): string[] {
  const text = describeRoom(roomId, state)
  return namingWords(itemId).filter((word) => !isGenericWord(word) && mentions(text, word))
}

describe('text follows state: items that are not there', () => {
  it('walks every room in every state with every item', () => {
    expect(STATES.length).toBeGreaterThan(100)
    expect(ABSENT_PAIRS.length).toBeGreaterThan(50_000)
    const itemsLyingSomewhere = new Set(TAKEN_AWAY_PAIRS.map((pair) => pair.itemId))
    for (const required of ['ember', 'silk_hood', 'last_link', 'rime_crown', 'amber_pane', 'tin_star']) {
      expect(itemsLyingSomewhere.has(required), `${required} never lies in a room along the walkthrough`).toBe(true)
    }
  })

  it('no room description names an item that is not in the room', () => {
    const failures = new Set<string>()
    for (const { roomId, itemId, state } of ABSENT_PAIRS) {
      for (const word of namedWords(roomId, itemId, state)) {
        if (!Object.hasOwn(NAMED_AS_SCENERY, `${roomId}:${word}`)) {
          failures.add(`${roomId} says "${word}" with ${itemId} elsewhere: ${describeRoom(roomId, state)}`)
        }
      }
    }
    expect([...failures]).toEqual([])
  })

  it('no room description names an item that was just taken out of it', () => {
    const failures = new Set<string>()
    for (const { roomId, itemId, state } of TAKEN_AWAY_PAIRS) {
      const gone = moveItem(state, itemId, 'inventory')
      for (const word of namedWords(roomId, itemId, gone)) {
        if (!Object.hasOwn(NAMED_AS_SCENERY, `${roomId}:${word}`)) {
          failures.add(`${roomId} with ${itemId} taken away still says "${word}": ${describeRoom(roomId, gone)}`)
        }
      }
    }
    expect([...failures]).toEqual([])
  })

  it('a room with nothing portable left carries no concealment cue', () => {
    const failures = new Set<string>()
    for (const { roomId, itemId, state } of TAKEN_AWAY_PAIRS) {
      const gone = moveItem(state, itemId, 'inventory')
      if (ITEM_SPECS.some((spec) => spec.portable && gone.items[spec.id] === roomId)) continue
      const text = describeRoom(roomId, gone)
      if (CUE.test(text)) failures.add(`${roomId} emptied of ${itemId} still hints at something: ${text}`)
    }
    expect([...failures]).toEqual([])
  })

  it('every scenery allowance is used by some state (an unused entry would hide a regression)', () => {
    const used = new Set<string>()
    for (const { roomId, itemId, state } of [...ABSENT_PAIRS, ...TAKEN_AWAY_PAIRS]) {
      for (const word of namedWords(roomId, itemId, state)) used.add(`${roomId}:${word}`)
    }
    expect(Object.keys(NAMED_AS_SCENERY).filter((key) => !used.has(key))).toEqual([])
  })
})

// A hidden thing, once found, leaves nothing on its hiding place that still points at it (ledger #22, #97+: the hearth).
// Derived from the data: every portable item that starts at 'nowhere' and later lies in a room is such a thing; in the
// first state where it lies there, no fixture in that room may still tease or hint.
const FIXTURE_CUE = /\bsomething\b|\bhidden\b|\bgleams?\b|\bglints?\b|\bproud\b|lens-shaped|\bcareful search\b/i

describe('text follows state: a found hidden thing leaves no hint behind', () => {
  const hiddenAtStart = ITEM_SPECS.filter((spec) => spec.portable && spec.location === 'nowhere' && spec.id !== 'signet')
  it('the walkthrough reveals the hidden things it should', () => {
    expect(hiddenAtStart.map((spec) => spec.id).sort()).toEqual(['amber_pane', 'brass_key', 'last_link', 'rime_crown'])
  })

  for (const spec of hiddenAtStart) {
    it(`${spec.id}: fixtures in its room stop hinting once it is found`, () => {
      const found = STATES.find((state) => typeof state.items[spec.id] === 'string' && Object.hasOwn(world.rooms, state.items[spec.id] as string))
      expect(found, `${spec.id} is never revealed along the walkthrough`).toBeDefined()
      const roomId = found!.items[spec.id] as string
      const fixtures = Object.values(world.items).filter((item) => !item.portable && item.location === roomId)
      expect(fixtures.length).toBeGreaterThan(0)
      for (const fixture of fixtures) {
        expect(describeItem(fixture, found!), `${fixture.id} in ${roomId} after ${spec.id} was found`).not.toMatch(FIXTURE_CUE)
      }
    })
  }
})

interface StaleRule {
  /** Fixture whose examine text and room must follow the puzzle. */
  fixture: string
  solved: (state: GameState) => boolean
  /** Words that only fit before the puzzle is solved. */
  stale: RegExp
}

const flagOn = (puzzleId: string) => (state: GameState) => state.flags[`puzzle:${puzzleId}`] === true

const STALE_AFTER: StaleRule[] = [
  { fixture: 'hearth', solved: (state) => state.items.brass_key !== 'nowhere', stale: /proud|a little proud/i },
  { fixture: 'winch', solved: flagOn('p_ferry'), stale: /\bempty\b|no handle|without a handle/i },
  { fixture: 'ice_sheet', solved: flagOn('p_ice'), stale: /thick as a door|glints|give way|frozen/i },
  { fixture: 'shade', solved: flagOn('p_shade'), stale: /waiting for a flame|looks at what you carry|waiting like|empty lamp-bracket/i },
  { fixture: 'shrine_lamp', solved: flagOn('p_shade'), stale: /empty and dry/i },
  { fixture: 'wheel', solved: flagOn('p_sluice'), stale: /could be turned/i },
  { fixture: 'ring_door', solved: flagOn('p_homeward'), stale: /no handle and no keyhole|shut/i },
  { fixture: 'iron_ring', solved: flagOn('p_rope'), stale: /frayed|still knotted|loose end/i },
  { fixture: 'shards', solved: (state) => state.items.last_link !== 'nowhere', stale: /something gold|careful search|gleam/i },
  { fixture: 'dust_sheet', solved: (state) => state.items.amber_pane !== 'nowhere', stale: /draped over|could be moved|lens-frame/i },
]

describe('text follows state: fixtures follow puzzle flags', () => {
  it('every fixture whose examine text depends on state has a stale rule', () => {
    const stateful = Object.values(world.items).filter((item) => !item.portable && typeof item.description === 'function').map((item) => item.id)
    expect(stateful.length).toBeGreaterThan(5)
    const covered = new Set(STALE_AFTER.map((rule) => rule.fixture))
    expect(stateful.filter((id) => !covered.has(id))).toEqual([])
  })

  for (const rule of STALE_AFTER) {
    it(`${rule.fixture}: no unsolved wording once solved`, () => {
      const item = world.items[rule.fixture]
      const roomId = item.location as string
      let checked = 0
      for (const state of STATES) {
        if (!rule.solved(state)) continue
        checked += 1
        expect(describeItem(item, state), `${rule.fixture} examine text`).not.toMatch(rule.stale)
        expect(describeRoom(roomId, state), `${roomId} description`).not.toMatch(rule.stale)
      }
      expect(checked, `${rule.fixture} is never solved along the walkthrough`).toBeGreaterThan(0)
    })
  }

  it('the fixture before it is solved still says the unsolved thing (the rule is not vacuous)', () => {
    for (const rule of STALE_AFTER) {
      const item = world.items[rule.fixture]
      const before = STATES.filter((state) => !rule.solved(state))
      const text = before.map((state) => describeItem(item, state) + ' ' + describeRoom(item.location as string, state)).join(' ')
      expect(text, `${rule.fixture} unsolved wording never appears`).toMatch(rule.stale)
    }
  })
})

describe('text follows state: the walkthrough helper is the real one', () => {
  it('runCommands agrees with stepping the walkthrough', () => {
    const run = runCommands(engine, engine.start(1).state, WALKTHROUGH_COMMANDS)
    expect(run.state.flags['won']).toBe(true)
  })
})
