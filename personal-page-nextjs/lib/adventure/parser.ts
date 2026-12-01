import { bareName, itemsInScope } from './state.ts'
import type { Direction, GameState, ItemId, ParseResult, ParsedCommand, WorldDef } from './types.ts'

const DIRECTION_WORDS: Record<string, Direction> = Object.assign(Object.create(null), {
  n: 'north', north: 'north',
  s: 'south', south: 'south',
  e: 'east', east: 'east',
  w: 'west', west: 'west',
  ne: 'northeast', northeast: 'northeast',
  nw: 'northwest', northwest: 'northwest',
  se: 'southeast', southeast: 'southeast',
  sw: 'southwest', southwest: 'southwest',
  u: 'up', up: 'up',
  d: 'down', down: 'down',
  in: 'in', out: 'out',
})

/** Multi-word verb phrases, longest first. */
const PHRASES: Array<{ words: string[]; verb: string }> = [
  { words: ['pick', 'up'], verb: 'take' },
  { words: ['look', 'at'], verb: 'examine' },
  { words: ['turn', 'on'], verb: 'light' },
  { words: ['switch', 'on'], verb: 'light' },
  { words: ['put', 'out'], verb: 'extinguish' },
  { words: ['turn', 'off'], verb: 'extinguish' },
  { words: ['switch', 'off'], verb: 'extinguish' },
  { words: ['put', 'down'], verb: 'drop' },
]

const VERB_SYNONYMS: Record<string, string> = Object.assign(Object.create(null), {
  l: 'look',
  x: 'examine',
  i: 'inventory', inv: 'inventory',
  get: 'take', grab: 'take',
  z: 'wait',
  q: 'quit',
  speak: 'say', shout: 'say', yell: 'say',
  kill: 'attack', hit: 'attack', fight: 'attack',
  press: 'push',
  extinguish: 'extinguish',
})

export const KNOWN_VERBS = [
  'look', 'go', 'take', 'drop', 'inventory', 'examine', 'open', 'close', 'unlock', 'lock',
  'light', 'extinguish', 'read', 'put', 'wait', 'score', 'save', 'restore', 'restart',
  'quit', 'help', 'brief', 'verbose', 'say', 'give', 'throw', 'attack', 'eat', 'drink', 'fill',
  'pour', 'push', 'pull', 'move', 'turn', 'climb', 'jump', 'listen', 'smell', 'search',
]

/** Verbs that do not advance turns. */
export const META_VERBS = ['score', 'save', 'restore', 'restart', 'quit', 'help', 'brief', 'verbose']

const PREPOSITIONS = ['in', 'on', 'with', 'to', 'at', 'from', 'under'] as const
type Preposition = (typeof PREPOSITIONS)[number]

const NEEDS_OBJECT: Record<string, string> = {
  take: 'take', drop: 'drop', examine: 'examine', open: 'open', close: 'close',
  unlock: 'unlock', lock: 'lock', light: 'light', extinguish: 'put out', read: 'read', put: 'put',
  give: 'give', throw: 'throw', attack: 'attack', eat: 'eat', drink: 'drink', fill: 'fill',
  pour: 'pour', push: 'push', pull: 'pull', move: 'move', turn: 'turn', search: 'search',
}

/** Verbs that take no object: any words after them are ignored. */
const IGNORES_OBJECT = ['jump', 'listen']

function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 0 && token !== 'the' && token !== 'a' && token !== 'an')
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
}

type NounResult = { ok: true; id: ItemId } | { ok: false; message: string }

function resolveNoun(phrase: string[], state: GameState, world: WorldDef, scope: ItemId[]): NounResult {
  if (phrase.length === 1 && phrase[0] === 'it') {
    if (state.lastItem && scope.includes(state.lastItem)) return { ok: true, id: state.lastItem }
    return { ok: false, message: "You can't see any such thing." }
  }
  const head = phrase[phrase.length - 1]
  const modifiers = phrase.slice(0, -1)
  const candidates = scope.filter((itemId) => {
    const item = world.items[itemId]
    if (!item.nouns.includes(head)) return false
    return modifiers.every((word) => item.adjectives?.includes(word) || item.nouns.includes(word))
  })
  if (candidates.length === 0) return { ok: false, message: `You can't see any ${phrase.join(' ')} here.` }
  if (candidates.length > 1) {
    const names = candidates.map((itemId) => `the ${bareName(world.items[itemId])}`)
    return { ok: false, message: `Which do you mean, ${joinNames(names)}?` }
  }
  return { ok: true, id: candidates[0] }
}

