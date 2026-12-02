import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createEngine, moveItem } from '../index.ts'
import type { ExitDef, RoomId } from '../index.ts'
import { lanternfallWorld } from '../worlds/lanternfall/index.ts'
import { ITEM_SPECS, MAX_SCORE, PUZZLE_IDS, ROOM_SPECS, SCORE_EVENTS, START } from '../worlds/lanternfall/data.ts'
import { ENDING, ITEM_TEXT, MESSAGES, ROOM_TEXT, ROOM_VARIANTS } from '../worlds/lanternfall/prose.ts'
import { WALKTHROUGH_COMMANDS, textOf, teleport, withLitLantern } from './lanternfall-support.ts'

const world = lanternfallWorld
const engine = createEngine(world)
const roomIds = ROOM_SPECS.map((spec) => spec.id)
const itemIds = ITEM_SPECS.map((spec) => spec.id)

function exitTarget(exit: RoomId | ExitDef): RoomId {
  return typeof exit === 'string' ? exit : exit.to
}

function normalise(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter((word) => word.length > 0).length
}

describe('lanternfall graph', () => {
  it('world rooms and items match the generated data exactly', () => {
    expect(Object.keys(world.rooms).sort()).toEqual([...roomIds].sort())
    expect(Object.keys(world.items).sort()).toEqual([...itemIds].sort())
    // Counts come from the design source, so adding a scenery item there is not blocked by this test.
    const design = JSON.parse(readFileSync(new URL('../../../../plans/10-text-adventure/world-design.json', import.meta.url), 'utf8'))
    expect(roomIds).toHaveLength(design.rooms.length)
    expect(itemIds).toHaveLength(design.items.length)
    expect(world.start).toBe(START)
  })

  it('every exit targets an existing room', () => {
    for (const room of Object.values(world.rooms)) {
      for (const [direction, exit] of Object.entries(room.exits)) {
        expect(world.rooms[exitTarget(exit as RoomId | ExitDef)], `${room.id} ${direction}`).toBeDefined()
      }
    }
  })

  it('exits in the world match the exits in the data', () => {
    for (const spec of ROOM_SPECS) {
      const actual = Object.fromEntries(
        Object.entries(world.rooms[spec.id].exits).map(([direction, exit]) => [direction, exitTarget(exit as RoomId | ExitDef)]),
      )
      const expected = Object.fromEntries(spec.exits.map((exit) => [exit.direction, exit.to]))
      expect(actual, spec.id).toEqual(expected)
    }
  })

  it('every room is reachable from the start, ignoring conditions', () => {
    const seen = new Set<string>([world.start])
    const queue = [world.start]
    while (queue.length > 0) {
      const current = queue.shift() as string
      for (const exit of Object.values(world.rooms[current].exits)) {
        const target = exitTarget(exit as RoomId | ExitDef)
        if (!seen.has(target)) {
          seen.add(target)
          queue.push(target)
        }
      }
    }
    expect([...roomIds].filter((roomId) => !seen.has(roomId))).toEqual([])
  })

  it('every item location resolves', () => {
    const resolves = (location: string) =>
      location === 'inventory' || location === 'nowhere' ||
      world.rooms[location] !== undefined ||
      (location.startsWith('in:') && world.items[location.slice(3)] !== undefined)
    for (const spec of ITEM_SPECS) expect(resolves(spec.location), `${spec.id} data`).toBe(true)
    for (const item of Object.values(world.items)) expect(resolves(item.location), `${item.id} world`).toBe(true)
  })

  it('maxScore is 150 and equals treasures plus events, with 11 treasures', () => {
    const treasures = Object.values(world.items).filter((item) => item.treasure)
    const treasurePoints = treasures.reduce((sum, item) => sum + (item.treasure?.points ?? 0), 0)
    const eventPoints = world.scoreEvents.reduce((sum, event) => sum + event.points, 0)
    expect(treasures).toHaveLength(11)
    expect(treasurePoints).toBe(112)
    expect(eventPoints).toBe(38)
    expect(world.scoreEvents.map((event) => event.id).sort()).toEqual(SCORE_EVENTS.map((event) => event.id).sort())
    expect(MAX_SCORE).toBe(150)
    expect(engine.maxScore()).toBe(150)
    expect(treasurePoints + eventPoints).toBe(150)
  })
})

