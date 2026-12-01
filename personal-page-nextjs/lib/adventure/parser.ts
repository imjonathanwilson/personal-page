import { bareName, hasLight, itemsInScope } from './state.ts'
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
  { words: ['blow', 'out'], verb: 'extinguish' },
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
  rotate: 'turn',
  snuff: 'extinguish', douse: 'extinguish',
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

const TOKEN_ALIASES: Record<string, string> = Object.assign(Object.create(null), { using: 'with', everything: 'all' })
const SELF_WORDS = ['me', 'myself', 'self', 'yourself']
const CLAUSE_WORDS = ['and', 'then']
const TURN_LINKS = ['to', 'toward', 'towards']
const SIMPLE_ONLY = 'I only understand one simple command at a time.'

function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 0 && token !== 'the' && token !== 'a' && token !== 'an')
    .map((token) => TOKEN_ALIASES[token] ?? token)
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
}

type NounResult = { ok: true; id: ItemId } | { ok: false; message: string }

/** Words printed in the current room: its text, its name and the lines for items lying in it. */
function sceneryWords(state: GameState, world: WorldDef, scope: ItemId[]): Set<string> {
  const room = world.rooms[state.location]
  const description = typeof room.description === 'function' ? room.description(state) : room.description
  const texts = [room.name, description]
  for (const itemId of scope) {
    const item = world.items[itemId]
    if (item.initialText) texts.push(item.initialText)
    if (item.roomText) texts.push(item.roomText)
  }
  const words = new Set<string>()
  for (const word of texts.join(' ').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) {
    if (word.length > 0) words.add(word)
  }
  return words
}

function singular(word: string): string | null {
  return word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : null
}

function failedNoun(
  phrase: string[], verb: string, tokens: string[], raw: string, state: GameState, world: WorldDef, scope: ItemId[],
): NounResult {
  if (tokens.some((token) => CLAUSE_WORDS.includes(token)) || /[.,;]\s*\S/.test(raw)) {
    return { ok: false, message: SIMPLE_ONLY }
  }
  const head = phrase[phrase.length - 1]
  if (SELF_WORDS.includes(head)) {
    return { ok: false, message: 'You look like someone who has been out in the cold too long.' }
  }
  const shown = phrase.join(' ')
  if (hasLight(state, world)) {
    const words = sceneryWords(state, world, scope)
    const mentioned = words.has(head) || words.has(`${head}s`) || (singular(head) !== null && words.has(singular(head) as string))
    if (mentioned) {
      const looking = ['examine', 'read', 'search', 'look'].includes(verb)
      return { ok: false, message: looking ? `You see nothing special about the ${shown}.` : `The ${shown} is just part of the scenery.` }
    }
  }
  return { ok: false, message: `You can't see any ${shown} here.` }
}

function resolveNoun(
  phrase: string[], state: GameState, world: WorldDef, scope: ItemId[], verb: string, tokens: string[], raw: string,
): NounResult {
  if (phrase.length === 1 && phrase[0] === 'it') {
    if (state.lastItem && scope.includes(state.lastItem)) return { ok: true, id: state.lastItem }
    return { ok: false, message: "You can't see any such thing." }
  }
  const matching = (head: string, modifiers: string[]): ItemId[] =>
    scope.filter((itemId) => {
      const item = world.items[itemId]
      if (!item.nouns.includes(head)) return false
      return modifiers.every((word) => item.adjectives?.includes(word) || item.nouns.includes(word))
    })
  const head = phrase[phrase.length - 1]
  const modifiers = phrase.slice(0, -1)
  let candidates = matching(head, modifiers)
  const stem = singular(head)
  if (candidates.length === 0 && stem !== null) candidates = matching(stem, modifiers)
  if (candidates.length === 0) {
    // "ring great": the last word is an adjective of exactly what the player means.
    candidates = scope.filter((itemId) => {
      const item = world.items[itemId]
      return item.adjectives?.includes(head) && modifiers.every((word) => item.adjectives?.includes(word) || item.nouns.includes(word))
    })
  }
  if (candidates.length === 0) return failedNoun(phrase, verb, tokens, raw, state, world, scope)
  if (candidates.length > 1) {
    const names = candidates.map((itemId) => `the ${bareName(world.items[itemId])}`)
    return { ok: false, message: `Which do you mean, ${joinNames(names)}? ${ambiguityHint(verb, candidates, world)}` }
  }
  return { ok: true, id: candidates[0] }
}