export function parse(input: string, state: GameState, world: WorldDef): ParseResult {
  const raw = input.trim()
  const tokens = tokenize(raw)
  if (tokens.length === 0) return { ok: false, message: 'I beg your pardon?' }

  // Bare direction, or "go <dir>".
  if (tokens.length === 1 && DIRECTION_WORDS[tokens[0]]) {
    return { ok: true, command: { verb: 'go', direction: DIRECTION_WORDS[tokens[0]], raw } }
  }

  let verb: string | null = null
  let rest = tokens
  const phrase = PHRASES.find((entry) => entry.words.every((word, index) => tokens[index] === word))
  if (phrase) {
    verb = phrase.verb
    rest = tokens.slice(phrase.words.length)
  } else {
    const first = tokens[0]
    const worldVerb = world.vocabulary && Object.hasOwn(world.vocabulary, first) ? world.vocabulary[first] : undefined
    const canonical = worldVerb ?? VERB_SYNONYMS[first] ?? first
    if (KNOWN_VERBS.includes(canonical) || worldVerb !== undefined) {
      verb = canonical
      rest = tokens.slice(1)
    }
  }
  if (verb === null) return { ok: false, message: `I don't know the word "${tokens[0]}".` }

  if (verb === 'go') {
    const direction = rest.length === 1 ? DIRECTION_WORDS[rest[0]] : undefined
    if (!direction) {
      return { ok: false, message: rest.length === 0 ? 'Which way do you want to go?' : "You can't go that way." }
    }
    return { ok: true, command: { verb, direction, raw } }
  }

  if (verb === 'say') {
    const words = raw.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((word) => word.length > 0).slice(1)
    if (words.length === 0) return { ok: false, message: 'What do you want to say?' }
    return { ok: true, command: { verb, text: words.join(' '), raw } }
  }

  if (IGNORES_OBJECT.includes(verb)) return { ok: true, command: { verb, raw } }

  // "look in box" / "look at box" examine something.
  if (verb === 'look' && rest.length > 0) {
    verb = 'examine'
    if (PREPOSITIONS.includes(rest[0] as Preposition)) rest = rest.slice(1)
  }

  const command: ParsedCommand = { verb, raw }
  if (rest.length === 0) {
    if (verb in NEEDS_OBJECT) return { ok: false, message: `What do you want to ${NEEDS_OBJECT[verb]}?` }
    return { ok: true, command }
  }

  // Split "<direct> <preposition> <indirect>".
  const splitAt = rest.findIndex((token) => PREPOSITIONS.includes(token as Preposition))
  let directPhrase = rest
  let indirectPhrase: string[] = []
  if (splitAt >= 0) {
    directPhrase = rest.slice(0, splitAt)
    indirectPhrase = rest.slice(splitAt + 1)
    command.preposition = rest[splitAt] as Preposition
    if (directPhrase.length === 0 || indirectPhrase.length === 0) {
      return { ok: false, message: `What do you want to ${NEEDS_OBJECT[verb] ?? verb}?` }
    }
  }

  const scope = itemsInScope(state, world)
  if (directPhrase.length === 1 && directPhrase[0] === 'all') {
    if (verb === 'take' || verb === 'drop') command.all = true
    else return { ok: false, message: `You can't ${verb} everything at once.` }
  } else {
    const direct = resolveNoun(directPhrase, state, world, scope)
    if (!direct.ok) return direct
    command.direct = direct.id
  }
  if (indirectPhrase.length > 0) {
    const indirect = resolveNoun(indirectPhrase, state, world, scope)
    if (!indirect.ok) return indirect
    command.indirect = indirect.id
  }

  if (verb === 'put' && command.indirect === undefined) {
    return { ok: false, message: `Where do you want to put the ${bareName(world.items[command.direct as ItemId])}?` }
  }
  if ((verb === 'unlock' || verb === 'lock') && command.indirect === undefined) {
    return { ok: false, message: `What do you want to ${verb} it with?` }
  }
  return { ok: true, command }
}
