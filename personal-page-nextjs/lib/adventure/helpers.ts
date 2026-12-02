import { awardEvent } from './scoring.ts'
import { inventoryReach, reachableFrom } from './state.ts'
import type { ExitDef, GameState, HookResult, ItemId, ItemLocation, RoomId, WorldDef } from './types.ts'

export { awardEvent }

/** Move an item. Pure. Tracks `moved` when the item goes to or from the inventory. */
export function moveItem(state: GameState, itemId: ItemId, location: ItemLocation): GameState {
  const touchesInventory = state.items[itemId] === 'inventory' || location === 'inventory'
  const moved = touchesInventory && !state.moved.includes(itemId) ? [...state.moved, itemId] : state.moved
  const lit = location === 'nowhere' ? state.lit.filter((litId) => litId !== itemId) : state.lit
  return { ...state, items: { ...state.items, [itemId]: location }, moved, lit }
}

export function setFuel(state: GameState, itemId: ItemId, fuel: number): GameState {
  return { ...state, fuel: { ...state.fuel, [itemId]: fuel } }
}

export function isLit(state: GameState, itemId: ItemId): boolean {
  return state.lit.includes(itemId)
}

export function locationOf(state: GameState, itemId: ItemId): ItemLocation {
  return state.items[itemId]
}

export function setFlag(state: GameState, key: string, value: boolean | number | string): GameState {
  return { ...state, flags: { ...state.flags, [key]: value } }
}

export function getFlag(state: GameState, key: string): boolean | number | string | undefined {
  return Object.hasOwn(state.flags, key) ? state.flags[key] : undefined
}

/** True when any lit light source is directly in the inventory. */
export function carriesLitLight(state: GameState): boolean {
  return state.lit.some((itemId) => state.items[itemId] === 'inventory')
}

/** In the current room, in the inventory, or in an open container in either. Ignores darkness. */
export function isPresent(state: GameState, world: WorldDef, itemId: ItemId): boolean {
  return inventoryReach(state, world).includes(itemId) || reachableFrom(state, world, state.location).includes(itemId)
}

/** Merge a container change into the effective current open/locked state. */
export function setContainer(
  state: GameState, itemId: ItemId, change: { open?: boolean; locked?: boolean }, world: WorldDef,
): GameState {
  // Without an entry the effective state is the ItemDef default.
  const defaults = world.items[itemId]?.container
  const current = state.containers[itemId] ?? { open: defaults?.open ?? false, locked: defaults?.locked ?? false }
  return { ...state, containers: { ...state.containers, [itemId]: { ...current, ...change } } }
}

export function handled(state: GameState, output: string[]): HookResult {
  return { state, output, handled: true }
}

export function pass(state: GameState, output: string[] = []): HookResult {
  return { state, output, handled: false }
}

export function lightGuard(to: RoomId, blocked?: string): ExitDef {
  return {
    to,
    when: carriesLitLight,
    blocked: blocked ?? "It's black as pitch beyond. You'd want a light before going on.",
  }
}
