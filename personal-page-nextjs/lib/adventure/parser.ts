import { bareName, hasLight, inventoryReach, itemsAt, itemsInScope } from './state.ts'
import type { Direction, GameState, ItemDef, ItemId, ParseResult, ParsedCommand, PendingPrompt, WorldDef } from './types.ts'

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
export const PHRASES: Array<{ words: string[]; verb: string }> = [
  { words: ['pick', 'up'], verb: 'take' },
  { words: ['look', 'at'], verb: 'examine' },
  { words: ['turn', 'on'], verb: 'light' },
  { words: ['switch', 'on'], verb: 'light' },
  { words: ['put', 'out'], verb: 'extinguish' },
  { words: ['turn', 'off'], verb: 'extinguish' },
  { words: ['switch', 'off'], verb: 'extinguish' },
  { words: ['put', 'down'], verb: 'drop' },
  { words: ['blow', 'out'], verb: 'extinguish' },
  { words: ['pull', 'off'], verb: 'move' },
  { words: ['top', 'up'], verb: 'fill' },
  { words: ['fill', 'up'], verb: 'fill' },
  { words: ['set', 'down'], verb: 'drop' },
  { words: ['light', 'up'], verb: 'light' },
]

/** "turn lantern on", "switch it off", "blow the lantern out": the particle comes after the object. */
export const TRAILING_PARTICLES: Array<{ firsts: string[]; last: string; verb: string }> = [
  { firsts: ['turn', 'switch'], last: 'on', verb: 'light' },
  { firsts: ['turn', 'switch'], last: 'off', verb: 'extinguish' },
  { firsts: ['put', 'blow', 'snuff', 'douse', 'extinguish'], last: 'out', verb: 'extinguish' },
]

export const VERB_SYNONYMS: Record<string, string> = Object.assign(Object.create(null), {
  l: 'look',
  x: 'examine',
  i: 'inventory', inv: 'inventory',
  get: 'take', grab: 'take', carry: 'take', fetch: 'take',
  z: 'wait',
  q: 'quit',
  speak: 'say', shout: 'say', yell: 'say',
  kill: 'attack', hit: 'attack', fight: 'attack',
  press: 'push',
  rotate: 'turn',
  snuff: 'extinguish', douse: 'extinguish',
  extinguish: 'extinguish',
  inspect: 'examine', check: 'examine',
  walk: 'go', run: 'go', head: 'go', proceed: 'go', travel: 'go',
  refill: 'fill', refuel: 'fill', dip: 'fill',
  leave: 'drop',
})

export const KNOWN_VERBS = [
  'look', 'go', 'take', 'drop', 'inventory', 'examine', 'open', 'close', 'unlock', 'lock',
  'light', 'extinguish', 'read', 'put', 'wait', 'score', 'save', 'restore', 'restart',
  'quit', 'help', 'brief', 'verbose', 'say', 'give', 'throw', 'attack', 'eat', 'drink', 'fill',
  'pour', 'push', 'pull', 'move', 'turn', 'climb', 'jump', 'listen', 'smell', 'search', 'use',
]

/** Verbs that do not advance turns. */
export const META_VERBS = ['score', 'save', 'restore', 'restart', 'quit', 'help', 'brief', 'verbose']

export const PREPOSITIONS = ['in', 'on', 'with', 'to', 'at', 'from', 'under'] as const
type Preposition = (typeof PREPOSITIONS)[number]

const NEEDS_OBJECT: Record<string, string> = {
  take: 'take', drop: 'drop', examine: 'examine', open: 'open', close: 'close',
  unlock: 'unlock', lock: 'lock', light: 'light', extinguish: 'put out', read: 'read', put: 'put',
  give: 'give', throw: 'throw', attack: 'attack', eat: 'eat', drink: 'drink', fill: 'fill',
  pour: 'pour', push: 'push', pull: 'pull', move: 'move', turn: 'turn', search: 'search', use: 'use',
}

/** Verbs that take no object: any words after them are ignored. */
const IGNORES_OBJECT = ['jump', 'listen', 'wait']

