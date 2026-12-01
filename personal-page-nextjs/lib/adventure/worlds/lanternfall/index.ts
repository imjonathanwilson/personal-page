// Builds the playable Lanternfall world from the generated structure (data.ts), prose and hooks.
import { carriesLitLight, getFlag } from '../../helpers.ts'
import type { Direction, ExitDef, GameState, ItemDef, RoomDef, RoomId, WorldDef } from '../../types.ts'
import {
  INTRO, ITEM_SPECS, LIGHT_SPECS, ROOM_SPECS, SCORE_EVENTS, START, TREASURE_ROOM,
} from './data.ts'
import type { ItemSpec, RoomSpec } from './data.ts'
import { afterTurn, itemDescription, onCommand, roomDescription, vocabulary } from './hooks.ts'
import { ENDING, ITEM_TEXT, MESSAGES, ROOM_TEXT, ROOM_VARIANTS } from './prose.ts'

const GENERIC_BLOCKED = "You can't go that way."

/** Message shown when a puzzle-gated exit is closed. */
const BLOCKED_TEXT: Record<string, string> = {
  p_mirror: MESSAGES.blockedMirror,
  p_bells: MESSAGES.blockedBells,
  p_ferry: MESSAGES.blockedFerry,
  p_sluice: MESSAGES.blockedSluice,
  p_homeward: MESSAGES.blockedHomeward,
  p_rope: MESSAGES.blockedRope,
}

/** True when the player carries light sources and every one of them is out of fuel. */
function carriedLightsDead(state: GameState): boolean {
  const carried = Object.keys(LIGHT_SPECS).filter((itemId) => state.items[itemId] === 'inventory')
  return carried.length > 0 && carried.every((itemId) => (state.fuel[itemId] ?? 0) <= 0)
}

const DARK_ROOMS = new Set(ROOM_SPECS.filter((room) => room.dark).map((room) => room.id))

const ROOM_IDS = new Set(ROOM_SPECS.map((room) => room.id))

/** Every lit room that can be walked to from here without stepping into the dark. */
function litRegion(start: string): Set<string> {
  const seen = new Set<string>([start])
  const queue = [start]
  for (const roomId of queue) {
    const spec = ROOM_SPECS.find((candidate) => candidate.id === roomId)
    for (const exit of spec?.exits ?? []) {
      if (seen.has(exit.to) || DARK_ROOMS.has(exit.to)) continue
      seen.add(exit.to)
      queue.push(exit.to)
    }
  }
  return seen
}

/**
 * True when a light source the player has handled (or any lit one) lies out of reach and is not carried. In a
 * dark room it can be felt for and taken. In a lit room that can only be reached through the dark (a lantern
 * left as the moth lure), it is the only way to get it back. A light in the lit region the player stands in
 * can simply be picked up, so it does not count.
 */
function lightLeftBehind(state: GameState): boolean {
  const reachable = litRegion(state.location)
  return Object.keys(LIGHT_SPECS).some((itemId) => {
    const place = state.items[itemId]
    if (!ROOM_IDS.has(place)) return false
    if (DARK_ROOMS.has(place)) return state.lit.includes(itemId) || state.moved.includes(itemId)
    return state.moved.includes(itemId) && !reachable.has(place)
  })
}

/**
 * Entering the dark needs a lit light. Below ground, in a room that is lit by itself, a player whose
 * only lights are dead may go on anyway: the way home is then through the dark, with a fall as the risk.
 * Lantern Hall keeps the strict guard, because the vat there refills the lantern.
 * Amendment 20: a player who carries no lit light, but has left a light (lit or dead) in the dark, may
 * walk back to it from any lit room. A fall returns the lantern, and a dead one can be felt for and refilled.
 */
function canEnterDark(fromRoom: string): (state: GameState) => boolean {
  const base = fromRoom === TREASURE_ROOM ? carriesLitLight : (state: GameState) => carriesLitLight(state) || carriedLightsDead(state)
  return (state) => base(state) || lightLeftBehind(state)
}

function buildExit(room: RoomSpec, exit: RoomSpec['exits'][number]): RoomId | ExitDef {
  const intoDark = !room.dark && DARK_ROOMS.has(exit.to)
  if (exit.condition === '') {
    return intoDark ? { to: exit.to, when: canEnterDark(room.id), blocked: MESSAGES.darkBeyond } : exit.to
  }
  const flagKey = `puzzle:${exit.condition}`
  const blocked = BLOCKED_TEXT[exit.condition] ?? GENERIC_BLOCKED
  if (intoDark) {
    const mayEnter = canEnterDark(room.id)
    return { to: exit.to, when: (state) => mayEnter(state) && getFlag(state, flagKey) === true, blocked }
  }
  return { to: exit.to, when: (state) => getFlag(state, flagKey) === true, blocked }
}

function buildRoom(spec: RoomSpec, world: () => WorldDef): RoomDef {
  const text = ROOM_TEXT[spec.id]
  const exits: Partial<Record<Direction, RoomId | ExitDef>> = {}
  for (const exit of spec.exits) exits[exit.direction] = buildExit(spec, exit)
  const hasVariants = Object.hasOwn(ROOM_VARIANTS, spec.id)
  return {
    id: spec.id,
    name: spec.name,
    description: hasVariants
      ? (state) => roomDescription(spec.id, text.description, state, world())
      : text.description,
    brief: text.brief,
    dark: spec.dark,
    exits,
  }
}

/** "storm lantern" becomes "a storm lantern"; proper names get "the", plurals "some". */
function withArticle(name: string): string {
  if (name === 'glass shards') return `some ${name}`
  if (/^[A-Z]/.test(name)) return `the ${name}`
  return /^[aeiou]/i.test(name) ? `an ${name}` : `a ${name}`
}

function buildItem(spec: ItemSpec): ItemDef {
  const text = ITEM_TEXT[spec.id]
  const lightSpec = Object.hasOwn(LIGHT_SPECS, spec.id) ? LIGHT_SPECS[spec.id] : undefined
  const item: ItemDef = {
    id: spec.id,
    name: withArticle(spec.name),
    nouns: text.nouns,
    adjectives: text.adjectives,
    description: itemDescription(spec.id, text.description),
    initialText: text.initialText,
    roomText: text.roomText,
    location: spec.location,
    portable: spec.portable,
    readable: text.readable,
  }
  if (spec.treasurePoints > 0) item.treasure = { points: spec.treasurePoints }
  if (lightSpec) item.light = { fuel: lightSpec.fuel, warnAt: lightSpec.warnAt }
  if (spec.id === 'cabinet') item.container = { openable: true, open: false, locked: true, keyId: 'brass_key' }
  return item
}

const rooms: Record<RoomId, RoomDef> = {}
const items: Record<string, ItemDef> = {}

export const lanternfallWorld: WorldDef = {
  id: 'lanternfall',
  version: 1,
  title: 'Lanternfall',
  intro: INTRO,
  start: START,
  rooms,
  items,
  treasureRoom: TREASURE_ROOM,
  scoreEvents: SCORE_EVENTS,
  isWon: (state) => getFlag(state, 'won') === true,
  ending: ENDING,
  respawn: { room: 'lamp_hall', message: [MESSAGES.respawn1, MESSAGES.respawn2] },
  afterTurn,
  onCommand,
  vocabulary,
}

for (const spec of ROOM_SPECS) rooms[spec.id] = buildRoom(spec, () => lanternfallWorld)
for (const spec of ITEM_SPECS) items[spec.id] = buildItem(spec)
