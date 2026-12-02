// Mechanical phrasing check for Lanternfall, driven by the real parser and the real engine.
//
// Claim: the phrases the game prints can be typed back, every verb form the parser lists means what it says, the
// actions the walkthrough needs can be said the way the game's own clues say them, and no reply echoes a mangled
// phrase. Every case is derived from the world (items, rooms, variants, messages, walkthrough) and from the parser's
// own tables, so new text is covered without editing this file.
//
// The generator reads the text with its own extraction on purpose. It does not call the parser's printedModifiers or
// tokenize: a parser bug that empties those would otherwise empty the cases too and the check would pass on nothing.
//
// Default run (npm test) uses the full set when it is fast. `npm run check:phrasing` sets PHRASING_CHECK=full and adds
// the largest sweep (every verb, noun, preposition, noun combination in every room). PHRASING_REPORT=1 prints counts.
import { afterAll, describe, expect, it } from 'vitest'
import { moveItem, parse, setFlag, setFuel } from '../index.ts'
import type { Engine, GameState, ItemDef, ItemId, ParseResult } from '../index.ts'
import {
  FILLER_WORDS, KNOWN_VERBS, PHRASES, PREPOSITIONS, QUANTIFIERS, REMOVAL_PARTICLES, TOKEN_ALIASES, TRAILING_NOISE, TRAILING_PARTICLES,
  VERB_SYNONYMS,
} from '../parser.ts'
import { bareName, hasLight, itemsInScope } from '../state.ts'
import { ENDING, ITEM_TEXT, MESSAGES, ROOM_TEXT, ROOM_VARIANTS } from '../worlds/lanternfall/prose.ts'
import { lanternfallWorld } from '../worlds/lanternfall/index.ts'
import { vocabulary } from '../worlds/lanternfall/hooks.ts'
import { WALKTHROUGH_COMMANDS, newLanternfall, teleport } from './lanternfall-support.ts'

const FULL = process.env.PHRASING_CHECK === 'full'
const REPORT = process.env.PHRASING_REPORT === '1'
const engine: Engine = newLanternfall()
const world = lanternfallWorld
const ITEM_IDS = Object.keys(world.items)
const ROOM_IDS = Object.keys(world.rooms)

const counts = { phrases: 0, commands: 0 }

// ---------- reading the printed text (the test's own extraction) ----------

/** Words that end a printed noun phrase when reading it backwards from its noun. */
const BREAK_WORDS = new Set([
  'the', 'a', 'an', 'some', 'its', 'every', 'each', 'this', 'that', 'these', 'those', 'your', 'my', 'his', 'her',
  'their', 'any', 'no', 'and', 'or', 'but', 'with', 'without', 'in', 'on', 'at', 'to', 'from', 'under', 'over', 'by',
  'into', 'onto', 'through', 'toward', 'towards', 'for', 'of', 'is', 'are', 'was', 'were', 'has', 'have', 'had', 'as',
  'it', 'you', 'then', 'than', 'while', 'where', 'when', 'if', 'not', 'one', 'two', 'three', 'four', 'nine', 'eleven',
  'lies', 'lie', 'hangs', 'hang', 'stands', 'stand', 'sits', 'sit', 'holds', 'hold', 'bears', 'carries', 'wants',
  'waits', 'calls', 'bids', 'sends', 'keeps', 'keep', 'shows', 'show', 'leads', 'runs', 'sets', 'set', 'draped',
  'drape', 'bound', 'cut', 'wound', 'hung', 'kept', 'put', 'bring', 'take', 'carry', 'ring', 'turn', 'fill', 'light',
  'fills', 'find', 'see', 'there', 'here', 'so', 'once', 'still', 'only', 'just', 'now', 'up', 'down', 'out', 'off',
])
/** The one word that may not break a phrase read forwards: "a coil of rope", "a pane of amber glass". */
const MAX_BACK = 4
/** Nouns that are pronouns: they name a thing by who it is, never with adjectives. */
const PRONOUNS = ['her']
const MAX_AHEAD = 3