describe('lanternfall light guard (behaviour)', () => {
  const darkRooms = new Set(ROOM_SPECS.filter((spec) => spec.dark).map((spec) => spec.id))
  const guarded = ROOM_SPECS.filter((spec) => !spec.dark).flatMap((spec) =>
    spec.exits.filter((exit) => darkRooms.has(exit.to)).map((exit) => ({ from: spec.id, ...exit })),
  )

  it('finds lit to dark exits to test', () => {
    expect(guarded.length).toBeGreaterThan(5)
  })

  for (const exit of guarded) {
    const label = `${exit.from} ${exit.direction} -> ${exit.to}`
    const prepare = () => {
      const start = engine.start(1).state
      const flagged = exit.condition
        ? { ...start, flags: { ...start.flags, [`puzzle:${exit.condition}`]: true } }
        : start
      return teleport(flagged, exit.from)
    }

    it(`${label} refuses while an unlit light with fuel is carried`, () => {
      const before = moveItem(prepare(), 'lantern', 'inventory')
      expect(before.lit).toEqual([])
      const result = engine.step(before, `go ${exit.direction}`)
      expect(result.state.location).toBe(exit.from)
      expect(textOf(result.output)).toContain('black as pitch')
      expect(result.state.turns).toBe(before.turns + 1)
    })

    it(`${label} opens when no usable light can be had on the lit side (amendment 22)`, () => {
      const base = prepare()
      // A dead lantern lying beyond the guard, the candle dead too: nothing to fetch or refill on this side.
      const stripped = { ...moveItem(base, 'lantern', exit.to), fuel: { ...base.fuel, lantern: 0, tallow_candle: 0 } }
      expect(engine.step(stripped, `go ${exit.direction}`).state.location).toBe(exit.to)
    })

    it(`${label} opens with the lit lantern`, () => {
      const before = withLitLantern(prepare())
      const result = engine.step(before, `go ${exit.direction}`)
      expect(result.state.location).toBe(exit.to)
    })
  }
})

describe('lanternfall nouns and adjectives', () => {
  it('every noun and adjective is in normalised form', () => {
    for (const item of Object.values(world.items)) {
      for (const word of [...item.nouns, ...(item.adjectives ?? [])]) {
        expect(word, `${item.id} word`).toBe(normalise(word))
        expect(word.length, `${item.id} empty word`).toBeGreaterThan(0)
      }
    }
    for (const [itemId, entry] of Object.entries(ITEM_TEXT)) {
      for (const word of [...entry.nouns, ...(entry.adjectives ?? [])]) expect(word, `${itemId} prose word`).toBe(normalise(word))
    }
  })

  it('does not answer to "lamp" on the lantern, and reserves it for the lamps', () => {
    expect(world.items.lantern.nouns).not.toContain('lamp')
    expect(world.items.lantern.nouns).toContain('lantern')
    expect(world.items.lantern.adjectives).toContain('storm')
    for (const item of Object.values(world.items)) {
      if (item.nouns.includes('lamp')) expect(['great_lamp', 'shrine_lamp']).toContain(item.id)
    }
  })

  it('items sharing a noun that can be in scope together have distinct adjectives', () => {
    const specById = Object.fromEntries(ITEM_SPECS.map((spec) => [spec.id, spec]))
    const roomOf = (itemId: string): string | null => {
      let location: string = specById[itemId].location
      if (location.startsWith('in:')) location = specById[location.slice(3)]?.location ?? 'nowhere'
      return location === 'nowhere' || location === 'inventory' ? null : location
    }
    const problems: string[] = []
    const items = Object.values(world.items)
    for (let first = 0; first < items.length; first += 1) {
      for (let second = first + 1; second < items.length; second += 1) {
        const left = items[first]
        const right = items[second]
        const shared = left.nouns.filter((noun) => right.nouns.includes(noun))
        if (shared.length === 0) continue
        const leftRoom = roomOf(left.id)
        const rightRoom = roomOf(right.id)
        const together =
          specById[left.id].portable || specById[right.id].portable || leftRoom === null || rightRoom === null || leftRoom === rightRoom
        if (!together) continue
        const leftAdjectives = [...(left.adjectives ?? [])].sort().join(',')
        const rightAdjectives = [...(right.adjectives ?? [])].sort().join(',')
        if (leftAdjectives === '' || rightAdjectives === '' || leftAdjectives === rightAdjectives) {
          problems.push(`${left.id} / ${right.id} share ${shared.join(',')} with adjectives [${leftAdjectives}] vs [${rightAdjectives}]`)
        }
      }
    }
    expect(problems).toEqual([])
  })

  it('"ring great bell" resolves in the bell vault without asking which bell', () => {
    const inVault = withLitLantern(teleport(engine.start(1).state, 'bell_vault'))
    for (const phrase of ['ring great bell', 'ring middle bell', 'ring small bell']) {
      expect(textOf(engine.step(inVault, phrase).output), phrase).not.toContain('which do you mean')
    }
  })
})

