import { random } from './rng.ts'
import { scoreLine } from './scoring.ts'
import { serializeSave } from './save.ts'
import {
  bareName, capitalize, hasLight, isLocked, isOpen, itemsAt, itemsInScope, openContents,
} from './state.ts'
import type {
  Direction, Effect, GameState, ItemId, ParsedCommand, RoomDef, WorldDef,
} from './types.ts'

export interface VerbResult {
  state: GameState
  output: string[]
  effects: Effect[]
}

const PITCH_DARK = 'It is pitch dark here. Cold air moves against your face and somewhere close by water drips.'

function done(state: GameState, output: string[], effects: Effect[] = []): VerbResult {
  return { state, output, effects }
}

function itemName(world: WorldDef, itemId: ItemId): string {
  return world.items[itemId].name
}

function withItem(state: GameState, itemId: ItemId, location: string): GameState {
  return {
    ...state,
    items: { ...state.items, [itemId]: location },
    moved: state.moved.includes(itemId) ? state.moved : [...state.moved, itemId],
  }
}

function withContainer(
  state: GameState, world: WorldDef, itemId: ItemId, change: { open?: boolean; locked?: boolean },
): GameState {
  const entry = { open: isOpen(state, world, itemId), locked: isLocked(state, world, itemId), ...change }
  return { ...state, containers: { ...state.containers, [itemId]: entry } }
}

function roomDescription(room: RoomDef, state: GameState): string {
  return typeof room.description === 'function' ? room.description(state) : room.description
}

function itemDescription(world: WorldDef, state: GameState, itemId: ItemId): string {
  const { description } = world.items[itemId]
  return typeof description === 'function' ? description(state) : description
}

function describeItemInRoom(state: GameState, world: WorldDef, itemId: ItemId): string {
  const item = world.items[itemId]
  if (!state.moved.includes(itemId) && item.initialText) return item.initialText
  return item.roomText ?? `There is ${item.name} here.`
}

/** Room text. `full` forces the long description; otherwise brief applies on revisits unless verbose. */
export function describeRoom(state: GameState, world: WorldDef, full: boolean): string[] {
  const room = world.rooms[state.location]
  if (!hasLight(state, world)) return [PITCH_DARK]
  const showFull = full || state.verbose
  const lines = [room.name]
  const body = showFull ? roomDescription(room, state) : room.brief
  if (body && body !== room.name) lines.push(body)
  for (const itemId of itemsAt(state, world, state.location)) {
    const itemLine = describeItemInRoom(state, world, itemId)
    // An empty roomText means the room text already covers this fixture.
    if (itemLine !== '') lines.push(itemLine)
    const contents = openContents(state, world, itemId)
    if (contents.length > 0) {
      lines.push(`The ${bareName(world.items[itemId])} contains ${contents.map((id) => itemName(world, id)).join(', ')}.`)
    }
  }
  return lines
}

function listWithState(state: GameState, world: WorldDef, itemId: ItemId): string {
  const lit = state.lit.includes(itemId) ? ' (providing light)' : ''
  return `${capitalize(itemName(world, itemId))}${lit}`
}

function lookVerb(state: GameState, world: WorldDef): VerbResult {
  return done(state, describeRoom(state, world, true))
}

function goVerb(state: GameState, world: WorldDef, command: ParsedCommand): VerbResult {
  const direction = command.direction as Direction
  // A direction with no way through takes no step, so nothing can go wrong in the dark.
  const exit = world.rooms[state.location].exits[direction]
  if (exit === undefined) return done(state, ["You can't go that way."])
  const target = typeof exit === 'string' ? exit : exit.to
  if (typeof exit !== 'string' && exit.when && !exit.when(state)) {
    return done(state, [exit.blocked ?? "You can't go that way."])
  }
  let current = state
  if (!hasLight(current, world)) {
    const roll = random(current, 4)
    current = roll.state
    if (roll.value === 0) {
      const fall = 'Without light you misjudge a step in the dark, and you fall.'
      if (world.respawn) {
        const respawn = world.respawn
        const visited = current.visited.includes(respawn.room) ? current.visited : [...current.visited, respawn.room]
        const revived: GameState = { ...current, location: respawn.room, visited, deaths: current.deaths + 1 }
        return done(revived, [fall, ...respawn.message, ...describeRoom(revived, world, true)])
      }
      return done(
        { ...current, ended: 'died' },
        [fall, '*** You have died ***'],
      )
    }
  }
  const arrived: GameState = { ...current, location: target }
  if (!hasLight(arrived, world)) {
    // A room entered blind has not been seen yet, so it is not marked visited and its first lit visit prints in full.
    return done(arrived, [`You feel your way ${direction}.`, ...describeRoom(arrived, world, false)])
  }
  const firstVisit = !current.visited.includes(target)
  const moved: GameState = firstVisit ? { ...arrived, visited: [...current.visited, target] } : arrived
  return done(moved, describeRoom(moved, world, firstVisit))
}

