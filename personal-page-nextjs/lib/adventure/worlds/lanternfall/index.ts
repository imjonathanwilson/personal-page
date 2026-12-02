// Builds the playable Lanternfall world from the generated structure (data.ts), prose and hooks.
import { getFlag } from '../../helpers.ts'
import { reachableFrom } from '../../state.ts'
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

const DARK_ROOMS = new Set(ROOM_SPECS.filter((room) => room.dark).map((room) => room.id))

/**
 * Every room that can be walked to from here without stepping into the dark. It is computed from the BUILT
 * exits, honouring puzzle conditions on the current state, so the guard and the engine agree on what is reachable.
 */
function litRegion(state: GameState): Set<string> {
  const seen = new Set<string>([state.location])
  const queue = [state.location]
  for (const roomId of queue) {
    for (const exit of Object.values(rooms[roomId]?.exits ?? {})) {
      const target = typeof exit === 'string' ? exit : exit.to
      if (seen.has(target) || DARK_ROOMS.has(target)) continue
      if (typeof exit !== 'string' && exit.when && !exit.when(state)) continue
      seen.add(target)
      queue.push(target)
    }
  }
  return seen
}

/** A light the player could take and burn: portable (the same test `take` applies) and with fuel left. */
function usableLight(state: GameState, itemId: string): boolean {
  return Boolean(items[itemId]?.portable) && (state.fuel[itemId] ?? 0) > 0
}

/**
 * Amendment 22, the one light rule. Standing in a lit room, an exit into the dark is OPEN when the player
 * carries a lit light with fuel. Otherwise it is BLOCKED exactly when a usable light can be had without
 * entering the dark: (a) an unlit light with fuel is carried, (b) a light with fuel lies in the walkable lit
 * region (in the open or in an open container), or (c) the lantern is carried or lies in that region and the
 * vat room is in it too, so it can be filled. In every other case the exit is open, with the usual fall
 * risk once the player is in the dark, because no light can be had on this side of it.
 */
function canEnterDark(state: GameState): boolean {
  if (state.lit.some((itemId) => state.items[itemId] === 'inventory' && usableLight(state, itemId))) return true
  const region = litRegion(state)
  const lightIds = Object.keys(LIGHT_SPECS)
  // A lit carried light already returned above, so any usable light still carried is unlit.
  const carriedUnlit = lightIds.some((itemId) => state.items[itemId] === 'inventory' && usableLight(state, itemId))
  if (carriedUnlit) return false
  const inRegion = new Set<string>()
  for (const roomId of region) for (const itemId of reachableFrom(state, lanternfallWorld, roomId)) inRegion.add(itemId)
  if (lightIds.some((itemId) => inRegion.has(itemId) && usableLight(state, itemId))) return false
  const lanternHandy = state.items.lantern === 'inventory' || inRegion.has('lantern')
  if (lanternHandy && region.has(TREASURE_ROOM)) return false
  return true
}

function buildExit(room: RoomSpec, exit: RoomSpec['exits'][number]): RoomId | ExitDef {
  const intoDark = !room.dark && DARK_ROOMS.has(exit.to)
  if (exit.condition === '') {
    return intoDark ? { to: exit.to, when: canEnterDark, blocked: MESSAGES.darkBeyond } : exit.to
  }
  const flagKey = `puzzle:${exit.condition}`
  const blocked = BLOCKED_TEXT[exit.condition] ?? GENERIC_BLOCKED
  if (intoDark) {
    return { to: exit.to, when: (state) => canEnterDark(state) && getFlag(state, flagKey) === true, blocked }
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
