import type { GameEnding, GameState, WorldDef } from './types.ts'

export const SAVE_VERSION = 1

export function serializeSave(state: GameState): string {
  return JSON.stringify({ saveVersion: SAVE_VERSION, worldId: state.worldId, worldVersion: state.worldVersion, state })
}

type ParsedSave = { ok: true; state: GameState } | { ok: false; message: string }

function fail(reason: string): ParsedSave {
  return { ok: false, message: `That save cannot be restored: ${reason}.` }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string')
}

/** Validate a save against a world. Never throws. */
export function parseSave(data: string, world: WorldDef): ParsedSave {
  let envelope: unknown
  try {
    envelope = JSON.parse(data)
  } catch {
    return fail('it is not valid JSON')
  }
  if (!isRecord(envelope)) return fail('it is malformed')
  if (envelope.saveVersion !== SAVE_VERSION) return fail('unsupported save version')
  if (envelope.worldId !== world.id) return fail('it belongs to a different game')
  if (envelope.worldVersion !== world.version) return fail('it was made by a different version of the game')
  const hasRoom = (id: unknown): boolean => typeof id === 'string' && Object.hasOwn(world.rooms, id)
  const hasItem = (id: unknown): boolean => typeof id === 'string' && Object.hasOwn(world.items, id)
  const raw = envelope.state
  if (!isRecord(raw)) return fail('it has no game state')
  if (raw.worldId !== world.id || raw.worldVersion !== world.version) return fail('its state belongs to a different game')

  const numbersOk = ['rng', 'turns', 'score', 'deaths'].every((key) => typeof raw[key] === 'number' && Number.isFinite(raw[key]))
  if (!numbersOk) return fail('a numeric field is missing')
  if (!Number.isInteger(raw.rng) || (raw.rng as number) < 0 || (raw.rng as number) > 0xffffffff) return fail('the random seed is invalid')
  if (!Number.isInteger(raw.turns) || (raw.turns as number) < 0) return fail('the turn count is invalid')
  if (!Number.isInteger(raw.deaths) || (raw.deaths as number) < 0) return fail('the death count is invalid')
  if (typeof raw.location !== 'string' || !hasRoom(raw.location)) return fail('unknown location')
  if (!isRecord(raw.items)) return fail('item locations are missing')
  if (!isRecord(raw.flags)) return fail('flags are missing')
  if (!isRecord(raw.containers)) return fail('containers are missing')
  if (typeof raw.verbose !== 'boolean') return fail('the verbose setting is missing')
  if (!isStringArray(raw.moved)) return fail('the moved list is malformed')
  if (!isStringArray(raw.visited) || !isStringArray(raw.awarded) || !isStringArray(raw.lit)) return fail('a list is malformed')
  if (!isRecord(raw.fuel)) return fail('fuel is missing')

  for (const itemId of Object.keys(raw.items)) {
    if (!hasItem(itemId)) return fail(`unknown item "${itemId}"`)
  }
  for (const itemId of Object.keys(world.items)) {
    if (typeof raw.items[itemId] !== 'string') return fail(`missing entry for item "${itemId}"`)
    const location = raw.items[itemId] as string
    const valid =
      hasRoom(location) ||
      location === 'inventory' ||
      location === 'nowhere' ||
      (location.startsWith('in:') && hasItem(location.slice(3)))
    if (!valid) return fail(`item "${itemId}" is somewhere unknown`)
    if (location.startsWith('in:') && !world.items[location.slice(3)].container) {
      return fail(`item "${itemId}" is inside something that cannot hold it`)
    }
  }
  // Containment chains must end in a room, the inventory or nowhere (no cycles).
  for (const itemId of Object.keys(world.items)) {
    const seen = new Set<string>([itemId])
    let location = raw.items[itemId] as string
    while (location.startsWith('in:')) {
      const parent = location.slice(3)
      if (seen.has(parent)) return fail(`item "${itemId}" is inside itself`)
      seen.add(parent)
      location = raw.items[parent] as string
    }
  }
  if (!raw.visited.every((roomId) => hasRoom(roomId))) return fail('unknown visited room')
  if (!raw.lit.every((itemId) => hasItem(itemId))) return fail('unknown lit item')
  for (const [itemId, fuel] of Object.entries(raw.fuel)) {
    if (!hasItem(itemId) || typeof fuel !== 'number') return fail('fuel is malformed')
  }
  if (!raw.moved.every((itemId) => hasItem(itemId))) return fail('unknown moved item')
  for (const [itemId, entry] of Object.entries(raw.containers)) {
    if (!hasItem(itemId) || !world.items[itemId].container) return fail('container state is malformed')
    if (!isRecord(entry) || typeof entry.open !== 'boolean' || typeof entry.locked !== 'boolean') {
      return fail('container state is malformed')
    }
  }
  for (const value of Object.values(raw.flags)) {
    if (!['boolean', 'number', 'string'].includes(typeof value)) return fail('a flag is malformed')
  }
  if (raw.lastItem !== null && (typeof raw.lastItem !== 'string' || !hasItem(raw.lastItem))) {
    return fail('unknown last item')
  }
  if (raw.lastCommand !== null && typeof raw.lastCommand !== 'string') return fail('the last command is malformed')
  if (raw.pending !== null) {
    const pending = raw.pending
    if (!isRecord(pending)) return fail('the pending question is malformed')
    const textOk = ['raw', 'before', 'after'].every((key) => Object.hasOwn(pending, key) && typeof pending[key] === 'string')
    if (!textOk) return fail('the pending question is malformed')
    if (pending.candidates !== null && !(isStringArray(pending.candidates) && pending.candidates.every((itemId) => hasItem(itemId)))) {
      return fail('the pending question is malformed')
    }
  }
  const endings: Array<GameEnding | null> = ['won', 'died', 'quit', null]
  if (!endings.includes(raw.ended as GameEnding | null)) return fail('unknown ending')

  return { ok: true, state: JSON.parse(JSON.stringify(raw)) as GameState }
}