describe('lanternfall prose lint', () => {
  const BANNED = ['xyzzy', 'plugh', 'plover', 'twisty little passages', 'colossal cave']

  it('every room has a description of at most 60 words', () => {
    for (const roomId of roomIds) {
      const entry = ROOM_TEXT[roomId]
      expect(entry, `${roomId} text`).toBeDefined()
      expect(wordCount(entry.description), `${roomId} words`).toBeLessThanOrEqual(60)
      expect(entry.description.length, `${roomId} empty`).toBeGreaterThan(0)
      if (entry.brief !== undefined) expect(entry.brief.length).toBeGreaterThan(0)
    }
    expect(Object.keys(ROOM_TEXT).sort()).toEqual([...roomIds].sort())
  })

  it('every room variant is at most 60 words, has the six hall states, and names real rooms', () => {
    expect(Object.keys(ROOM_VARIANTS.lamp_hall).sort()).toEqual(['all', 'few', 'kindled', 'many', 'nearly', 'none'])
    expect(Object.keys(ROOM_VARIANTS.hollow).sort()).toEqual(['empty', 'moths', 'mothsBare'])
    expect(Object.keys(ROOM_VARIANTS.underlight).sort()).toEqual(['bare', 'ember'])
    for (const [roomId, variants] of Object.entries(ROOM_VARIANTS)) {
      expect(world.rooms[roomId], `${roomId} variant room`).toBeDefined()
      for (const [name, value] of Object.entries(variants)) {
        expect(wordCount(value), `${roomId}.${name} words`).toBeLessThanOrEqual(60)
        expect(value.length).toBeGreaterThan(0)
      }
    }
  })

  it('every item has text with nouns and a description', () => {
    expect(Object.keys(ITEM_TEXT).sort()).toEqual([...itemIds].sort())
    for (const itemId of itemIds) {
      expect(ITEM_TEXT[itemId].nouns.length, `${itemId} nouns`).toBeGreaterThan(0)
      expect(ITEM_TEXT[itemId].description.length, `${itemId} description`).toBeGreaterThan(0)
    }
  })

  it('has every required message key as a non-empty string', () => {
    const required = [
      'respawn1', 'respawn2', 'vatFill', 'vatNoLantern', 'searchHearth', 'crankFit', 'crankNeedsWinch', 'ferryRide',
      'bellGreat', 'bellMiddle', 'bellSmall', 'bellsSolved', 'bellsWrongOrder', 'sheetMoved', 'mirrorFacing', 'eyeOpens',
      'mothsLeave', 'mothsReturn', 'hoodCovered', 'hoodFree', 'iceMelts', 'iceNeedsFlame', 'wheelTurns', 'wheelDone',
      'homewardOpens', 'homewardElsewhere', 'ropeTied', 'ropeNeedsRing', 'ropeAlreadyTied', 'shadeGiftLit', 'shadeUnlit',
      'shadeDeclinesCandle', 'shardsSearched', 'kindleMissing', 'kindleWin', 'flameNeedsAir', 'ratSteals', 'ratFlavour1',
      'ratFlavour2', 'ratFlavour3', 'ratFlavour4', 'mothFlutter1', 'mothFlutter2', 'mothFlutter3', 'mothFlutter4',
      'founderNoFlame', 'nothingToFill', 'lanternLowVat',
    ]
    const messages = MESSAGES as Record<string, unknown>
    for (const key of required) {
      expect(typeof messages[key], key).toBe('string')
      expect((messages[key] as string).length, key).toBeGreaterThan(0)
    }
    expect(MESSAGES.searchHearth).toContain('THE LIGHT GOES HOMEWARD, HEARTH TO HEARTH')
    expect(MESSAGES.mirrorFacing).toContain('{facing}')
    expect(MESSAGES.kindleMissing).toContain('{count}')
    expect(MESSAGES.ratSteals).toContain('{item}')
    expect(MESSAGES.ratSteals).toContain('{room}')
    expect(ENDING.length).toBeGreaterThanOrEqual(3)
    expect(ENDING.length).toBeLessThanOrEqual(5)
  })

  it('contains no borrowed Colossal Cave phrases anywhere', () => {
    const everything = [
      ...Object.values(ROOM_TEXT).flatMap((entry) => [entry.description, entry.brief ?? '']),
      ...Object.values(ROOM_VARIANTS).flatMap((variants) => Object.values(variants)),
      ...Object.values(ITEM_TEXT).flatMap((entry) => [entry.description, entry.initialText ?? '', entry.roomText ?? '', entry.readable ?? '']),
      ...Object.values(MESSAGES),
      ...ENDING,
      ...world.intro,
      ...Object.values(world.rooms).map((room) => (typeof room.description === 'string' ? room.description : '')),
    ].join('\n').toLowerCase()
    for (const phrase of BANNED) expect(everything, phrase).not.toContain(phrase)
  })

  it('mentions every exit direction of each room in its description', () => {
    const words: Record<string, string[]> = {
      north: ['north'], south: ['south'], east: ['east'], west: ['west'], up: ['up', 'above', 'climb', 'rises', 'ascend'],
      down: ['down', 'below', 'descend', 'drop', 'fall', 'sinks', 'beneath'], northeast: ['northeast'], northwest: ['northwest'],
      southeast: ['southeast'], southwest: ['southwest'], in: ['in', 'into', 'inside', 'enter', 'within'],
      out: ['out', 'outside', 'leave', 'exit'],
    }
    const missing: string[] = []
    for (const spec of ROOM_SPECS) {
      const description = ROOM_TEXT[spec.id].description.toLowerCase()
      for (const exit of spec.exits) {
        if (!words[exit.direction].some((word) => new RegExp(`\\b${word}`).test(description))) missing.push(`${spec.id}:${exit.direction}`)
      }
    }
    expect(missing).toEqual([])
  })
})

