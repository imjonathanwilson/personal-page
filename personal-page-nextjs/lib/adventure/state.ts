import type { GameState, ItemDef, ItemId, WorldDef } from './types.ts'

/** Fresh game state for a world. */
export function createInitialState(world: WorldDef, seed: number): GameState {
  const items: GameState['items'] = {}
  const fuel: GameState['fuel'] = {}
  const lit: ItemId[] = []
  for (const item of Object.values(world.items)) {
    items[item.id] = item.location
    if (item.light) {
      if (item.light.fuel !== undefined) fuel[item.id] = item.light.fuel
      if (item.light.startsLit) lit.push(item.id)
    }
  }
  return {
    worldId: world.id,
    worldVersion: world.version,
    rng: seed >>> 0,
    turns: 0,
    location: world.start,
    items,
    flags: {},
    containers: {},
    moved: [],
    verbose: false,
    visited: [world.start],
    awarded: [],
    score: 0,
    fuel,
    lit,
    lastItem: null,
    pending: null,
    lastCommand: null,
    deaths: 0,
    ended: null,
  }
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** "a brass key" -> "brass key" */
export function bareName(item: ItemDef): string {
  return item.name.replace(/^(a|an|the|some)\s+/i, '')
}

export function isOpen(state: GameState, world: WorldDef, itemId: ItemId): boolean {
  const entry = state.containers[itemId]
  if (entry) return entry.open
  return world.items[itemId]?.container?.open ?? false
}

export function isLocked(state: GameState, world: WorldDef, itemId: ItemId): boolean {
  const entry = state.containers[itemId]
  if (entry) return entry.locked
  return world.items[itemId]?.container?.locked ?? false
}

/** Items directly held by a location (room id, 'inventory'), in world order. */
export function itemsAt(state: GameState, world: WorldDef, location: string): ItemId[] {
  return Object.keys(world.items).filter((itemId) => state.items[itemId] === location)
}

/** Contents of an item, if it is an open container. */
export function openContents(state: GameState, world: WorldDef, containerId: ItemId): ItemId[] {
  if (!world.items[containerId]?.container || !isOpen(state, world, containerId)) return []
  return itemsAt(state, world, `in:${containerId}`)
}

/** Items at a location plus, recursively, the contents of open containers there. */
export function reachableFrom(state: GameState, world: WorldDef, location: string): ItemId[] {
  const result: ItemId[] = []
  for (const itemId of itemsAt(state, world, location)) {
    result.push(itemId)
    for (const inner of openContents(state, world, itemId)) {
      result.push(inner, ...reachableFrom(state, world, `in:${inner}`))
    }
  }
  return result
}

export function inventoryReach(state: GameState, world: WorldDef): ItemId[] {
  return reachableFrom(state, world, 'inventory')
}

/** True when the player can see: the room is lit, or a lit source is carried or in the room. */
export function hasLight(state: GameState, world: WorldDef): boolean {
  if (!world.rooms[state.location]?.dark) return true
  const nearby = new Set([
    ...inventoryReach(state, world),
    ...reachableFrom(state, world, state.location),
  ])
  return state.lit.some((itemId) => nearby.has(itemId))
}

/** Items the player can refer to: inventory (and open carried containers), plus the room's if it can be seen. */
export function itemsInScope(state: GameState, world: WorldDef): ItemId[] {
  const scope = inventoryReach(state, world)
  if (hasLight(state, world)) scope.push(...reachableFrom(state, world, state.location))
  return scope
}