export const TOKEN_ALIASES: Record<string, string> = Object.assign(Object.create(null), {
  using: 'with', everything: 'all', into: 'in', inside: 'in', onto: 'on', around: 'to', through: 'to',
  beneath: 'under', behind: 'under',
})
/** Words the parser skips: articles, and "of" so that "coil of rope" and "take it out of the box" read plainly. */
export const FILLER_WORDS = ['the', 'a', 'an', 'of']
/** Words that end a printed noun phrase when reading adjectives back out of the room and item text. */
const PHRASE_BREAKS = ['the', 'a', 'an', 'some', 'of', '|']
const SELF_WORDS = ['me', 'myself', 'self', 'yourself']
/** Words that say how many of a thing: before a noun they are dropped ("ring all bells" is "ring bells"). */
export const QUANTIFIERS = ['all', 'every', 'each', 'both']
const CLAUSE_WORDS = ['and', 'then']
const TURN_LINKS = ['to', 'toward', 'towards']
const TURN_NO_COMPASS = 'The mirror swings only to the four points of the compass: say which way, such as east.'
const GROUND_WORDS = ['floor', 'ground']
/** "take lantern off the peg", "take crank out of the cabinet": these words say "from" between two things. */
export const REMOVAL_PARTICLES = ['off', 'out']
/** Words that can come before or after an object without adding to it: "take the lantern up", "give away the rope", "put it back". */
export const TRAILING_NOISE = ['off', 'out', 'up', 'down', 'away', 'aside', 'back']
const SIMPLE_ONLY = 'I only understand one simple command at a time.'

function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/['\u2019]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 0 && !FILLER_WORDS.includes(token))
    .map((token) => TOKEN_ALIASES[token] ?? token)
}

/** A noun phrase ends where a particle starts: "the lantern down" and "the lantern down the stairs" both name the lantern. */
function withoutParticles(words: string[]): string[] {
  const at = words.findIndex((word, index) => index > 0 && TRAILING_NOISE.includes(word))
  return at > 0 ? words.slice(0, at) : words
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
}

type NounResult = { ok: true; id: ItemId } | { ok: false; message: string; candidates?: ItemId[] }

/** Text printed in the current room: its text, its name, the lines for items lying in it and what those items say of themselves. */
function sceneryTexts(state: GameState, world: WorldDef, scope: ItemId[]): string[] {
  const room = world.rooms[state.location]
  const description = typeof room.description === 'function' ? room.description(state) : room.description
  const texts = [room.name, description]
  for (const itemId of scope) {
    const item = world.items[itemId]
    if (item.initialText) texts.push(item.initialText)
    if (item.roomText) texts.push(item.roomText)
    // A thing's own text prints its parts too ("its handle socket", "a wooden tag on it"): they are there, but only as parts.
    texts.push(typeof item.description === 'function' ? item.description(state) : item.description)
  }
  return texts
}