describe('lanternfall consumables', () => {
  it('no consumable item is required by any puzzle in world-design.json', () => {
    const designPath = new URL('../../../../plans/10-text-adventure/world-design.json', import.meta.url)
    const design = JSON.parse(readFileSync(designPath, 'utf8')) as {
      items: Array<{ id: string; consumable: boolean }>
      puzzles: Array<{ id: string; requires: string[] }>
    }
    const consumables = design.items.filter((item) => item.consumable).map((item) => item.id)
    expect(consumables.length).toBeGreaterThan(0)
    for (const puzzle of design.puzzles) {
      for (const required of puzzle.requires) expect(consumables, `${puzzle.id} requires ${required}`).not.toContain(required)
    }
    expect(ITEM_SPECS.filter((spec) => spec.consumable).map((spec) => spec.id)).toEqual(consumables)
  })
})

describe('lanternfall fuel', () => {
  it('lantern fuel is at least 1.25 times the walkthrough commands after first lighting', () => {
    const lightIndex = WALKTHROUGH_COMMANDS.indexOf('light lantern')
    expect(lightIndex).toBeGreaterThanOrEqual(0)
    const litCommands = WALKTHROUGH_COMMANDS.length - lightIndex - 1
    const fuel = world.items.lantern.light?.fuel ?? 0
    expect(fuel).toBeGreaterThanOrEqual(1.25 * litCommands)
  })

  it('light sources match LIGHT_SPECS', () => {
    expect(world.items.lantern.light?.fuel).toBe(400)
    expect(world.items.lantern.light?.warnAt).toEqual([60, 25, 10])
    expect(world.items.tallow_candle.light?.fuel).toBe(40)
    expect(world.items.tallow_candle.light?.warnAt).toEqual([10])
    expect(moveItem(engine.start(1).state, 'lantern', 'inventory').items.lantern).toBe('inventory')
  })
})