/** "Say it in one command, e.g. ring great bell": names an adjective that tells the first candidate apart. */
function ambiguityHint(verb: string, candidates: ItemId[], world: WorldDef): string {
  const first = world.items[candidates[0]]
  const others = candidates.slice(1).map((itemId) => world.items[itemId])
  const adjective = first.adjectives?.find((word) => others.every((item) => !item.adjectives?.includes(word)))
  const example = adjective ? `${verb} ${adjective} ${first.nouns[0]}` : `${verb} ${first.nouns[0]}`
  return `Type the whole command again, for example "${example}".`
}

function missingObject(verb: string): string {
  return `What do you want to ${NEEDS_OBJECT[verb] ?? verb}? Type the whole command, for example "${verb} lantern".`
}

export function parse(input: string, state: GameState, world: WorldDef): ParseResult {
  const raw = input.trim()
  let tokens = tokenize(raw)
  if (tokens.length === 0) return { ok: false, message: 'I beg your pardon?' }

  // "pick lantern up" is "take lantern".
  if (tokens.length > 2 && tokens[0] === 'pick' && tokens[tokens.length - 1] === 'up') {
    tokens = ['take', ...tokens.slice(1, -1)]
  }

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

  // "climb down" and "go down" are the same.
  if (verb === 'climb' && rest.length === 1 && DIRECTION_WORDS[rest[0]]) {
    return { ok: true, command: { verb: 'go', direction: DIRECTION_WORDS[rest[0]], raw } }
  }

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
  if (verb === 'look' && rest.length === 1 && DIRECTION_WORDS[rest[0]]) {
    return { ok: false, message: 'You see nothing special that way.' }
  }
  if (verb === 'look' && rest.length > 0) {
    verb = 'examine'
    if (PREPOSITIONS.includes(rest[0] as Preposition)) rest = rest.slice(1)
  }

  const command: ParsedCommand = { verb, raw }
  if (rest.length === 0) {
    if (verb in NEEDS_OBJECT) return { ok: false, message: missingObject(verb) }
    return { ok: true, command }
  }

  // "turn mirror west" and "turn mirror to the west": the direction rides along on the command.
  if (verb === 'turn' && rest.length >= 2) {
    const facing = DIRECTION_WORDS[rest[rest.length - 1]]
    if (facing) {
      command.direction = facing
      rest = rest.slice(0, -1)
      if (TURN_LINKS.includes(rest[rest.length - 1])) rest = rest.slice(0, -1)
      if (rest.length === 0) return { ok: false, message: missingObject(verb) }
    }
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
      return { ok: false, message: missingObject(verb) }
    }
  }

  const scope = itemsInScope(state, world)
  if (directPhrase.length === 1 && directPhrase[0] === 'all') {
    if (verb === 'take' || verb === 'drop') command.all = true
    else return { ok: false, message: `You can't ${verb} everything at once.` }
  } else {
    const direct = resolveNoun(directPhrase, state, world, scope, verb, tokens, raw)
    if (!direct.ok) return direct
    command.direct = direct.id
  }
  if (indirectPhrase.length > 0) {
    const indirect = resolveNoun(indirectPhrase, state, world, scope, verb, tokens, raw)
    if (!indirect.ok) return indirect
    command.indirect = indirect.id
  }

  if (verb === 'put' && command.indirect === undefined) {
    return { ok: false, message: `Where do you want to put the ${bareName(world.items[command.direct as ItemId])}?` }
  }
  const lockable = command.direct !== undefined && world.items[command.direct].container?.keyId !== undefined
  if ((verb === 'unlock' || verb === 'lock') && command.indirect === undefined && (lockable || command.direct === undefined)) {
    const noun = command.direct === undefined ? 'box' : world.items[command.direct].nouns[0]
    return { ok: false, message: `What do you want to ${verb} it with? Type the whole command, for example "${verb} ${noun} with key".` }
  }
  return { ok: true, command }
}