function clausesOf(text: string): string[][] {
  return text
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/-/g, ' ')
    .split(/[.,;:!?()\n"|]+/)
    .map((clause) => clause.split(/[^a-z0-9]+/).filter((word) => word.length > 0))
    .filter((words) => words.length > 0)
}

interface Printed {
  phrase: string
  head: string
  /** "coil of rope": the noun comes first and what it is made of follows. */
  ofForm: boolean
}

/** Every noun phrase printed in `text` that ends in one of `nouns`, plus "noun of X" forms. */
function phrasesIn(text: string, nouns: string[]): Printed[] {
  const found = new Map<string, Printed>()
  for (const words of clausesOf(text)) {
    words.forEach((word, index) => {
      if (!nouns.includes(word)) return
      const back: string[] = []
      // A pronoun ("brought to her") stands alone: the words before it belong to another phrase.
      for (let before = index - 1; !PRONOUNS.includes(word) && before >= 0 && index - before <= MAX_BACK && !BREAK_WORDS.has(words[before]); before -= 1) {
        back.unshift(words[before])
      }
      const plain = [...back, word].join(' ')
      found.set(plain, { phrase: plain, head: word, ofForm: false })
      if (words[index + 1] === 'of') {
        const ahead: string[] = []
        for (let after = index + 2; after < words.length && after <= index + 1 + MAX_AHEAD && !BREAK_WORDS.has(words[after]); after += 1) {
          ahead.push(words[after])
        }
        if (ahead.length > 0) {
          const long = [...back, word, 'of', ...ahead].join(' ')
          found.set(long, { phrase: long, head: word, ofForm: true })
        }
      }
    })
  }
  return [...found.values()]
}

/** "a great one", "the middle one": the noun is left out and the adjectives alone say which. */
function oneForms(text: string): string[] {
  const found = new Set<string>()
  for (const words of clausesOf(text)) {
    words.forEach((word, index) => {
      if (word !== 'one' || index === 0) return
      const back: string[] = []
      for (let before = index - 1; before >= 0 && index - before <= 2 && !BREAK_WORDS.has(words[before]); before -= 1) {
        back.unshift(words[before])
      }
      if (back.length > 0) found.add([...back, 'one'].join(' '))
    })
  }
  return [...found]
}

/** Lower case words without articles: how a typed command and its echo are compared. */
function plainWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['\u2019]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 0 && !['the', 'a', 'an'].includes(word))
}

function wordsOfText(text: string): Set<string> {
  return new Set(clausesOf(text).flat())
}

function textOfDescription(description: string | ((state: GameState) => string), state: GameState): string {
  return typeof description === 'function' ? description(state) : description
}

// ---------- states ----------

function startState(): GameState {
  return engine.start(1).state
}

/** The walkthrough on seed 1: the state before each command, then the state after the last. */
const WALK_STATES: GameState[] = (() => {
  const states = [startState()]
  for (const command of WALKTHROUGH_COMMANDS) {
    states.push(engine.step(states[states.length - 1], command).state)
  }
  return states
})()

/** The room where an item is first met: where it starts, or where the walkthrough first reveals it. */
const HOME_ROOM: Record<ItemId, string> = (() => {
  const homes: Record<ItemId, string> = {}
  const place = (itemId: ItemId, location: string, player: string): void => {
    if (homes[itemId] !== undefined) return
    if (Object.hasOwn(world.rooms, location)) homes[itemId] = location
    else if (location === 'inventory') homes[itemId] = player
    else if (location.startsWith('in:') && homes[location.slice(3)] !== undefined) homes[itemId] = homes[location.slice(3)]
  }
  for (const state of WALK_STATES) {
    for (let round = 0; round < 2; round += 1) {
      for (const itemId of ITEM_IDS) place(itemId, state.items[itemId], state.location)
    }
  }
  return homes
})()

function lightUp(state: GameState, itemId: ItemId): GameState {
  const carried = moveItem(state, itemId, 'inventory')
  return setFuel({ ...carried, lit: carried.lit.includes(itemId) ? carried.lit : [...carried.lit, itemId] }, itemId, 400)
}

interface SandboxOptions {
  placed?: ItemId[]
  carried?: ItemId[]
  /** Start from this state instead of a new game (a puzzle solved, a keeping home). */
  base?: GameState
  /** Carry the lit lantern (default). Without it a candle is lit only when the room would otherwise be dark. */
  lantern?: boolean
}

/** A lit light in hand, in `room`, with `placed` brought into that room and `carried` in hand (a light is lit). */
function sandbox(room: string, options: SandboxOptions = {}): GameState {
  const base = teleport(options.base ?? startState(), room)
  let current = options.lantern === false ? base : lightUp(base, 'lantern')
  for (const itemId of options.placed ?? []) {
    if (itemId !== 'lantern') current = moveItem(current, itemId, room)
  }
  for (const itemId of options.carried ?? []) current = moveItem(current, itemId, 'inventory')
  for (const itemId of [...(options.placed ?? []), ...(options.carried ?? [])]) {
    if (world.items[itemId].light && !current.lit.includes(itemId)) current = lightUp(moveItem(current, itemId, current.items[itemId]), itemId)
  }
  if (!hasLight(current, world)) current = lightUp(current, 'tallow_candle')
  return current
}

/**
 * The fullest state a player can be in: the lit lantern and every other portable thing in hand, and the room's own
 * fixtures in place. A phrase that wrongly names a portable only shows up when the portable is in reach.
 */
function fullState(room: string, base?: GameState): GameState {
  const portables = ITEM_IDS.filter((itemId) => world.items[itemId].portable)
  const fixtures = ITEM_IDS.filter((itemId) => !world.items[itemId].portable && HOME_ROOM[itemId] === room)
  return sandbox(room, { base, placed: fixtures, carried: portables })
}

/** States that between them print every room variant: the walkthrough, plus the ones it never visits. */
const CANDIDATE_STATES: GameState[] = (() => {
  const states = [...WALK_STATES]
  const last = WALK_STATES[WALK_STATES.length - 1]
  const treasures = ITEM_IDS.filter((itemId) => world.items[itemId].treasure)
  const solved = Object.keys(last.flags).filter((key) => key.startsWith('puzzle:'))
  let everything = startState()
  for (const key of solved) everything = setFlag(everything, key, true)
  states.push(everything)
  for (const key of solved) states.push(setFlag(startState(), key, true))
  for (const count of [0, 1, 4, 8, treasures.length]) {
    states.push({ ...startState(), awarded: treasures.slice(0, count).map((itemId) => `treasure:${itemId}`) })
  }
  states.push(setFlag(startState(), 'won', true))
  states.push({ ...lightUp(startState(), 'lantern'), items: { ...lightUp(startState(), 'lantern').items, lantern: 'moth_choir' } })
  states.push({ ...startState(), items: { ...startState().items, amber_pane: 'grinders_shop', last_link: 'wreck_hall' } })
  return states
})()

/** Every puzzle solved: the state in which the game prints the "after" text. */
const SOLVED_STATE: GameState = CANDIDATE_STATES[WALK_STATES.length]

interface RoomVariant {
  text: string
  state: GameState
}

/** Each distinct full description a room prints, with a state (lit, player inside) that prints it. */
function roomVariants(roomId: string): RoomVariant[] {
  const found = new Map<string, GameState>()
  for (const candidate of CANDIDATE_STATES) {
    const state = sandbox(roomId, { base: candidate, lantern: false })
    const text = textOfDescription(world.rooms[roomId].description, state)
    if (!found.has(text)) found.set(text, state)
  }
  return [...found.entries()].map(([text, state]) => ({ text, state }))
}

// ---------- parse helpers ----------

interface Projection {
  verb?: string
  direct?: string
  indirect?: string
  preposition?: string
  direction?: string
  all?: boolean
  text?: string
  failed?: string
}

function project(result: ParseResult): Projection {
  if (!result.ok) return { failed: result.message }
  const { verb, direct, indirect, preposition, direction, all, text } = result.command
  return { verb, direct, indirect, preposition, direction, all, text }
}

const failures: string[] = []
/** Words the parser reads as something other than a noun: a clause break, a pronoun, "of". */
const UNTYPEABLE = new Set(['of', 'and', 'then', 'it', 'me', 'myself', 'self', 'yourself', 'all', 'everything', 'to', 'toward', 'towards', 'in', 'on', 'at', 'from', 'with', 'under', 'into', 'inside', 'onto', 'around', 'through', 'beneath', 'behind', 'using', 'out', 'off', 'up', 'down', 'away', 'aside', 'back'])
const MANGLE_WORDS = ['off', 'out', 'from', 'in', 'on', 'to', 'with', 'under', 'at', 'up', 'down', 'away', 'aside', 'back']
const ECHO = /the (.+) is just part of the scenery|nothing special about the (.+)\.|can't see any (.+) here/

/**
 * Reply hygiene: a reply that quotes a noun phrase must not carry a preposition or particle inside it, and must not
 * be a lie: if the quoted words, typed alone, name something in reach, the first reply was wrong.
 */
function checkEcho(command: string, reply: string, state: GameState): void {
  const match = ECHO.exec(reply)
  if (!match) return
  const quoted = match[1] ?? match[2] ?? match[3]
  const stray = quoted.split(' ').filter((word) => MANGLE_WORDS.includes(word))
  if (stray.length > 0) failures.push(`echo: "${command}" -> ${reply}`)
  // A quantifier ("all bells", "every bell") is not part of the noun: a reply never quotes it as one. A quantifier typed
  // alone ("x every", a word the room prints) is the whole phrase, not a modifier.
  const quotedWords = quoted.split(' ')
  if (quotedWords.length > 1 && quotedWords.some((word) => QUANTIFIERS.includes(word))) failures.push(`echo: "${command}" -> ${reply} (quotes a quantifier)`)
  // The echo says what the player typed: the quoted words are in the command, in that order, with nothing dropped but
  // an article ("heap of stones" is not "heap stones").
  const typed = ` ${plainWords(command).join(' ')} `
  if (!typed.includes(` ${plainWords(quoted).join(' ')} `)) failures.push(`echo: "${command}" -> ${reply} (not what was typed)`)
  const again = parse(`x ${quoted}`, state, world)
  if (again.ok && again.command.direct !== undefined && itemsInScope(state, world).includes(again.command.direct)) {
    failures.push(`echo: "${command}" -> ${reply} (but "x ${quoted}" names ${again.command.direct}, which is here)`)
  }
}

function attempt(command: string, state: GameState): ParseResult {
  counts.commands += 1
  const result = parse(command, state, world)
  if (!result.ok) checkEcho(command, result.message, state)
  return result
}

/** The phrase must name `wanted`, or be a which-do-you-mean that lists it. `allowed` are the other things it may name. */
function namesItem(result: ParseResult, wanted: ItemId, allowed: ItemId[] = [wanted]): string | null {
  if (result.ok) {
    return result.command.direct !== undefined && allowed.includes(result.command.direct) ? null : `resolved to ${String(result.command.direct)}`
  }
  if (result.pending?.candidates?.includes(wanted)) return null
  return result.message
}

function noteFailure(kind: string, command: string, problem: string): void {
  failures.push(`${kind}: "${command}" -> ${problem}`)
}

function failuresOf(kind: string): string[] {
  return failures.filter((line) => line.startsWith(`${kind}`))
}

// ---------- claim 1: printed item phrases ----------

type SourceKind = 'own' | 'room' | 'readable' | 'message'

interface Source {
  kind: SourceKind
  label: string
  text: string
  /** The state the text is printed in (a solved puzzle changes the description), when it is not a new game. */
  state?: GameState
  room?: string
}

function ownSources(item: ItemDef): Source[] {
  const sources: Source[] = [
    { kind: 'own', label: 'name', text: item.name.replace(/^(a|an|the|some)\s+/i, '') },
    { kind: 'own', label: 'initialText', text: item.initialText ?? '' },
    { kind: 'own', label: 'roomText', text: item.roomText ?? '' },
  ]
  const seen = new Set<string>()
  for (const state of CANDIDATE_STATES) {
    const description = textOfDescription(item.description, state)
    if (seen.has(description)) continue
    seen.add(description)
    sources.push({ kind: 'own', label: 'description', text: description, state })
  }
  return sources
}

function sharedSources(itemId: ItemId): Source[] {
  const sources: Source[] = []
  const home = HOME_ROOM[itemId]
  for (const variant of roomVariants(home)) {
    sources.push({ kind: 'room', label: `room ${home}`, text: variant.text, state: variant.state, room: home })
  }
  const brief = ROOM_TEXT[home].brief
  if (brief) sources.push({ kind: 'room', label: `brief ${home}`, text: brief, room: home })
  for (const otherId of ITEM_IDS) {
    const readable = ITEM_TEXT[otherId]?.readable
    if (readable) sources.push({ kind: 'readable', label: `readable ${otherId}`, text: readable })
  }
  for (const [key, line] of Object.entries(MESSAGES)) sources.push({ kind: 'message', label: `MESSAGES.${key}`, text: line })
  ENDING.forEach((line, index) => sources.push({ kind: 'message', label: `ENDING ${index}`, text: line }))
  return sources
}

interface Case {
  itemId: ItemId
  phrase: string
  head: string
  source: Source
}

/** Words the game prints in front of an item's own noun, read with this file's extraction. */
function ownWords(item: ItemDef): Set<string> {
  const words = new Set<string>([...(item.adjectives ?? []), ...item.nouns])
  for (const source of ownSources(item)) {
    for (const printed of phrasesIn(source.text, item.nouns)) printed.phrase.split(' ').forEach((word) => words.add(word))
  }
  return words
}

function printedCases(): Case[] {
  const cases: Case[] = []
  for (const itemId of ITEM_IDS) {
    const item = world.items[itemId]
    const own = ownWords(item)
    for (const source of ownSources(item)) {
      for (const printed of phrasesIn(source.text, item.nouns)) cases.push({ itemId, phrase: printed.phrase, head: printed.head, source })
    }
    // Every noun the world lists, alone and with each adjective the world lists.
    const listed: Source = { kind: 'own', label: 'vocabulary', text: '' }
    for (const noun of item.nouns) {
      cases.push({ itemId, phrase: noun, head: noun, source: listed })
      for (const adjective of item.adjectives ?? []) cases.push({ itemId, phrase: `${adjective} ${noun}`, head: noun, source: listed })
    }
    for (const source of sharedSources(itemId)) {
      for (const printed of phrasesIn(source.text, item.nouns)) {
        if (printed.ofForm && source.kind !== 'room') continue
        const modifiers = printed.phrase.split(' ').slice(0, -1).filter((word) => word !== 'of')
        const explained = modifiers.every((word) => own.has(word))
        const sharing = ITEM_IDS.filter((otherId) => world.items[otherId].nouns.includes(printed.head))
        const unexplainedOk = source.kind === 'readable' ? sharing.length === 1 : false
        if (modifiers.length === 0 || explained || unexplainedOk) cases.push({ itemId, phrase: printed.phrase, head: printed.head, source })
      }
    }
  }
  return cases
}

describe('claim 1: printed item phrases', () => {
  it('names the item the phrase prints, with x, x the and take', () => {
    const cases = printedCases()
    counts.phrases += cases.length
    // A generator that reads nothing would pass on nothing.
    expect(cases.length).toBeGreaterThan(ITEM_IDS.length * 5)
    expect(cases.filter((entry) => entry.source.kind === 'own' && entry.phrase.includes(' of ')).length).toBeGreaterThan(5)
    for (const entry of cases) {
      const item = world.items[entry.itemId]
      // A message or the ledger may be read at any point of the game, so it may be typed back in a new game or a solved one.
      const bases = entry.source.kind === 'message' || entry.source.kind === 'readable' ? [entry.source.state, SOLVED_STATE] : [entry.source.state]
      const commands = [`x ${entry.phrase}`, `x the ${entry.phrase}`]
      if (item.portable) commands.push(`take ${entry.phrase}`, `take the ${entry.phrase}`)
      for (const command of commands) {
        const problems = bases.map((base) => {
          const state = sandbox(entry.source.room ?? HOME_ROOM[entry.itemId], { placed: [entry.itemId], base, lantern: entry.source.kind !== 'room' })
          const sharing = itemsInScope(state, world).filter((itemId) => world.items[itemId].nouns.includes(entry.head))
          // Text that is not the item's own may be about another thing in the room that shares the noun.
          const allowed = entry.source.kind === 'own' ? [entry.itemId] : [...new Set([entry.itemId, ...sharing])]
          return namesItem(attempt(command, state), entry.itemId, allowed)
        })
        if (problems.every((problem) => problem !== null)) noteFailure(`item ${entry.itemId} (${entry.source.label})`, command, String(problems[0]))
      }
    }
    expect(failuresOf('item ')).toEqual([])
  })

  it('never names the wrong thing for a room phrase its adjectives do not explain, and never denies it', () => {
    // Every room prints phrases that end in a noun some portable thing also answers to ("a soft green light" is the moths,
    // "a bowl of rough glass" is the bowl, "a wet stone landing" is the landing). With that thing in hand, typing the phrase
    // back must not name it unless its own words explain every adjective, and must not be denied.
    let looseCount = 0
    for (const roomId of ROOM_IDS) {
      for (const variant of roomVariants(roomId)) {
        const state = fullState(roomId, variant.state)
        for (const itemId of ITEM_IDS) {
          const item = world.items[itemId]
          const known = ownWords(item)
          for (const printed of phrasesIn(variant.text, item.nouns)) {
            // In "soft wax of better years" only the words before the noun are its adjectives.
            const printedWords = printed.phrase.split(' ')
            const modifiers = printed.ofForm ? printedWords.slice(0, printedWords.indexOf(printed.head)) : printedWords.slice(0, -1)
            if (modifiers.length === 0 || modifiers.every((word) => known.has(word))) continue
            looseCount += 1
            const owners = itemsInScope(state, world).filter((candidate) => {
              const other = world.items[candidate]
              const words = ownWords(other)
              return other.nouns.includes(printed.head) && modifiers.every((word) => words.has(word))
            })
            for (const command of [`x ${printed.phrase}`, `take ${printed.phrase}`]) {
              counts.phrases += 1
              const result = attempt(command, state)
              if (result.ok) {
                if (result.command.direct === undefined || !owners.includes(result.command.direct)) {
                  noteFailure(`loose ${roomId}`, command, `resolved to ${String(result.command.direct)}`)
                }
              } else if (result.message.includes("can't see any")) {
                noteFailure(`loose ${roomId}`, command, result.message)
              }
            }
          }
        }
      }
    }
    // A generator that finds no such phrase would pass on nothing.
    expect(looseCount).toBeGreaterThan(20)
    expect(failuresOf('loose ')).toEqual([])
  })

  it('names the bell a printed "<adjective> one" means', () => {
    for (const roomId of ROOM_IDS) {
      for (const variant of roomVariants(roomId)) {
        for (const phrase of new Set(oneForms(variant.text))) {
          counts.phrases += 1
          const placed = ITEM_IDS.filter((itemId) => HOME_ROOM[itemId] === roomId && !world.items[itemId].light)
          const state = sandbox(roomId, { placed, base: variant.state })
          const wanted = phrase.split(' ').slice(0, -1)
          const matching = itemsInScope(state, world).filter((itemId) => {
            const item = world.items[itemId]
            return wanted.every((word) => item.adjectives?.includes(word) || item.nouns.includes(word))
          })
          if (matching.length !== 1) continue
          const problem = namesItem(attempt(`x ${phrase}`, state), matching[0])
          if (problem !== null) noteFailure(`one ${roomId}`, `x ${phrase}`, problem)
        }
      }
    }
    expect(failuresOf('one ')).toEqual([])
  })
})

// ---------- claim 2: printed fixture phrases ----------

/** The nouns of everything that cannot be carried: the world's own list of fixtures. */
const FIXTURE_NOUNS: string[] = [...new Set(ITEM_IDS.filter((itemId) => !world.items[itemId].portable).flatMap((itemId) => world.items[itemId].nouns))]

describe('claim 2: printed fixture phrases', () => {
  it('reaches every room variant the world defines', () => {
    for (const roomId of Object.keys(ROOM_VARIANTS)) {
      const reached = new Set(roomVariants(roomId).map((variant) => variant.text))
      for (const [name, line] of Object.entries(ROOM_VARIANTS[roomId])) {
        expect(reached.has(line), `variant ${roomId}.${name} is never printed by any candidate state`).toBe(true)
      }
    }
  })

  it('never answers "can\'t see any" for a fixture the room prints', () => {
    for (const roomId of ROOM_IDS) {
      for (const variant of roomVariants(roomId)) {
        const printed = wordsOfText(variant.text)
        for (const noun of FIXTURE_NOUNS.filter((candidate) => printed.has(candidate))) {
          counts.phrases += 1
          for (const command of [`x ${noun}`, `x the ${noun}`, `read ${noun}`]) {
            const result = attempt(command, variant.state)
            if (!result.ok && result.message.includes("can't see any")) noteFailure(`fixture ${roomId}`, command, result.message)
          }
        }
      }
    }
    expect(failuresOf('fixture ')).toEqual([])
  })
})

describe('claim 2b: nothing a room or a thing prints is denied', () => {
  it('never answers "can\'t see any" for a word the room, or a thing in reach, prints', () => {
    let tried = 0
    for (const roomId of ROOM_IDS) {
      for (const variant of roomVariants(roomId)) {
        const state = fullState(roomId, variant.state)
        // Carrying everything can change which variant prints, so read what this state prints.
        const texts = [textOfDescription(world.rooms[roomId].description, state)]
        for (const itemId of itemsInScope(state, world)) {
          const item = world.items[itemId]
          texts.push(textOfDescription(item.description, state), item.initialText ?? '', item.roomText ?? '')
        }
        for (const word of new Set(texts.flatMap((text) => plainWords(text)))) {
          if (UNTYPEABLE.has(word) || word.length < 2) continue
          tried += 1
          counts.phrases += 1
          const result = attempt(`x ${word}`, state)
          if (!result.ok && result.message.includes("can't see any")) noteFailure(`printed ${roomId}`, `x ${word}`, result.message)
        }
      }
    }
    expect(tried).toBeGreaterThan(500)
    expect(failuresOf('printed ')).toEqual([])
    expect(failuresOf('echo')).toEqual([])
  })

  it('answers every "<noun> of <words>" a room or a thing prints, naming it as typed', () => {
    let tried = 0
    for (const roomId of ROOM_IDS) {
      for (const variant of roomVariants(roomId)) {
        const state = fullState(roomId, variant.state)
        const texts = [textOfDescription(world.rooms[roomId].description, state)]
        for (const itemId of itemsInScope(state, world)) {
          const item = world.items[itemId]
          texts.push(textOfDescription(item.description, state), item.initialText ?? '', item.roomText ?? '')
        }
        for (const text of texts) {
          for (const words of clausesOf(text)) {
            words.forEach((word, index) => {
              if (word !== 'of' || index === 0 || index + 1 >= words.length) return
              for (const length of [1, 2, 3]) {
                const phrase = [...words.slice(Math.max(0, index - 1), index), 'of', ...words.slice(index + 1, index + 1 + length)]
                if (phrase.some((entry) => UNTYPEABLE.has(entry) && entry !== 'of')) continue
                tried += 1
                counts.phrases += 1
                const result = attempt(`x ${phrase.join(' ')}`, state)
                if (!result.ok && result.message.includes("can't see any")) noteFailure(`of ${roomId}`, `x ${phrase.join(' ')}`, result.message)
              }
            })
          }
        }
      }
    }
    expect(tried).toBeGreaterThan(100)
    expect(failuresOf('of ')).toEqual([])
    expect(failuresOf('echo')).toEqual([])
  })
})

// ---------- claim 3: verb forms ----------

/** The state the verb-form commands run in: a lit lantern and key in hand, and the things the prepositions join. */
const FORMS_STATE = sandbox('lamp_hall', { placed: ['cabinet', 'shade', 'winch'], carried: ['brass_key', 'crank'] })

function sameMeaning(kind: string, left: string, right: string, state: GameState, alternatives: string[] = []): void {
  const wanted = project(attempt(right, state))
  const got = project(attempt(left, state))
  if (JSON.stringify(got) === JSON.stringify(wanted)) return
  if (alternatives.some((alternative) => JSON.stringify(project(attempt(alternative, state))) === JSON.stringify(got))) return
  noteFailure(kind, left, `${JSON.stringify(got)} instead of "${right}" ${JSON.stringify(wanted)}`)
}

/**
 * How to build a command for a verb. "go" wants a direction and "say" some words (no article); a verb that is fine
 * with no object (look, inventory, wait, a magic word) is typed alone; every other verb gets the lantern.
 */
function formsOf(verb: string, canonical: string): string[] {
  if (canonical === 'go') return [`${verb} east`]
  if (canonical === 'say') return [`${verb} hello`]
  if (parse(canonical, FORMS_STATE, world).ok) return [verb]
  return [`${verb} lantern`, `${verb} the lantern`]
}

describe('claim 3: verb forms', () => {
  it('reads every verb synonym and world verb word as its canonical verb', () => {
    const pairs: Array<[string, string]> = [...Object.entries(VERB_SYNONYMS), ...Object.entries(vocabulary)]
    for (const [alias, canonical] of pairs) {
      if (alias === canonical) continue
      counts.phrases += 1
      const aliasForms = formsOf(alias, canonical)
      const canonicalForms = formsOf(canonical, canonical)
      aliasForms.forEach((form, index) => {
        const reply = attempt(form, FORMS_STATE)
        if (!reply.ok && reply.message.startsWith("I don't know the word")) noteFailure('verb', form, reply.message)
        else sameMeaning('verb', form, canonicalForms[index], FORMS_STATE)
      })
    }
    expect(failuresOf('verb')).toEqual([])
  })

  it('still knows the verb words the game\'s text and the playtests have used', () => {
    // The tables above are read as they stand, so a deleted entry would go unnoticed. These are the words players
    // typed in rounds 1 to 6b or that the ledger prints; each must stay a verb.
    const EXPECTED = [
      'get', 'grab', 'carry', 'fetch', 'bring', 'name', 'rotate', 'press', 'inspect', 'check', 'leave', 'refill', 'refuel',
      'dip', 'snuff', 'douse', 'speak', 'shout', 'yell', 'walk', 'run', 'head', 'kill', 'hit', 'fight', 'l', 'x', 'i', 'z',
      'spin', 'ignite', 'relight', 'knot', 'fasten', 'draw', 'fit', 'insert', 'place', 'lay', 'offer', 'hand', 'show',
    ]
    for (const word of EXPECTED) {
      counts.phrases += 1
      const reply = parse(`${word} lantern`, FORMS_STATE, world)
      if (!reply.ok && reply.message.startsWith("I don't know the word")) noteFailure('expected', word, reply.message)
    }
    expect(failuresOf('expected')).toEqual([])
  })

  it('reads every verb phrase as its verb, with the object in either place', () => {
    for (const entry of PHRASES) {
      counts.phrases += 1
      const phrase = entry.words.join(' ')
      for (const article of ['', 'the ']) {
        sameMeaning('phrase', `${phrase} ${article}lantern`, `${entry.verb} ${article}lantern`, FORMS_STATE)
      }
      // "pick lantern up", "turn the lantern on": the particle after the object. A leading verb that takes
      // the particle on its own ("pull the sheet off") may keep its own meaning.
      const [first, last] = entry.words
      if (['up', 'down', 'on', 'off', 'out'].includes(last)) {
        sameMeaning('phrase', `${first} lantern ${last}`, `${entry.verb} lantern`, FORMS_STATE, [`${first} lantern`])
        sameMeaning('phrase', `${first} the lantern ${last}`, `${entry.verb} the lantern`, FORMS_STATE, [`${first} the lantern`])
      }
    }
    expect(failuresOf('phrase')).toEqual([])
  })

  it('reads every trailing particle form as its verb', () => {
    for (const entry of TRAILING_PARTICLES) {
      for (const first of entry.firsts) {
        counts.phrases += 1
        for (const article of ['', 'the ']) {
          sameMeaning('particle', `${first} ${article}lantern ${entry.last}`, `${entry.verb} ${article}lantern`, FORMS_STATE)
        }
      }
    }
    expect(failuresOf('particle')).toEqual([])
  })

  it('reads every preposition alias as its preposition, and "everything" as "all"', () => {
    const templates: Record<string, (word: string) => string> = {
      with: (word) => `unlock cabinet ${word} key`,
      to: (word) => `give lantern ${word} shade`,
      from: (word) => `take key ${word} cabinet`,
    }
    for (const [alias, target] of Object.entries(TOKEN_ALIASES)) {
      counts.phrases += 1
      if (target === 'all') {
        for (const verb of ['take', 'drop']) sameMeaning('alias', `${verb} ${alias}`, `${verb} all`, FORMS_STATE)
        continue
      }
      expect(PREPOSITIONS as readonly string[]).toContain(target)
      const template = templates[target] ?? ((word: string) => `put lantern ${word} cabinet`)
      for (const article of ['', 'the ']) {
        sameMeaning('alias', template(alias).replace(/(cabinet|key|shade)$/, `${article}$1`), template(target).replace(/(cabinet|key|shade)$/, `${article}$1`), FORMS_STATE)
      }
    }
    expect(failuresOf('alias')).toEqual([])
  })

  it('skips every filler word, wherever the player puts it', () => {
    for (const word of FILLER_WORDS) {
      counts.phrases += 1
      sameMeaning('filler', `take ${word} lantern`, 'take lantern', FORMS_STATE)
      sameMeaning('filler', `examine ${word} lantern`, 'examine lantern', FORMS_STATE)
      sameMeaning('filler', `put lantern in ${word} cabinet`, 'put lantern in cabinet', FORMS_STATE)
      sameMeaning('filler', `give lantern to ${word} shade`, 'give lantern to shade', FORMS_STATE)
    }
    expect(failuresOf('filler')).toEqual([])
  })

  it('reads "off", "out" and "out of" between two things as "from"', () => {
    const lodge = teleport(startState(), 'lodge')
    const opened = {
      ...moveItem(sandbox('mould_room'), 'crank', 'in:cabinet'),
      containers: { cabinet: { open: true, locked: false } },
    }
    const removals = [...REMOVAL_PARTICLES, 'from', ...REMOVAL_PARTICLES.map((word) => `${word} of`)]
    for (const word of removals) {
      counts.phrases += 1
      for (const article of ['', 'the ']) {
        // The peg only says where the lantern hangs, so the lantern is simply taken.
        sameMeaning('removal', `take ${article}lantern ${word} ${article}peg`, `take ${article}lantern`, lodge)
        sameMeaning('removal', `get ${article}crank ${word} ${article}cabinet`, 'take crank from cabinet', opened)
      }
    }
    sameMeaning('removal', 'remove crank from cabinet', 'take crank from cabinet', opened)
    // A particle can trail the thing before the joiner: "take the lantern down from the peg", "pick it up off the peg".
    for (const noise of TRAILING_NOISE.filter((word) => !REMOVAL_PARTICLES.includes(word))) {
      for (const word of removals) {
        counts.phrases += 1
        for (const article of ['', 'the ']) {
          sameMeaning('removal', `take ${article}lantern ${noise} ${word} ${article}peg`, `take ${article}lantern`, lodge)
          sameMeaning('removal', `get ${article}crank ${noise} ${word} ${article}cabinet`, 'take crank from cabinet', opened)
        }
      }
    }
    for (const entry of PHRASES.filter((candidate) => candidate.verb === 'take' && candidate.words[1] === 'up')) {
      for (const word of removals) {
        sameMeaning('removal', `${entry.words[0]} the lantern up ${word} the peg`, 'take lantern', lodge, ['take the lantern'])
      }
    }
    expect(failuresOf('removal')).toEqual([])
  })
})

// ---------- claim 4: clued actions ----------

/** What a command changes that matters to the puzzles: flags, scores, containers, what is hidden, fuel. */
function puzzleView(state: GameState): Record<string, unknown> {
  const flags = Object.fromEntries(Object.entries(state.flags).filter(([key]) => !key.startsWith('rat:') && key !== 'deaths:handled'))
  const hidden = ITEM_IDS.filter((itemId) => state.items[itemId] === 'nowhere')
  return { flags, awarded: state.awarded, score: state.score, containers: state.containers, hidden, lit: state.lit }
}

function effectOf(before: GameState, after: GameState): string {
  const left = puzzleView(before)
  const right = puzzleView(after)
  const changed = Object.keys(right).filter((key) => JSON.stringify(left[key]) !== JSON.stringify(right[key]))
  // Fuel burns with the turns, so only a refill counts.
  const refilled = Object.keys(after.fuel).filter((itemId) => after.fuel[itemId] > before.fuel[itemId])
  return JSON.stringify([...changed.map((key) => [key, right[key]]), ...(refilled.length > 0 ? [['refilled', refilled]] : [])])
}

/** Every item the walkthrough moves out of "nowhere" or into a container is part of a step's effect, so the view covers it. */
const NOTHING = JSON.stringify([])

interface Clue {
  /** The verb the game's text uses, when it differs from the walkthrough's. */
  verb?: string
  /** A noun the game's text uses for the thing. */
  noun?: string
  /** The words in the game's text that say it: the test checks they are really printed. */
  quote: string
  /** The verb alone (no object): "carry a flame in and wait". */
  bare?: boolean
  /** Whole commands that follow the clue's words. */
  commands?: string[]
  /** The clue's command also does the next walkthrough step (open with the key unlocks and opens). */
  span?: number
}

/**
 * The words the game's own clue text uses for each puzzle step, by walkthrough command. The step's verb, the
 * nouns the world lists and the printed names are generated; this table is only what the text says in other words,
 * and every quote is checked against the printed text so it cannot drift.
 */
const CLUES: Record<string, Clue[]> = {
  'light lantern': [{ verb: 'light', quote: 'light one you carry', noun: 'light' }],
  'search hearth': [{ verb: 'look under', quote: 'under the hearthstone' }],
  'unlock cabinet with key': [{ verb: 'open', quote: 'keyhole', span: 2 }],
  'melt ice': [{ quote: 'carry a flame in and wait', bare: true, verb: 'wait' }],
  'put crank in winch': [{ verb: 'fit', quote: 'handle socket', noun: 'handle' }],
  'turn wheel': [{ verb: 'draw', quote: 'sluice is drawn', noun: 'sluice' }],
  'say homeward': [{ verb: 'name', quote: 'NAME THE WAY THE LIGHT GOES' }],
  'tie rope': [
    { verb: 'knot', quote: 'knotted through it', commands: ['tie rope to ring', 'tie the rope to the iron ring', 'knot the coil of rope through the iron ring'] },
  ],
  'give lantern to shade': [
    {
      verb: 'bring',
      quote: 'brought to her',
      noun: 'flame',
      commands: ['give lantern to woman', 'give the lit lantern to the old wickmaster', 'give flame to shade', 'bring a flame to her', 'bring the lantern to her', 'give the lantern to her'],
    },
  ],
  'search shards': [{ verb: 'search', quote: 'careful search', noun: 'glass' }],
  'drop lantern': [
    {
      verb: 'put',
      quote: 'PUT A LIGHT ON THE FLOOR OF THE CHOIR',
      commands: ['put lantern on the floor', 'put the lantern on the floor', 'put a light on the floor', 'put a light on the floor of the choir', 'put lantern down', 'set the lantern down', 'leave the lantern on the floor'],
    },
  ],
  'fill lantern': [
    { verb: 'fill', quote: 'A lantern could be filled here', commands: ['fill lantern from vat', 'fill the lantern in the vat', 'fill the lantern with wax', 'fill the lantern with soft wax', 'dip the lantern in the vat'] },
  ],
}

const PRINTED_TEXT: string = [
  ...Object.values(MESSAGES), ...ENDING,
  ...ITEM_IDS.flatMap((itemId) => [ITEM_TEXT[itemId].description, ITEM_TEXT[itemId].readable ?? '', ITEM_TEXT[itemId].initialText ?? '']),
  ...ROOM_IDS.flatMap((roomId) => roomTexts(roomId)),
].join('\n')

function roomTexts(roomId: string): string[] {
  const variants = Object.hasOwn(ROOM_VARIANTS, roomId) ? Object.values(ROOM_VARIANTS[roomId]) : []
  return [ROOM_TEXT[roomId].description, ...variants]
}

/** The words of the typed noun phrases of a walkthrough command: [verb, direct words, preposition, indirect words]. */
function splitCommand(command: string): { verb: string; direct: string; preposition: string; indirect: string } {
  const words = command.split(' ')
  const at = words.findIndex((word, index) => index > 0 && (PREPOSITIONS as readonly string[]).includes(word))
  const end = at < 0 ? words.length : at
  return {
    verb: words[0],
    direct: words.slice(1, end).join(' '),
    preposition: at < 0 ? '' : words[at],
    indirect: at < 0 ? '' : words.slice(at + 1).join(' '),
  }
}

/** Ways to say a thing: every noun the world lists, with "the", with each adjective, the printed name, "<adjective> one". */
function nounForms(itemId: ItemId): string[] {
  const item = world.items[itemId]
  const forms = new Set<string>()
  const bare = bareName(item)
  forms.add(bare)
  for (const noun of item.nouns) {
    forms.add(noun)
    for (const adjective of item.adjectives ?? []) forms.add(`${adjective} ${noun}`)
  }
  for (const adjective of item.adjectives ?? []) {
    if (ROOM_IDS.some((roomId) => roomTexts(roomId).some((text) => oneForms(text).includes(`${adjective} one`)))) forms.add(`${adjective} one`)
  }
  return [...forms].flatMap((form) => [form, `the ${form}`])
}

describe('claim 4: clued actions', () => {
  it('has a quote in the printed text for every clue it lists', () => {
    for (const clues of Object.values(CLUES)) {
      for (const clue of clues) expect(PRINTED_TEXT.toLowerCase(), clue.quote).toContain(clue.quote.toLowerCase())
    }
  })

  it('knows every verb the game\'s own advice and inscriptions open a sentence with', () => {
    // The ledger and the inscriptions give orders ("Carry a flame in and wait", "TURN THE MIRROR"), and the dark message
    // lists three ways to get a light. Each order's first word must be a verb the parser knows. A first word that opens
    // a plain statement is a noun or adjective the world lists, or is named below with the reason.
    const NOT_COMMANDS: Record<string, string> = {
      rime: 'a noun: "Rime gives way to a lamp\'s patience"',
      ferry: 'a noun: "FERRY. The winch wants its handle"',
      shaft: 'a noun: the tag on the rope',
      moths: 'a noun: "MOTHS KEEP NO COUNSEL"',
      wickwrights: 'a name: the ledger\'s title',
      apprentices: 'who the ledger speaks to: "Apprentices, put it back"',
      under: 'a preposition: "Under it, in smaller letters"',
      earth: 'half a worn word: "...EARTH TO HEARTH"',
      mind: 'flavour: "Mind what you set down in the waxworks" warns, and no action waits on it',
      learn: 'flavour: "Learn the word before you need it" says to read the carving, which `read hearth` does',
    }
    // Words that open a statement, never an order.
    const OPENERS = ['the', 'a', 'an', 'it', 'its', 'she', 'he', 'you', 'youd', 'where', 'in', 'but']
    const listed = new Set(ITEM_IDS.flatMap((itemId) => [...world.items[itemId].nouns, ...(world.items[itemId].adjectives ?? [])]))
    const sentences = [
      ...ITEM_IDS.flatMap((itemId) => (ITEM_TEXT[itemId].readable ?? '').split(/[.!?:]\s+|\n/)),
      // "light one you carry, fetch one from nearby, or fill the lantern at the vat": three ways to get a light.
      ...MESSAGES.darkBeyond.slice(MESSAGES.darkBeyond.indexOf(':') + 1).split(/,\s*(?:or\s+)?/),
    ]
    const asked = new Map<string, string>()
    for (const sentence of sentences) {
      const words = sentence.toLowerCase().replace(/['\u2019]/g, '').split(/[^a-z0-9]+/).filter((word) => word.length > 0)
      if (words.length > 0 && !OPENERS.includes(words[0]) && !asked.has(words[0])) asked.set(words[0], sentence)
    }
    expect(asked.size).toBeGreaterThan(10)
    for (const [word, sentence] of asked) {
      if (listed.has(word) || Object.hasOwn(NOT_COMMANDS, word)) continue
      counts.phrases += 1
      const reply = parse(`${word} lantern`, FORMS_STATE, world)
      // Not a verb, and not said to be anything else: the order cannot be followed.
      if (!reply.ok && reply.message.startsWith("I don't know the word")) {
        noteFailure('order', `${word} lantern`, `"${sentence.trim().slice(0, 60)}" opens with a word the parser does not know`)
      }
    }
    expect(failuresOf('order')).toEqual([])
  })

  it('every puzzle step works however the game says it', () => {
    let steps = 0
    WALKTHROUGH_COMMANDS.forEach((command, index) => {
      const before = WALK_STATES[index]
      const clues = Object.hasOwn(CLUES, command) ? CLUES[command] : []
      const effect = effectOf(before, WALK_STATES[index + 1])
      if (effect === NOTHING) return
      steps += 1
      const parts = splitCommand(command)
      const parsed = parse(command, before, world)
      expect(parsed.ok, command).toBe(true)
      const direct = parsed.ok ? parsed.command.direct : undefined
      const indirect = parsed.ok ? parsed.command.indirect : undefined
      const commands = new Set<string>()
      const verbs = [parts.verb, ...clues.flatMap((clue) => (clue.verb && !clue.bare && !clue.commands ? [clue.verb] : []))]
      const prepositions = [parts.preposition, ...Object.entries(TOKEN_ALIASES).filter(([, target]) => target === parts.preposition).map(([alias]) => alias)]
      const assemble = (verb: string, directText: string, preposition: string, indirectText: string): string =>
        [verb, directText, preposition, indirectText].filter((word) => word !== '').join(' ')
      for (const verb of verbs) {
        // The same words with "the", and the nouns the world lists in place of the typed ones.
        if (direct !== undefined && parts.direct !== '' && !(parsed.ok && parsed.command.all)) {
          for (const form of [parts.direct, `the ${parts.direct}`, ...nounForms(direct)]) {
            commands.add(assemble(verb, form, parts.preposition, parts.indirect))
          }
          if (indirect !== undefined && parts.indirect !== '') {
            for (const form of [`the ${parts.indirect}`, ...nounForms(indirect)]) commands.add(assemble(verb, parts.direct, parts.preposition, form))
            for (const preposition of prepositions) commands.add(assemble(verb, parts.direct, preposition, parts.indirect))
          }
        }
      }
      for (const clue of clues) {
        if (clue.bare && clue.verb) commands.add(clue.verb)
        if (clue.noun && clue.verb && parts.indirect !== '') commands.add(assemble(clue.verb, clue.noun, parts.preposition, parts.indirect))
        if (clue.noun && clue.verb && parts.indirect === '') commands.add(`${clue.verb} ${clue.noun}`)
        for (const extra of clue.commands ?? []) commands.add(extra)
      }
      const span = Math.max(1, ...clues.map((clue) => clue.span ?? 1))
      const wanted = span === 1 ? effect : effectOf(before, WALK_STATES[index + span])
      commands.delete(command)
      for (const variant of commands) {
        // A bare noun may rightly ask which of several things is meant, as long as it lists this one.
        const asked = attempt(variant, before)
        if (!asked.ok && direct !== undefined && asked.pending?.candidates?.includes(direct)) continue
        const result = engine.step(before, variant)
        result.output.forEach((line) => checkEcho(variant, line, before))
        const seen = effectOf(before, result.state)
        const plain = seen === wanted
        // The command that also does the next step ("open cabinet with key") is allowed to do just this step too.
        if (!plain && !(span > 1 && seen === effect)) noteFailure(`clue "${command}"`, variant, result.output.join(' / ').slice(0, 160))
      }
    })
    counts.phrases += steps
    expect(steps).toBeGreaterThan(20)
    expect(failuresOf('clue ')).toEqual([])
  })

  it('lays every keeping under the Great Lamp however the game says it', () => {
    const treasures = ITEM_IDS.filter((itemId) => world.items[itemId].treasure)
    const lampNouns = world.items.great_lamp.nouns
    for (const itemId of treasures) {
      const item = world.items[itemId]
      const forms = [`drop ${bareName(item)}`]
      for (const verb of ['put', 'place', 'lay']) {
        for (const preposition of ['under', 'beneath', 'in', 'on', 'onto', 'into', 'inside']) {
          for (const noun of lampNouns) forms.push(`${verb} ${bareName(item)} ${preposition} the ${noun}`)
        }
      }
      for (const form of forms) {
        counts.commands += 1
        const result = engine.step(sandbox('lamp_hall', { carried: [itemId] }), form)
        const home = result.state.awarded.includes(`treasure:${itemId}`) && result.state.items[itemId] === 'lamp_hall'
        if (!home) noteFailure(`keeping ${itemId}`, form, result.output.join(' / ').slice(0, 160))
        result.output.forEach((line) => checkEcho(form, line, sandbox('lamp_hall', { carried: [itemId] })))
      }
    }
    expect(failuresOf('keeping ')).toEqual([])
  })
})

// ---------- claim 5: reply hygiene ----------

/** Words a player could join two things with, or tack on after a thing: the parser's own lists. */
const JOINERS: string[] = [
  ...PREPOSITIONS, ...REMOVAL_PARTICLES, 'out of', 'down', 'up',
  ...Object.entries(TOKEN_ALIASES).filter(([, target]) => target !== 'all').map(([alias]) => alias),
]
const OBJECT_VERBS: string[] = [...new Set([...KNOWN_VERBS, ...Object.values(vocabulary)])].filter((verb) => {
  const bare = parse(verb, FORMS_STATE, world)
  return !bare.ok && bare.message.startsWith('What do you want')
})
const SWEEP_VERBS: string[] = FULL ? OBJECT_VERBS : ['take', 'put', 'drop', 'give', 'examine', 'search', 'move', 'tie']
/** One joiner is enough to put a quantifier before the second noun of a two-thing command. */
const QUANTIFIER_JOINER = 'in'
const SWEEP_NOUNS = FULL ? Number.POSITIVE_INFINITY : 4

describe('claim 5: reply hygiene', () => {
  it('echoes no preposition or particle inside a quoted noun phrase, over every verb, noun, joiner, noun combination', () => {
    for (const roomId of ROOM_IDS) {
      const variants = roomVariants(roomId)
      for (const variant of FULL ? variants : variants.slice(0, 1)) {
        const scope = itemsInScope(variant.state, world)
        const printed = wordsOfText(variant.text)
        const nouns = [
          ...new Set([
            ...scope.map((itemId) => world.items[itemId].nouns[0]),
            ...FIXTURE_NOUNS.filter((noun) => printed.has(noun)),
            ...(FULL ? scope.flatMap((itemId) => world.items[itemId].nouns) : []),
          ]),
        ].slice(0, SWEEP_NOUNS)
        for (const verb of SWEEP_VERBS) {
          for (const first of nouns) {
            // "take up the lantern", "give away the rope", "put the lantern back": a particle before the thing or after it.
            for (const particle of TRAILING_NOISE) {
              attempt(`${verb} ${particle} the ${first}`, variant.state)
              attempt(`${verb} the ${first} ${particle}`, variant.state)
            }
            // "ring all bells", "x every bell", "take both keys": a quantifier before the noun, singular or plural.
            for (const quantifier of QUANTIFIERS) {
              attempt(`${verb} ${quantifier} ${first}`, variant.state)
              attempt(`${verb} ${quantifier} ${first}s`, variant.state)
              attempt(`${verb} the ${first} ${QUANTIFIER_JOINER} ${quantifier} ${nouns[0]}s`, variant.state)
            }
            for (const joiner of JOINERS) {
              for (const second of nouns) {
                attempt(`${verb} the ${first} ${joiner} the ${second}`, variant.state)
              }
              attempt(`${verb} the ${first} ${joiner}`, variant.state)
            }
          }
        }
      }
    }
    expect(failuresOf('echo')).toEqual([])
  }, FULL ? 600_000 : 20_000)
})

afterAll(() => {
  if (REPORT) console.log(`phrasing check: ${counts.phrases} phrases, ${counts.commands} commands, ${failures.length} failures`)
})