function takeOne(state: GameState, world: WorldDef, itemId: ItemId): { state: GameState; line: string } {
  const item = world.items[itemId]
  if (state.items[itemId] === 'inventory') return { state, line: 'You already have that.' }
  if (!item.portable) return { state, line: `You can't take ${item.name}.` }
  return { state: { ...withItem(state, itemId, 'inventory'), lastItem: itemId }, line: 'Taken.' }
}

function takeVerb(state: GameState, world: WorldDef, command: ParsedCommand): VerbResult {
  if (command.all) {
    let current = state
    const output: string[] = []
    for (const itemId of itemsInScope(state, world)) {
      if (current.items[itemId] === 'inventory' || !world.items[itemId].portable) continue
      const result = takeOne(current, world, itemId)
      current = result.state
      output.push(`${capitalize(bareName(world.items[itemId]))}: ${result.line}`)
    }
    return done(current, output.length > 0 ? output : ['There is nothing here to take.'])
  }
  const itemId = command.direct as ItemId
  const feltFor = !hasLight(state, world) && state.items[itemId] === state.location
  const result = takeOne(state, world, itemId)
  if (feltFor && result.line === 'Taken.') {
    return done(result.state, [`You grope in the dark and find ${world.items[itemId].name}. Taken.`])
  }
  return done(result.state, [result.line])
}

function dropVerb(state: GameState, world: WorldDef, command: ParsedCommand): VerbResult {
  const dropOne = (current: GameState, itemId: ItemId): GameState => ({
    ...withItem(current, itemId, current.location),
    lastItem: itemId,
  })
  if (command.all) {
    let current = state
    const output: string[] = []
    for (const itemId of itemsAt(state, world, 'inventory')) {
      current = dropOne(current, itemId)
      output.push(`${capitalize(bareName(world.items[itemId]))}: Dropped.`)
    }
    return done(current, output.length > 0 ? output : ["You aren't carrying anything."])
  }
  const itemId = command.direct as ItemId
  if (state.items[itemId] !== 'inventory') return done(state, ["You aren't carrying that."])
  return done(dropOne(state, itemId), ['Dropped.'])
}

function inventoryVerb(state: GameState, world: WorldDef): VerbResult {
  const carried = itemsAt(state, world, 'inventory')
  if (carried.length === 0) return done(state, ['You are empty-handed.'])
  const lines = ['You are carrying:']
  for (const itemId of carried) {
    lines.push(`  ${listWithState(state, world, itemId)}`)
    for (const inner of openContents(state, world, itemId)) {
      lines.push(`    ${capitalize(itemName(world, inner))} (in the ${bareName(world.items[itemId])})`)
    }
  }
  return done(state, lines)
}

function examineVerb(state: GameState, world: WorldDef, command: ParsedCommand): VerbResult {
  const itemId = command.direct as ItemId
  const item = world.items[itemId]
  const lines = [itemDescription(world, state, itemId)]
  if (item.container?.openable) {
    if (!isOpen(state, world, itemId)) {
      lines.push(isLocked(state, world, itemId) ? 'It is closed and locked.' : 'It is closed.')
    } else {
      const contents = openContents(state, world, itemId)
      lines.push(contents.length > 0 ? `It is open. Inside: ${contents.map((id) => itemName(world, id)).join(', ')}.` : 'It is open and empty.')
    }
  } else if (item.container) {
    const contents = openContents(state, world, itemId)
    if (contents.length > 0) lines.push(`Inside: ${contents.map((id) => itemName(world, id)).join(', ')}.`)
  }
  if (item.light) lines.push(state.lit.includes(itemId) ? 'It is lit.' : 'It is not lit.')
  return done({ ...state, lastItem: itemId }, lines)
}