/** The words of printed text, lower case, without punctuation. */
function wordsOf(text: string): string[] {
  return text.toLowerCase().replace(/['\u2019]/g, '').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((word) => word.length > 0)
}

/** The phrase as the player typed it: "heap of stones" is echoed with its "of", which the parser skips. */
function typedPhrase(phrase: string[], raw: string): string {
  const typed = wordsOf(raw)
  for (let start = 0; start < typed.length; start += 1) {
    if (typed[start] !== phrase[0]) continue
    const shown = [typed[start]]
    let at = start + 1
    for (const word of phrase.slice(1)) {
      // "heap of stones", "shape of a flame": an "of" and the articles after it are echoed as they were typed.
      const skipped: string[] = []
      while (at < typed.length && FILLER_WORDS.includes(typed[at])) {
        skipped.push(typed[at])
        at += 1
      }
      if (skipped.includes('of')) shown.push(...skipped)
      if (typed[at] !== word) break
      shown.push(word)
      at += 1
    }
    if (shown.filter((word) => !FILLER_WORDS.includes(word)).length === phrase.length) return shown.join(' ')
  }
  return phrase.join(' ')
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
  // The echo names the thing as typed, never the particles or prepositions that came with it ("lantern off" is the lantern).
  const named = phrase.filter((word) => !TRAILING_NOISE.includes(word) && !PREPOSITIONS.includes(word as Preposition))
  const shown = named.length === phrase.length ? typedPhrase(phrase, raw) : (named.length > 0 ? named : phrase).join(' ')
  // A word that names a portable item is a thing you could carry, so it is simply not here.
  // A word that names only a fixture elsewhere ("bench" is also in the Lens-Grinders' Shop) is scenery when this room
  // prints it. An item that has been used up (it lies 'nowhere', like a rope tied for good) is still printed by the
  // room, so its word is scenery too. A phrase the room prints whole ("green light", "bowl of rough glass") is
  // scenery even when its last word also names something portable.
  const namesRealItem = Object.values(world.items).some(
    (item) => item.portable && item.nouns.includes(head) && state.items[item.id] !== 'nowhere',
  )
  if (hasLight(state, world)) {
    const texts = sceneryTexts(state, world, scope)
    const words = new Set(texts.flatMap((text) => wordsOf(text)))
    const mentioned = words.has(head) || words.has(`${head}s`) || (singular(head) !== null && words.has(singular(head) as string))
    const printedWhole = named.length > 1 && texts.some((text) => ` ${wordsOf(text).filter((word) => !FILLER_WORDS.includes(word)).join(' ')} `.includes(` ${named.join(' ')} `))
    if (printedWhole || (mentioned && !namesRealItem)) {
      const looking = ['examine', 'read', 'search', 'look'].includes(verb)
      return { ok: false, message: looking ? `You see nothing special about the ${shown}.` : `The ${shown} is just part of the scenery.` }
    }
  }
  return { ok: false, message: `You can't see any ${shown} here.` }
}

/**
 * The words printed just before an item's noun in its own text ("a small brass key", "the tall ivory candle"),
 * so the phrase the game prints can be typed back even when the world lists no such adjective. A lit light is "lit".
 */
function printedModifiers(item: ItemDef, state: GameState, world: WorldDef): Set<string> {
  const description = typeof item.description === 'function' ? item.description(state) : item.description
  const room = world.rooms[state.location]
  const roomText = typeof room.description === 'function' ? room.description(state) : room.description
  const modifiers = new Set<string>()
  if (item.light && state.lit.includes(item.id)) {
    modifiers.add('lit')
    modifiers.add('burning')
  }
  // The thing's own text is read both ways. The room's text is read forwards only: "a woman of lamplight and patience"
  // says what she is made of, but the words before a noun there belong to whatever the room is printing ("a soft green
  // light" is the moths, "a bowl of rough glass" is the bowl), so they are the thing's adjectives only when the world
  // lists them.
  const texts: Array<[string, boolean]> = [
    [item.name, false], [description, false], [item.initialText ?? '', false], [item.roomText ?? '', false], [roomText, true],
  ]
  for (const [text, forwardOnly] of texts) {
    const words = text
      .toLowerCase()
      .replace(/['\u2019]/g, '')
      .replace(/[.,;:!?()\n]/g, ' | ')
      .replace(/[^a-z0-9|\s]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 0)
    words.forEach((word, index) => {
      if (!item.nouns.includes(word)) return
      for (let back = index - 1; !forwardOnly && back >= 0 && index - back <= 4 && !PHRASE_BREAKS.includes(words[back]); back -= 1) {
        modifiers.add(words[back])
      }
      // "a crown of white metal", "a link of gold": what it is made of describes it too.
      if (words[index + 1] === 'of') {
        for (let ahead = index + 2; ahead <= index + 3 && ahead < words.length && !PHRASE_BREAKS.includes(words[ahead]); ahead += 1) {
          modifiers.add(words[ahead])
        }
      }
    })
  }
  return modifiers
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
  if (candidates.length > 0 && modifiers.length === 0) {
    // "search glass" with the hand-glass in hand: glass is also the shards' adjective, so both are meant.
    const described = scope.filter((itemId) => !candidates.includes(itemId) && world.items[itemId].adjectives?.includes(head))
    candidates = [...candidates, ...described]
  }
  if (candidates.length === 0) {
    // "ring great": the last word is an adjective of exactly what the player means.
    candidates = scope.filter((itemId) => {
      const item = world.items[itemId]
      return item.adjectives?.includes(head) && modifiers.every((word) => item.adjectives?.includes(word) || item.nouns.includes(word))
    })
  }
  if (candidates.length === 0 && head === 'one' && modifiers.length > 0) {
    // "the middle one": the noun is left out, so the adjectives alone say which.
    candidates = scope.filter((itemId) => {
      const item = world.items[itemId]
      return modifiers.every((word) => item.adjectives?.includes(word) || item.nouns.includes(word))
    })
  }
  if (candidates.length === 0 && modifiers.length > 0) {
    // "small brass key": adjectives copied from the text the game printed.
    const wanted = stem === null ? [head] : [head, stem]
    candidates = scope.filter((itemId) => {
      const item = world.items[itemId]
      if (!wanted.some((noun) => item.nouns.includes(noun))) return false
      const printed = printedModifiers(item, state, world)
      return modifiers.every((word) => item.adjectives?.includes(word) || item.nouns.includes(word) || printed.has(word))
    })
  }
  if (candidates.length === 0 && phrase.length >= 2) {
    // "lantern of dented tin", "cage of dark iron": "of" is skipped, so the noun is followed by what it is made of.
    for (let at = phrase.length - 2; at >= 0 && candidates.length === 0; at -= 1) {
      const trailing = phrase.slice(at + 1)
      candidates = scope.filter((itemId) => {
        const item = world.items[itemId]
        if (!item.nouns.includes(phrase[at])) return false
        const printed = printedModifiers(item, state, world)
        const known = (word: string): boolean => item.adjectives?.includes(word) || item.nouns.includes(word) || printed.has(word)
        return phrase.slice(0, at).every(known) && trailing.every(known)
      })
    }
  }
  if (candidates.length === 0) return failedNoun(phrase, verb, tokens, raw, state, world, scope)
  if (candidates.length > 1) {
    const names = candidates.map((itemId) => `the ${bareName(world.items[itemId])}`)
    return { ok: false, message: `Which do you mean, ${joinNames(names)}?`, candidates }
  }
  return { ok: true, id: candidates[0] }
}

function missingObject(verb: string): string {
  return `What do you want to ${NEEDS_OBJECT[verb] ?? verb}?`
}

/** A failed parse that asks a question. The answer replaces nothing: it goes between `before` and `after`. */
function asking(message: string, before: string[], after: string[], candidates?: ItemId[]): ParseResult {
  const pending: PendingPrompt = { raw: [...before, ...after].join(' '), before: before.join(' '), after: after.join(' '), candidates: candidates ?? null }
  return { ok: false, message, pending }
}

export function parse(input: string, state: GameState, world: WorldDef): ParseResult {
  const raw = input.trim()
  let tokens = tokenize(raw)
  if (tokens.length === 0) return { ok: false, message: 'I beg your pardon?' }

  // "pick lantern up" is "take lantern", "fill the lantern up" is "fill the lantern", "pick the lantern up off the peg" is
  // "take lantern off the peg": the particle can follow the object.
  // The "up" ends the object: nothing after it, or a joiner ("off the peg", "out of the cabinet", "into the vat").
  const upAt = tokens.findIndex(
    (token, index) => index >= 2 && token === 'up' && (index === tokens.length - 1 || [...PREPOSITIONS, ...REMOVAL_PARTICLES].includes(tokens[index + 1])),
  )
  const lifted = upAt > 0 ? PHRASES.find((entry) => entry.words[0] === tokens[0] && entry.words[1] === 'up') : undefined
  if (lifted) tokens = [lifted.verb, ...tokens.slice(1, upAt), ...tokens.slice(upAt + 1)]

  // "set the lantern down" is "put the lantern down".
  if (tokens.length > 2 && tokens[0] === 'set' && tokens[tokens.length - 1] === 'down') {
    tokens = ['put', ...tokens.slice(1)]
  }

  const particle = TRAILING_PARTICLES.find((entry) => tokens.length > 2 && entry.firsts.includes(tokens[0]) && tokens[tokens.length - 1] === entry.last)
  if (particle) tokens = [particle.verb, ...tokens.slice(1, -1)]

  // Bare direction, or "go <dir>".
  if (tokens.length === 1 && DIRECTION_WORDS[tokens[0]]) {
    return { ok: true, command: { verb: 'go', direction: DIRECTION_WORDS[tokens[0]], raw } }
  }

  let verb: string | null = null
  let restStart = 0
  let rest = tokens
  const phrase = PHRASES.find((entry) => entry.words.every((word, index) => tokens[index] === word))
  if (phrase) {
    verb = phrase.verb
    restStart = phrase.words.length
    rest = tokens.slice(restStart)
  } else {
    const first = tokens[0]
    const worldVerb = world.vocabulary && Object.hasOwn(world.vocabulary, first) ? world.vocabulary[first] : undefined
    const canonical = worldVerb ?? VERB_SYNONYMS[first] ?? first
    if (KNOWN_VERBS.includes(canonical) || worldVerb !== undefined || canonical === 'descend' || canonical === 'ascend') {
      verb = canonical
      restStart = 1
      rest = tokens.slice(restStart)
    }
  }
  if (verb === null) return { ok: false, message: `I don't know the word "${tokens[0]}".` }

  // "descend" and "ascend" are "go down" and "go up".
  if ((verb === 'descend' || verb === 'ascend') && rest.length === 0) {
    return { ok: true, command: { verb: 'go', direction: verb === 'descend' ? 'down' : 'up', raw } }
  }

  // "descend the rope" and "ascend into the shaft": the verb says the way.
  if ((verb === 'descend' || verb === 'ascend') && rest.length > 0) {
    return { ok: true, command: { verb: 'go', direction: verb === 'descend' ? 'down' : 'up', raw } }
  }

  // "climb down" and "go down" are the same.
  if (verb === 'climb' && rest.length === 1 && DIRECTION_WORDS[rest[0]]) {
    return { ok: true, command: { verb: 'go', direction: DIRECTION_WORDS[rest[0]], raw } }
  }

  // "climb down the rope" and "go down the shaft": the way is the direction word.
  if ((verb === 'climb' || verb === 'go') && rest.length > 1 && (rest[0] === 'up' || rest[0] === 'down')) {
    return { ok: true, command: { verb: 'go', direction: DIRECTION_WORDS[rest[0]], raw } }
  }

  // "move east" and "walk to the east" are plain moves.
  if (verb === 'move' && rest.length === 1 && DIRECTION_WORDS[rest[0]]) verb = 'go'
  if (verb === 'go' && rest.length === 2 && ['to', 'toward', 'towards'].includes(rest[0])) rest = rest.slice(1)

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
  // "look around" (the alias turns "around" into "to") is plain "look"; "look through window" examines the window.
  // "search through shards" and "search inside hearth" search the thing named.
  if (verb === 'search' && rest.length > 1 && (rest[0] === 'to' || rest[0] === 'in' || rest[0] === 'under')) rest = rest.slice(1)
  if (verb === 'look' && rest.length > 0) {
    const objectWords = PREPOSITIONS.includes(rest[0] as Preposition) || rest[0] === 'about' ? rest.slice(1) : rest
    if (objectWords.length === 0) return { ok: true, command: { verb: 'look', raw } }
    verb = 'examine'
    rest = objectWords
  }

  // "put lantern down", "put it back", "put lantern on the floor" and "drop lantern on the ground" are all "drop lantern".
  if ((verb === 'put' || verb === 'drop') && rest.length > 1) {
    const last = rest[rest.length - 1]
    // "put a light on the floor of the choir": whatever follows the floor only says where.
    const groundAt = rest.findIndex((token, index) => index >= 2 && GROUND_WORDS.includes(token) && ['on', 'in'].includes(rest[index - 1]))
    if (last === 'down' || last === 'here' || last === 'back') {
      rest = rest.slice(0, -1)
      verb = 'drop'
    } else if (groundAt >= 0) {
      rest = rest.slice(0, groundAt - 1)
      verb = 'drop'
    }
  }

  // "take up the lantern", "give away the rope": a particle between the verb and the object adds nothing.
  if (rest.length > 1 && TRAILING_NOISE.includes(rest[0])) rest = rest.slice(1)

  // "carry the lantern in": the way in is where you are, so it only says where the thing goes with you.
  if (verb === 'take' && rest.length > 1 && rest[rest.length - 1] === 'in') rest = rest.slice(0, -1)

  // "give the shade the lantern" has the recipient first: find the split where both halves name something.
  if (verb === 'give' && rest.length >= 2 && !rest.some((token) => PREPOSITIONS.includes(token as Preposition))) {
    const reachable = itemsInScope(state, world)
    for (let split = 1; split < rest.length; split += 1) {
      const recipient = resolveNoun(rest.slice(0, split), state, world, reachable, verb, tokens, raw)
      const gift = resolveNoun(rest.slice(split), state, world, reachable, verb, tokens, raw)
      if (recipient.ok && gift.ok) {
        rest = [...rest.slice(split), 'to', ...rest.slice(0, split)]
        break
      }
    }
  }

  // "drop all items", "take all the things" are "drop all", "take all".
  if ((verb === 'take' || verb === 'drop') && rest.length === 2 && rest[0] === 'all' && ['items', 'things', 'stuff', 'objects'].includes(rest[1])) rest = ['all']
  // "ring all bells", "x every bell", "put both candles on the floor": a quantifier before a noun adds nothing to the noun.
  // A bare "all" (and "all from the cabinet") keeps its meaning.
  rest = rest.filter(
    (token, index) =>
      !QUANTIFIERS.includes(token) ||
      index === rest.length - 1 ||
      !(index === 0 || PREPOSITIONS.includes(rest[index - 1] as Preposition)) ||
      PREPOSITIONS.includes(rest[index + 1] as Preposition) ||
      TRAILING_NOISE.includes(rest[index + 1]),
  )
  // "pull the sheet aside" and "pull the dust sheet off" are "pull the sheet".
  if ((verb === 'move' || verb === 'pull' || verb === 'push') && rest.length >= 2 && ['aside', 'off', 'away'].includes(rest[rest.length - 1])) rest = rest.slice(0, -1)
  // "turn the wheel clockwise" is "turn the wheel".
  if (verb === 'turn' && rest.length >= 2 && ['clockwise', 'counterclockwise', 'anticlockwise'].includes(rest[rest.length - 1])) rest = rest.slice(0, -1)
  const command: ParsedCommand = { verb, raw }
  if (rest.length === 0) {
    if (verb in NEEDS_OBJECT) return asking(missingObject(verb), tokens, [])
    return { ok: true, command }
  }

  // "turn mirror west" and "turn mirror to the west": the direction rides along on the command.
  // "turn mirror to face east" works too; "turn mirror to face it" says a compass word is needed.
  if (verb === 'turn' && rest.length >= 2 && TURN_LINKS.includes(rest[rest.length - 1]) && !DIRECTION_WORDS[rest[rest.length - 2]]) {
    rest = rest.slice(0, -1)
  }
  if (verb === 'turn' && rest.length >= 2) {
    const facing = DIRECTION_WORDS[rest[rest.length - 1]]
    const linkAt = rest.findIndex((token, index) => index > 0 && TURN_LINKS.includes(token))
    if (!facing && linkAt > 0) return { ok: false, message: TURN_NO_COMPASS }
    if (facing) {
      command.direction = facing
      rest = rest.slice(0, -1)
      if (rest[rest.length - 1] === 'face') rest = rest.slice(0, -1)
      if (TURN_LINKS.includes(rest[rest.length - 1])) rest = rest.slice(0, -1)
      if (rest.length === 0) return asking(missingObject(verb), tokens.slice(0, restStart), tokens.slice(restStart))
    }
  }

  // "take lantern off the peg" and "take crank out of the cabinet" are "take lantern from peg".
  if (rest.length > 2) {
    rest = rest.map((token, index) => (index > 0 && index < rest.length - 1 && REMOVAL_PARTICLES.includes(token) ? 'from' : token))
  }

  // Split "<direct> <preposition> <indirect>".
  const splitAt = rest.findIndex((token) => PREPOSITIONS.includes(token as Preposition))
  let directPhrase = rest
  let indirectPhrase: string[] = []
  if (splitAt >= 0) {
    directPhrase = rest.slice(0, splitAt)
    indirectPhrase = rest.slice(splitAt + 1)
    command.preposition = rest[splitAt] as Preposition
    // "take the lantern down from the peg": a particle after either object adds nothing.
    directPhrase = withoutParticles(directPhrase)
    indirectPhrase = withoutParticles(indirectPhrase)
    if (directPhrase.length === 0) {
      return asking(missingObject(verb), tokens.slice(0, restStart), tokens.slice(restStart))
    }
    if (indirectPhrase.length === 0) return asking(missingObject(verb), tokens, [])
  } else {
    // "take the lantern up", "pour the lantern out": a particle after the object adds nothing.
    directPhrase = withoutParticles(directPhrase)
  }

  const scope = itemsInScope(state, world)
  // In the dark a hand can still find a light source lying on the floor.
  if (verb === 'take' && !hasLight(state, world)) {
    for (const itemId of itemsAt(state, world, state.location)) {
      if (world.items[itemId].light && !scope.includes(itemId)) scope.push(itemId)
    }
  }
  if (directPhrase.length === 1 && directPhrase[0] === 'all') {
    if (verb === 'take' || verb === 'drop') command.all = true
    else return { ok: false, message: `You can't ${verb} everything at once.` }
  } else {
    // Dropping, throwing, putting and giving are about what is carried: "drop glass" is the glass in hand.
    const carried = ['drop', 'throw', 'put', 'give'].includes(verb) ? inventoryReach(state, world) : []
    const inHand = carried.length > 0 ? resolveNoun(directPhrase, state, world, carried, verb, tokens, raw) : null
    const direct = inHand?.ok ? inHand : resolveNoun(directPhrase, state, world, scope, verb, tokens, raw)
    if (!direct.ok && !direct.candidates && verb === 'climb' && direct.message !== SIMPLE_ONLY && indirectPhrase.length === 0) {
      // "climb rope" or "climb the shaft" where the rope and the shaft are only scenery: the way is up or down.
      const ways = (['up', 'down'] as const).filter((way) => world.rooms[state.location].exits[way] !== undefined)
      if (ways.length === 1) return { ok: true, command: { verb: 'go', direction: ways[0], raw } }
      if (ways.length === 2) return { ok: false, message: 'Do you want to climb up or down? Say which: climb up, or climb down.' }
    }
    if (!direct.ok) {
      if (!direct.candidates) return direct
      return asking(direct.message, tokens.slice(0, restStart), tokens.slice(restStart + directPhrase.length), direct.candidates)
    }
    command.direct = direct.id
  }
  const fromPhrase = command.preposition === 'from'
  if (indirectPhrase.length > 0) {
    const indirect = resolveNoun(indirectPhrase, state, world, scope, verb, tokens, raw)
    const takingFrom = fromPhrase && (verb === 'take' || verb === 'move')
    if (indirect.ok) {
      command.indirect = indirect.id
    } else if (takingFrom && !indirect.candidates) {
      // "take lantern from peg": the peg is only where the thing lies, so the thing is simply taken.
      delete command.preposition
    } else {
      if (!indirect.candidates) return indirect
      const end = restStart + splitAt + 1 + indirectPhrase.length
      return asking(indirect.message, tokens.slice(0, restStart + splitAt + 1), tokens.slice(end), indirect.candidates)
    }
  }

  // "remove the crank from the cabinet" is "take": lifting something out is taking it, unless it is fixed in place.
  if (verb === 'move' && fromPhrase && command.direct !== undefined && world.items[command.direct].portable) {
    command.verb = 'take'
  }

  // "use key on cabinet" unlocks; "use crank on winch" puts the one into the other.
  if (verb === 'use') {
    if (command.indirect === undefined || command.direct === undefined) {
      return asking(`What do you want to use ${command.direct === undefined ? 'it' : `the ${bareName(world.items[command.direct])}`} on?`, [...tokens, 'on'], [])
    }
    const { direct, indirect } = command
    const keyOnLock = world.items[indirect].container?.keyId === direct
    const lockOnKey = world.items[direct].container?.keyId === indirect
    if (keyOnLock || lockOnKey) {
      command.verb = 'unlock'
      command.direct = keyOnLock ? indirect : direct
      command.indirect = keyOnLock ? direct : indirect
      command.preposition = 'with'
    } else {
      command.verb = 'put'
      command.preposition = 'in'
    }
    return { ok: true, command }
  }
  if (verb === 'put' && command.indirect === undefined) {
    return asking(`Where do you want to put the ${bareName(world.items[command.direct as ItemId])}?`, [...tokens, 'in'], [])
  }
  const lockable = command.direct !== undefined && world.items[command.direct].container?.keyId !== undefined
  if ((verb === 'unlock' || verb === 'lock') && command.indirect === undefined && (lockable || command.direct === undefined)) {
    return asking(`What do you want to ${verb} it with?`, [...tokens, 'with'], [])
  }
  return { ok: true, command }
}