describe('lanternfall source ids resolve to the world', () => {
  // The hooks and the builder name rooms, items, puzzles, events and flags as plain strings. TypeScript cannot check
  // those, so the source text is read here and every id-shaped string must name something the world defines.
  function sourceOf(fileName: string): string {
    return readFileSync(new URL(`../worlds/lanternfall/${fileName}`, import.meta.url), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '')
      .replace(/\s\/\/.*$/gm, '')
  }
  const source = `${sourceOf('hooks.ts')}\n${sourceOf('index.ts')}`

  const puzzleIds = new Set<string>(PUZZLE_IDS)
  const eventIds = new Set(SCORE_EVENTS.map((event) => event.id))
  const roomIdSet = new Set(roomIds)
  const itemIdSet = new Set(itemIds)
  // Strings that are not world ids: item locations other than rooms, the world id, engine verbs and typeof tags.
  const NOT_IDS = new Set([
    'nowhere', 'inventory', 'lanternfall', 'string', 'exits', 'go', 'examine', 'light', 'drop', 'search', 'turn', 'put',
    'melt', 'knock', 'ring', 'tie', 'kindle', 'move', 'pull', 'give', 'say', 'homeward',
    'north', 'south', 'east', 'west', 'northeast', 'northwest', 'southeast', 'southwest', 'up', 'down', 'in', 'out',
  ])
  const quoted = [...source.matchAll(/'([a-z][a-z0-9_]*(?::[a-z0-9_]+)?)'/g)].map((match) => match[1])
  const flagKeys = (call: 'getFlag' | 'setFlag') =>
    [...source.matchAll(new RegExp(`${call}\\(\\s*[\\w.]+,\\s*'([^']+)'`, 'g'))].map((match) => match[1])

  it('reads enough of the source to mean something', () => {
    expect(new Set(quoted).size).toBeGreaterThan(60)
    expect(quoted.filter((token) => roomIdSet.has(token)).length).toBeGreaterThan(20)
    expect(quoted.filter((token) => itemIdSet.has(token)).length).toBeGreaterThan(20)
    expect(quoted.filter((token) => token.startsWith('puzzle:')).length).toBeGreaterThanOrEqual(8)
    expect(flagKeys('getFlag').length).toBeGreaterThan(5)
    expect(flagKeys('setFlag').length).toBeGreaterThan(5)
  })

  it('every quoted id is a room, item, puzzle flag, score event, known flag or known non-id word', () => {
    const writtenFlags = new Set(flagKeys('setFlag'))
    const unknown: string[] = []
    for (const token of new Set(quoted)) {
      if (token.startsWith('puzzle:')) {
        if (!puzzleIds.has(token.slice('puzzle:'.length))) unknown.push(`${token} (puzzle flag)`)
      } else if (/^p_/.test(token)) {
        if (!puzzleIds.has(token)) unknown.push(`${token} (puzzle id)`)
      } else if (/^e_/.test(token)) {
        if (!eventIds.has(token)) unknown.push(`${token} (score event)`)
      } else if (token.includes(':')) {
        if (!writtenFlags.has(token)) unknown.push(`${token} (flag never set)`)
      } else if (!roomIdSet.has(token) && !itemIdSet.has(token) && !NOT_IDS.has(token) && !writtenFlags.has(token)) {
        unknown.push(`${token} (no such room, item or flag)`)
      }
    }
    expect(unknown).toEqual([])
  })

  it('item ids read from state.items[...] and state.fuel[...] by name exist', () => {
    const named = [...source.matchAll(/\.(?:items|fuel)\.([a-z][a-z0-9_]*)/g)].map((match) => match[1])
    expect(named.length).toBeGreaterThan(20)
    expect(named.filter((name) => !itemIdSet.has(name))).toEqual([])
  })

  it('every flag the source reads is written somewhere, and puzzle ids passed to solved() exist', () => {
    const written = new Set(flagKeys('setFlag'))
    expect(flagKeys('getFlag').filter((key) => !written.has(key) && !key.startsWith('puzzle:'))).toEqual([])
    const solvedIds = [...source.matchAll(/solved\(\s*[\w.]+,\s*'([^']+)'/g)].map((match) => match[1])
    expect(solvedIds.length).toBeGreaterThan(10)
    expect(solvedIds.filter((id) => !puzzleIds.has(id))).toEqual([])
  })

  it('every exit condition and BLOCKED_TEXT key names a puzzle', () => {
    const conditions = ROOM_SPECS.flatMap((room) => room.exits.map((exit) => exit.condition)).filter((id) => id !== '')
    expect(conditions.filter((id) => !puzzleIds.has(id))).toEqual([])
    const blockedBlock = /const BLOCKED_TEXT[^{]*\{([\s\S]*?)\n\}/.exec(source)?.[1] ?? ''
    const blockedKeys = [...blockedBlock.matchAll(/^\s*(\w+):/gm)].map((match) => match[1])
    expect(blockedKeys.length).toBeGreaterThan(0)
    expect(blockedKeys.filter((id) => !puzzleIds.has(id))).toEqual([])
    // every gated exit has its own blocked message rather than the generic one
    expect(conditions.filter((id) => !blockedKeys.includes(id))).toEqual([])
  })
})