function openVerb(state: GameState, world: WorldDef, command: ParsedCommand): VerbResult {
  const itemId = command.direct as ItemId
  const item = world.items[itemId]
  const current = { ...state, lastItem: itemId }
  if (!item.container?.openable) return done(current, ["That isn't something you can open."])
  if (isOpen(state, world, itemId)) return done(current, ["It's already open."])
  let unlockLines: string[] = []
  let ready = current
  if (isLocked(state, world, itemId)) {
    // "open cabinet with key" unlocks and opens in one go when the key is the right one.
    if (command.indirect === undefined) return done(current, ["It's locked."])
    const unlocked = lockVerb(state, world, command, false)
    if (isLocked(unlocked.state, world, itemId)) return unlocked
    unlockLines = unlocked.output
    ready = { ...unlocked.state, lastItem: itemId }
  }
  const opened = withContainer(ready, world, itemId, { open: true })
  const contents = itemsAt(opened, world, `in:${itemId}`)
  const lines = [...unlockLines, `You open the ${bareName(item)}.`]
  if (contents.length > 0) lines.push(`Inside you find ${contents.map((id) => itemName(world, id)).join(', ')}.`)
  return done(opened, lines)
}

function closeVerb(state: GameState, world: WorldDef, command: ParsedCommand): VerbResult {
  const itemId = command.direct as ItemId
  const item = world.items[itemId]
  const current = { ...state, lastItem: itemId }
  if (!item.container?.openable) return done(current, ["That isn't something you can close."])
  if (!isOpen(state, world, itemId)) return done(current, ["It's already closed."])
  return done(withContainer(current, world, itemId, { open: false }), [`You close the ${bareName(item)}.`])
}

function lockVerb(state: GameState, world: WorldDef, command: ParsedCommand, locking: boolean): VerbResult {
  const itemId = command.direct as ItemId
  const keyId = command.indirect as ItemId
  const item = world.items[itemId]
  const current = { ...state, lastItem: itemId }
  if (!item.container?.keyId) return done(current, [`The ${bareName(item)} has no lock.`])
  if (state.items[keyId] !== 'inventory') return done(current, ["You aren't holding that."])
  if (item.container.keyId !== keyId) return done(current, ["That doesn't fit the lock."])
  if (locking) {
    if (isOpen(state, world, itemId)) return done(current, ['You would have to close it first.'])
    if (isLocked(state, world, itemId)) return done(current, ["It's already locked."])
    return done(withContainer(current, world, itemId, { locked: true }), [`Click. The ${bareName(item)} is locked.`])
  }
  if (!isLocked(state, world, itemId)) return done(current, ["It isn't locked."])
  return done(withContainer(current, world, itemId, { locked: false }), [`Click. The ${bareName(item)} is unlocked.`])
}

function lightVerb(state: GameState, world: WorldDef, command: ParsedCommand): VerbResult {
  const itemId = command.direct as ItemId
  const item = world.items[itemId]
  const current = { ...state, lastItem: itemId }
  if (!item.light) return done(current, ["You can't light that."])
  if (state.lit.includes(itemId)) return done(current, ["It's already lit."])
  const fuel = state.fuel[itemId]
  if (fuel !== undefined && fuel <= 0) return done(current, [`The ${bareName(item)} is out of fuel and will not light.`])
  const wasDark = !hasLight(current, world)
  const lit = { ...current, lit: [...current.lit, itemId] }
  const lines = [`The ${bareName(item)} is now lit.`]
  if (!wasDark) return done(lit, lines)
  lines.push(...describeRoom(lit, world, true))
  // The room is described in full now, so it counts as seen.
  const seen = lit.visited.includes(lit.location) ? lit : { ...lit, visited: [...lit.visited, lit.location] }
  return done(seen, lines)
}

function extinguishVerb(state: GameState, world: WorldDef, command: ParsedCommand): VerbResult {
  const itemId = command.direct as ItemId
  const item = world.items[itemId]
  const current = { ...state, lastItem: itemId }
  if (!item.light) return done(current, ["You can't put that out."])
  if (!state.lit.includes(itemId)) return done(current, ["It isn't lit."])
  const out = { ...current, lit: current.lit.filter((id) => id !== itemId) }
  const lines = [`The ${bareName(item)} is now off.`]
  if (!hasLight(out, world)) lines.push(PITCH_DARK)
  return done(out, lines)
}

function readVerb(state: GameState, world: WorldDef, command: ParsedCommand): VerbResult {
  const itemId = command.direct as ItemId
  const text = world.items[itemId].readable
  const current = { ...state, lastItem: itemId }
  return done(current, [text ?? "There's nothing to read on that."])
}

function putVerb(state: GameState, world: WorldDef, command: ParsedCommand): VerbResult {
  const itemId = command.direct as ItemId
  const targetId = command.indirect as ItemId
  const target = world.items[targetId]
  const current = { ...state, lastItem: itemId }
  if (state.items[itemId] !== 'inventory') return done(current, ["You aren't carrying that."])
  if (command.preposition !== 'in' || !target.container) return done(current, ["You can't put things there."])
  if (itemId === targetId) return done(current, ["You can't put something inside itself."])
  if (!isOpen(state, world, targetId)) return done(current, [`The ${bareName(target)} is closed.`])
  return done(withItem(current, itemId, `in:${targetId}`), [`You put the ${bareName(world.items[itemId])} in the ${bareName(target)}.`])
}

function throwVerb(state: GameState, world: WorldDef, command: ParsedCommand): VerbResult {
  const itemId = command.direct as ItemId
  const current = { ...state, lastItem: itemId }
  if (state.items[itemId] !== 'inventory') return done(current, ["You aren't carrying that."])
  return done(withItem(current, itemId, state.location), [`Thrown. The ${bareName(world.items[itemId])} lands with a clatter.`])
}

const STUB_RESPONSES: Record<string, string> = {
  give: 'Nobody here seems interested.',
  attack: "Violence isn't the answer here.",
  eat: "That's not something you can eat.",
  drink: "You can't drink that.",
  fill: "You can't fill that.",
  pour: "There's nothing to pour.",
  push: 'Nothing happens.',
  pull: 'Nothing happens.',
  move: 'Nothing happens.',
  turn: 'Nothing happens.',
  climb: "You can't climb that.",
  jump: 'You jump on the spot. Nothing happens.',
  listen: 'You hear nothing unusual.',
  smell: 'You smell nothing unusual.',
  search: 'You find nothing of interest.',
}

const HELP_LINES = [
  'Type short commands such as "look", "take lantern", "open box", "unlock box with key" or "put key in box".',
  'Move with north, south, east, west, up, down (or n, s, e, w, u, d).',
  'Other commands: inventory (i), examine (x), read, light, extinguish, wait (z), again (g), score, save, restore, restart, quit, brief, verbose.',
  'Stuck? Examine what the room text mentions, read what you find, and look again.',
  'You can also try say, give, throw, attack, eat, drink, fill, pour, push, pull, move, turn, climb, jump, listen, smell and search.',
]

/** Default behaviour for a parsed command. Meta verbs return without advancing; the engine decides turns. */
export function runVerb(state: GameState, world: WorldDef, command: ParsedCommand): VerbResult {
  switch (command.verb) {
    case 'look': return lookVerb(state, world)
    case 'go': return goVerb(state, world, command)
    case 'take': return takeVerb(state, world, command)
    case 'drop': return dropVerb(state, world, command)
    case 'inventory': return inventoryVerb(state, world)
    case 'examine': return examineVerb(state, world, command)
    case 'open': return openVerb(state, world, command)
    case 'close': return closeVerb(state, world, command)
    case 'unlock': return lockVerb(state, world, command, false)
    case 'lock': return lockVerb(state, world, command, true)
    case 'light': return lightVerb(state, world, command)
    case 'extinguish': return extinguishVerb(state, world, command)
    case 'read': return readVerb(state, world, command)
    case 'put': return putVerb(state, world, command)
    case 'wait': return done(state, ['Time passes.'])
    case 'score': return done(state, [scoreLine(state, world)])
    case 'save': return done(state, ['Saved.'], [{ kind: 'save', data: serializeSave(state) }])
    case 'restore': return done(state, ['Restoring...'], [{ kind: 'restore' }])
    case 'restart': return done(state, ['Restarting...'], [{ kind: 'restart' }])
    case 'quit':
      return done(
        state.ended === null ? { ...state, ended: 'quit' } : state,
        ['Thanks for playing.', scoreLine(state, world)],
        [{ kind: 'quit' }],
      )
    case 'help': return done(state, HELP_LINES)
    case 'brief': return done({ ...state, verbose: false }, ['Brief descriptions on.'])
    case 'verbose': return done({ ...state, verbose: true }, ['Verbose descriptions on.'])
    case 'say': return done(state, [`You say "${command.text ?? ''}" out loud. Nothing happens.`])
    case 'throw': return throwVerb(state, world, command)
    default: {
      const stub = Object.hasOwn(STUB_RESPONSES, command.verb) ? STUB_RESPONSES[command.verb] : undefined
      const current = command.direct ? { ...state, lastItem: command.direct } : state
      return done(current, [stub ?? 'Nothing happens.'])
    }
  }
}
