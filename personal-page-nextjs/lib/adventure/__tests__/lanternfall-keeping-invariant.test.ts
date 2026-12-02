// Exhaustive keeping-reachability check for Lanternfall, driven by the real engine (createEngine + step).
//
// Claim: from any reachable state, any keeping that has not yet scored can still be got into the inventory and scored
// in Lantern Hall, using ordinary commands. The player carries a full, lit lantern when each search starts (the light
// check owns the light question), but the search may put it down again (the moth lure needs a lit light on the floor).
//
// The proof is an induction in three parts.
//   1. Search (`search()`): from every configuration the generator produces, a real chain of engine steps scores the
//      keeping. A success is always a real route, so the search can only miss a route, never invent one.
//   2. Closure ('the places a keeping can be are closed under every command'): one step of any verb, in any form, on a
//      keeping that lies in the inventory, on the floor or in the cabinet leaves it in one of the places the generator
//      uses (inventory, the floor of the room, the cabinet), and a scored keeping never leaves Lantern Hall. The rat and
//      a fall in the dark are included. This replaces the old hand argument that throw, put, give and the rat add no
//      destination: a verb that sends a keeping to 'nowhere' (or anywhere else new) now fails this test.
//   3. Gates ('items that open a gate'): the crank (ferry) and the rope (shaft) are searched the same way as the
//      keepings, because losing either one strands every keeping beyond its gate.
// A random walk from the end of the walkthrough (all gates open) then searches every unscored keeping from the state
// it ends in, to catch couplings between keepings and state the generator does not vary (deaths, other items).
// 'nowhere' is generated only for the four keepings that start hidden, while their puzzle is still unsolved.
//
// Default run (npm test) checks a deterministic sample. `npm run check:keepings` sets KEEPING_CHECK=full and checks every
// configuration the generator produces. KEEPING_SHARD=k/n, KEEPING_STRIDE, KEEPING_FILTER and KEEPING_BOUND narrow it.
import { describe, expect, it } from 'vitest'
import { moveItem, setContainer } from '../helpers.ts'
import { KNOWN_VERBS, META_VERBS } from '../parser.ts'
import { bareName, hasLight } from '../state.ts'
import type { Engine, GameState } from '../index.ts'
import { nextRandom } from '../rng.ts'
import { lanternfallWorld } from '../worlds/lanternfall/index.ts'
import { ITEM_SPECS, LIGHT_SPECS, ROOM_SPECS, TREASURE_ROOM } from '../worlds/lanternfall/data.ts'
import { WALKTHROUGH_COMMANDS, newLanternfall } from './lanternfall-support.ts'

const FULL = process.env.KEEPING_CHECK === 'full'
const SAMPLE_STRIDE = Number(process.env.KEEPING_STRIDE ?? 600)
const MAX_EXPANSIONS = Number(process.env.KEEPING_BOUND ?? 400)
const DIRECTIONS = [
  'north', 'south', 'east', 'west', 'northeast', 'northwest', 'southeast', 'southwest', 'up', 'down', 'in', 'out',
]
const CABINET = 'cabinet'
const KEY = 'brass_key'
const LANTERN = 'lantern'
const KEEPINGS = ITEM_SPECS.filter((spec) => spec.treasurePoints > 0).map((spec) => spec.id)
const RAT_NEST = 'rat_nest'

/**
 * Items that open a gate. They are not keepings, but losing one strands every keeping beyond the gate, so each is
 * searched like a keeping: success is the gate's flag. `needs` is a flag that must already be set (the rope is tied
 * on the far side of the ferry, so the ferry has to run first). Unlike the keepings, the rat can carry them off.
 */
const GATES: Record<string, { flag: string; command: string; needs?: string }> = {
  crank: { flag: 'puzzle:p_ferry', command: 'put crank in winch' },
  rope: { flag: 'puzzle:p_rope', command: 'tie rope', needs: 'puzzle:p_ferry' },
}
const TARGETS = [...KEEPINGS, ...Object.keys(GATES)]

/** Keepings that start hidden: where they come to light, the flag that records it, and the room that must be visited. */
const HIDDEN: Record<string, { flag: string; room: string }> = {
  rime_crown: { flag: 'puzzle:p_ice', room: 'ice_hall' },
  amber_pane: { flag: 'puzzle:p_pane', room: 'grinders_shop' },
  last_link: { flag: 'puzzle:p_shards', room: 'wreck_hall' },
  signet: { flag: 'puzzle:p_shade', room: 'cenotaph' },
}

/** The command that brings each hidden keeping to light. */
const REVEALS: Record<string, string> = {
  rime_crown: 'melt ice',
  amber_pane: 'move sheet',
  last_link: 'search shards',
  signet: 'give lantern to shade',
}

/** The container states a keeping can lie in: shut and locked, shut and unlocked, open. */
const CABINET_STATES = [
  { open: false, locked: true },
  { open: false, locked: false },
  { open: true, locked: false },
]

interface Placement {
  place: string
  cabinet?: { open: boolean; locked: boolean }
}

interface Configuration {
  base: GameState
  signature: string
  player: string
  keeping: string
  placement: Placement
  keyPlace?: string
  /** Late in a long game: after two falls, in verbose mode, hundreds of turns on. The generator varies nothing else about the run itself. */
  worn: boolean
}

const engine: Engine = newLanternfall()
const world = lanternfallWorld

/** Three rng values for which the fall roll in the dark does not trigger, so navigation is not hidden by a fall. */
const SAFE_RNG: number[] = (() => {
  const found: number[] = []
  for (let candidate = 1; found.length < 3; candidate += 1) {
    if (Math.floor(nextRandom(candidate).value * 4) !== 0) found.push(candidate * 7919)
  }
  return found.filter((value) => Math.floor(nextRandom(value).value * 4) !== 0)
})()

function initialPlace(itemId: string): string {
  return world.items[itemId].location
}

/** The search goal: a keeping has scored, or a gate item has done its work. */
function scored(state: GameState, target: string): boolean {
  if (Object.hasOwn(GATES, target)) return state.flags[GATES[target].flag] === true
  return state.awarded.includes(`treasure:${target}`)
}

/** What matters for dedup: puzzle flags, container states and which keepings have scored. */
function signatureOf(state: GameState): string {
  const puzzleFlags = Object.entries(state.flags).filter(([name]) => name.startsWith('puzzle:'))
  return JSON.stringify([puzzleFlags, state.containers, state.awarded.filter((entry) => entry.startsWith('treasure:'))])
}

/** Starting states: the walkthrough on seed 1, after every prefix, one per distinct puzzle state. After the win the engine accepts no commands. */
function startingStates(): Array<{ state: GameState; visited: string[]; signature: string }> {
  const bySignature = new Map<string, { state: GameState; visited: Set<string> }>()
  let state = engine.start(1).state
  const register = (current: GameState) => {
    if (current.ended !== null) return
    const signature = signatureOf(current)
    const entry = bySignature.get(signature)
    if (entry) {
      entry.state = current
      for (const room of current.visited) entry.visited.add(room)
    } else {
      bySignature.set(signature, { state: current, visited: new Set(current.visited) })
    }
  }
  register(state)
  for (const command of WALKTHROUGH_COMMANDS) {
    state = engine.step(state, command).state
    register(state)
  }
  return [...bySignature.entries()].map(([signature, entry]) => ({ state: entry.state, visited: [...entry.visited], signature }))
}

/** The words the search types for a target: the full name for a keeping, the plain noun for a gate item ("coil of rope" is not a phrase the parser knows). */
function nounOf(target: string): string {
  return Object.hasOwn(GATES, target) ? world.items[target].nouns[0] : bareName(world.items[target])
}

/** A gate item that has been used up lies in 'nowhere' and is not searched; the rope waits for the ferry to run. */
function gateOpen(target: string, state: GameState): boolean {
  if (!Object.hasOwn(GATES, target)) return true
  const { needs } = GATES[target]
  return state.items[target] !== 'nowhere' && (needs === undefined || state.flags[needs] === true)
}

function placementsOf(keeping: string, base: GameState, visited: string[]): Placement[] {
  const places: Placement[] = [...visited, 'inventory'].map((place) => ({ place }))
  // The rat carries a gate item it finds on the floor of its rooms to its nest, whether or not the player has been there.
  if (Object.hasOwn(GATES, keeping) && !visited.includes(RAT_NEST)) places.push({ place: RAT_NEST })
  if (visited.includes('mould_room')) {
    for (const cabinet of CABINET_STATES) places.push({ place: `in:${CABINET}`, cabinet })
  }
  // Hidden keepings: the unsolved state itself, once the room that hides them has been visited.
  const hidden = Object.hasOwn(HIDDEN, keeping) ? HIDDEN[keeping] : undefined
  if (hidden && base.items[keeping] === 'nowhere' && visited.includes(hidden.room)) places.push({ place: 'nowhere' })
  return places
}

/** The key only matters when the keeping is in a locked cabinet, where it can have been left anywhere the game puts it. */
function keyPlaces(player: string, visited: string[]): Array<string | undefined> {
  const wanted = ['inventory', player, 'lamp_hall', 'lodge', RAT_NEST]
  return [undefined, ...new Set(wanted.filter((place) => place === 'inventory' || place === RAT_NEST || visited.includes(place)))]
}

/** The state with the lantern carried lit and full, and the keeping (and key) placed as the configuration says. */
function build(config: Configuration): GameState {
  let state: GameState = { ...config.base, location: config.player }
  state = moveItem(state, LANTERN, 'inventory')
  state = {
    ...state,
    lit: state.lit.includes(LANTERN) ? state.lit : [...state.lit, LANTERN],
    fuel: { ...state.fuel, [LANTERN]: LIGHT_SPECS[LANTERN].fuel },
  }
  const { place, cabinet } = config.placement
  if (place !== 'nowhere') {
    // A keeping that has come out of hiding means its puzzle has been solved.
    const hidden = Object.hasOwn(HIDDEN, config.keeping) ? HIDDEN[config.keeping] : undefined
    if (hidden && config.base.items[config.keeping] === 'nowhere') state = { ...state, flags: { ...state.flags, [hidden.flag]: true } }
    state = moveItem(state, config.keeping, place)
    if (place !== initialPlace(config.keeping)) state = { ...state, moved: [...new Set([...state.moved, config.keeping])] }
  }
  if (cabinet) state = setContainer(state, CABINET, cabinet, world)
  if (config.keyPlace !== undefined) {
    state = moveItem(state, KEY, config.keyPlace)
    if (config.keyPlace !== initialPlace(KEY)) state = { ...state, moved: [...new Set([...state.moved, KEY])] }
  }
  if (config.worn) {
    state = {
      ...state,
      deaths: 2,
      flags: { ...state.flags, 'deaths:handled': 2 },
      verbose: true,
      turns: state.turns + 500,
      lastItem: config.keeping,
      lastCommand: 'wait',
    }
  }
  return state
}

function configKey(config: Configuration): string {
  const { place, cabinet } = config.placement
  const cabinetState = cabinet ? `${cabinet.open ? 'open' : 'shut'}/${cabinet.locked ? 'locked' : 'unlocked'}` : '-'
  return [config.signature, config.keeping, `player:${config.player}`, `at:${place}`, `cabinet:${cabinetState}`, `key:${config.keyPlace ?? '-'}`, config.worn ? 'worn' : 'fresh'].join('|')
}

function generate(): {
  configs: Array<{ config: Configuration; key: string; core: boolean }>
  productSize: number
} {
  const seen = new Set<string>()
  const configs: Array<{ config: Configuration; key: string; core: boolean }> = []
  let productSize = 0
  const starts = startingStates()
  // The core sample always runs: for each target, the start with the most rooms visited among those where it is still
  // to be done, with the player in Lantern Hall or where the target lies (or any player, for a target in the rat's nest),
  // and a worn variant of each target carried or underfoot; the rest is reached by the 1-in-N sample.
  const fullestFor = new Map<string, GameState>()
  for (const target of TARGETS) {
    const open = starts.filter((entry) => !scored(entry.state, target) && gateOpen(target, entry.state))
    if (open.length > 0) fullestFor.set(target, open.reduce((best, entry) => (entry.visited.length > best.visited.length ? entry : best)).state)
  }
  for (const { state, visited, signature } of starts) {
    for (const keeping of TARGETS) {
      if (scored(state, keeping) || !gateOpen(keeping, state)) continue
      for (const placement of placementsOf(keeping, state, visited)) {
        const lockedCabinet = placement.cabinet?.locked === true
        for (const player of visited) {
          for (const keyPlace of lockedCabinet ? keyPlaces(player, visited) : [undefined]) {
            for (const worn of [false, true]) {
              productSize += 1
              const config: Configuration = { base: state, signature, player, keeping, placement, keyPlace, worn }
              const key = configKey(config)
              if (seen.has(key)) continue
              seen.add(key)
              const fullest = state === fullestFor.get(keeping)
              const core = fullest && (worn
                ? !placement.cabinet && (placement.place === 'inventory' ? player === TREASURE_ROOM : player === placement.place)
                : player === TREASURE_ROOM || player === placement.place || placement.place === RAT_NEST)
              configs.push({ config, key, core })
            }
          }
        }
      }
    }
  }
  return { configs, productSize }
}

/** What the search can still change: where the keeping, the lantern and (for a cabinet start) the key and cabinet are. */
function searchKey(state: GameState, keeping: string, cabinetStart: boolean): string {
  const cabinet = state.containers[CABINET]
  return [
    state.location,
    `${keeping}:${state.items[keeping]}`,
    `${LANTERN}:${state.items[LANTERN]}/${state.lit.includes(LANTERN) ? 'L' : 'u'}`,
    `lantern-fuel:${(state.fuel[LANTERN] ?? 0) > 0}`,
    ...(cabinetStart ? [`${KEY}:${state.items[KEY]}`, `cabinet:${cabinet?.open ? 'open' : 'shut'}/${cabinet?.locked === false ? 'unlocked' : 'locked'}`] : []),
  ].join('|')
}

/**
 * The commands the search tries. It is a prover, so a smaller set can only make it miss a route, never invent one:
 * the lantern is put down only on the Moth Choir floor and only for the hood (the one thing that needs a light on the
 * floor), the key and cabinet commands only when the keeping starts in the cabinet, each hidden keeping gets its
 * own reveal command and each gate item the command that uses it.
 */
function commandsFrom(state: GameState, keeping: string, cabinetStart: boolean): string[] {
  const exits = Object.keys(world.rooms[state.location].exits)
  const commands = DIRECTIONS.filter((direction) => exits.includes(direction)).map((direction) => `go ${direction}`)
  const noun = nounOf(keeping)
  // A gate item is used where it is (the winch, the iron ring), so it is never put down: dropping it in every room
  // would only multiply the states without opening a route.
  commands.push(`take ${noun}`, 'take all', 'take lantern', 'light lantern', 'fill lantern')
  if (!Object.hasOwn(GATES, keeping)) commands.push(`drop ${noun}`)
  if (keeping === 'silk_hood' && state.location === 'moth_choir') commands.push('drop lantern')
  if (cabinetStart) commands.push('take key', 'search hearth', 'unlock cabinet with key', 'open cabinet')
  const reveal = Object.hasOwn(REVEALS, keeping) ? REVEALS[keeping] : undefined
  if (reveal) commands.push(reveal)
  if (Object.hasOwn(GATES, keeping)) commands.push(GATES[keeping].command)
  return commands
}

interface SearchResult {
  success: boolean
  expansions: number
  exhausted: boolean
  frontier: string[]
}

function search(start: GameState, keeping: string): SearchResult {
  const cabinetStart = start.items[keeping] === `in:${CABINET}`
  const seen = new Set<string>([searchKey(start, keeping, cabinetStart)])
  const queue: GameState[] = [start]
  let expansions = 0
  for (let head = 0; head < queue.length; head += 1) {
    if (expansions >= MAX_EXPANSIONS) {
      return { success: false, expansions, exhausted: false, frontier: queue.slice(head).map((state) => searchKey(state, keeping, cabinetStart)) }
    }
    expansions += 1
    const current = queue[head]
    const feelingBlind = !hasLight(current, world)
    for (const command of commandsFrom(current, keeping, cabinetStart)) {
      const starts = command.startsWith('go ') && feelingBlind
        ? SAFE_RNG.map((rng) => ({ ...current, rng }))
        : [current]
      for (const from of starts) {
        const next = engine.step(from, command).state
        if (scored(next, keeping)) return { success: true, expansions, exhausted: false, frontier: [] }
        const key = searchKey(next, keeping, cabinetStart)
        if (seen.has(key)) continue
        seen.add(key)
        queue.push(next)
      }
    }
  }
  return { success: false, expansions, exhausted: true, frontier: [] }
}

function describeConfig(config: Configuration, key: string): string {
  const { place, cabinet } = config.placement
  const cabinetText = cabinet ? ` (cabinet ${cabinet.open ? 'open' : 'shut'}, ${cabinet.locked ? 'locked' : 'unlocked'})` : ''
  const keyText = config.keyPlace === undefined ? '' : `; key in ${config.keyPlace}`
  return `${config.keeping} in ${place}${cabinetText}${keyText}; player in ${config.player}${config.worn ? ' (worn)' : ''} [${key}]`
}

// ---------- closure: where a keeping can go ----------

const RAT_ROOMS = ['dipping_hall', 'mould_room', 'drying_loft', 'rat_run', 'tallow_cellars']
/** The parser keeps its synonym tables private, so the ones that name a move of an item are retyped here. */
const SYNONYM_VERBS = ['get', 'grab', 'leave', 'pick up', 'put down', 'set down', 'dip', 'refill', 'hand', 'show', 'offer', 'place', 'lay', 'toss']
const VERBS = [...new Set([...KNOWN_VERBS, ...Object.keys(world.vocabulary ?? {}), ...SYNONYM_VERBS])]
  .filter((verb) => verb !== 'go' && !META_VERBS.includes(verb))
const PREPOSITIONS = ['in', 'on', 'to', 'with']
/** Items other than keepings whose whereabouts the puzzles rely on. */
const CLOSURE_ITEMS = [...KEEPINGS, KEY, ...Object.keys(GATES)]

/** What a verb can be aimed at besides the item: the floor, the things carried, and every fixture in the room. */
function secondObjectsIn(room: string): string[] {
  const fixtures = Object.values(world.items).filter((item) => !item.portable && item.location === room)
  return ['floor', bareName(world.items[KEY]), bareName(world.items[LANTERN]), ...fixtures.map((item) => bareName(item))]
}

/** Every way of typing a verb at an item, or at a fixture with the item in the other hand, that the closure test tries. */
function closureCommands(noun: string, room: string): string[] {
  const commands: string[] = []
  const seconds = secondObjectsIn(room)
  for (const verb of VERBS) {
    commands.push(`${verb} ${noun}`, `${verb} all`)
    for (const second of seconds) {
      commands.push(`${verb} ${second}`)
      for (const preposition of PREPOSITIONS) commands.push(`${verb} ${noun} ${preposition} ${second}`, `${verb} ${second} ${preposition} ${noun}`)
    }
  }
  return commands
}

/** The state with the lantern lit (or not) in the hand, the item laid out as asked and its award taken back. */
function closureState(base: GameState, item: string, room: string, place: string, cabinet: Placement['cabinet'], lit: boolean): GameState {
  let state: GameState = { ...base, location: room, rng: SAFE_RNG[0], awarded: base.awarded.filter((entry) => entry !== `treasure:${item}`) }
  state = moveItem(state, LANTERN, 'inventory')
  state = {
    ...state,
    lit: lit ? [...new Set([...state.lit, LANTERN])] : state.lit.filter((entry) => entry !== LANTERN),
    fuel: { ...state.fuel, [LANTERN]: LIGHT_SPECS[LANTERN].fuel },
  }
  state = moveItem(state, item, place === 'floor' ? room : place)
  if (cabinet) state = setContainer(state, CABINET, cabinet, world)
  return state
}

/** Where the game may leave an item that was at `before` and whose owner stood in `room`, one command later. */
function allowedAfter(item: string, before: string, room: string, cabinetOpen: boolean): string[] {
  const allowed = [before, 'inventory', room]
  if (room === 'mould_room' && cabinetOpen) allowed.push(`in:${CABINET}`)
  // The rat carries off what it finds on the floor, and only things that are not keepings and not lights.
  if (!KEEPINGS.includes(item)) allowed.push(RAT_NEST)
  return allowed
}

/** The base for an item: the walkthrough state with the most rooms visited in which the item is still to be dealt with. */
function closureBase(item: string): GameState {
  const starts = startingStates().filter((entry) => !scored(entry.state, item) && gateOpen(item, entry.state))
  const fullest = starts.reduce((best, entry) => (entry.visited.length > best.visited.length ? entry : best), starts[0])
  return fullest.state
}

/** Every closure failure for one item standing in one room, as text. */
function closureFailures(item: string, base: GameState, room: string, lit: boolean): string[] {
  const failures: string[] = []
  const noun = nounOf(item)
  const commands = closureCommands(noun, room)
  const layouts: Array<{ place: string; cabinet?: Placement['cabinet'] }> = [{ place: 'inventory' }, { place: 'floor' }]
  if (room === 'mould_room') for (const cabinet of CABINET_STATES) layouts.push({ place: `in:${CABINET}`, cabinet })
  for (const layout of layouts) {
    const start = closureState(base, item, room, layout.place, layout.cabinet, lit)
    const before = start.items[item]
    const cabinetOpen = (start.containers[CABINET]?.open ?? false) || layout.cabinet?.open === true
    for (const command of commands) {
      const after = engine.step(start, command).state
      const now = after.items[item]
      if (allowedAfter(item, before, room, cabinetOpen).includes(now)) continue
      // A gate item is used up where the game says it is: the crank at the winch, the rope at the ring.
      if (now === 'nowhere' && Object.hasOwn(GATES, item) && after.flags[GATES[item].flag] === true) continue
      failures.push(`${item} ${before} in ${room}${lit ? '' : ' (dark)'}: "${command}" leaves it in ${now}`)
    }
  }
  return failures
}

/** Rng values for which the fall roll in the dark does trigger. */
const FALL_RNG: number[] = (() => {
  const found: number[] = []
  for (let candidate = 1; found.length < 3; candidate += 1) {
    if (Math.floor(nextRandom(candidate).value * 4) === 0) found.push(candidate)
  }
  return found
})()

/** The walkthrough state where the last gate opens: every puzzle flag set, the player still free to roam. */
function openedState(): GameState {
  const flagCount = (state: GameState) => Object.keys(state.flags).filter((name) => name.startsWith('puzzle:')).length
  let state = engine.start(1).state
  const states = [state]
  for (const command of WALKTHROUGH_COMMANDS) {
    state = engine.step(state, command).state
    if (state.ended === null) states.push(state)
  }
  const most = Math.max(...states.map(flagCount))
  return states.find((candidate) => flagCount(candidate) === most) as GameState
}

/** What must hold after every step of a random play: nothing is lost, and a scored keeping is still home. */
function whereabouts(state: GameState): string[] {
  const problems: string[] = []
  const rooms = new Set(Object.keys(world.rooms))
  const placed = (place: string) => rooms.has(place) || place === 'inventory' || place === `in:${CABINET}`
  for (const keeping of KEEPINGS) {
    const place = state.items[keeping]
    if (state.awarded.includes(`treasure:${keeping}`)) {
      if (place !== TREASURE_ROOM) problems.push(`scored ${keeping} is in ${place}`)
    } else if (!placed(place) && !(place === 'nowhere' && Object.hasOwn(HIDDEN, keeping) && state.flags[HIDDEN[keeping].flag] !== true)) {
      problems.push(`${keeping} is in ${place}`)
    }
  }
  for (const gate of Object.keys(GATES)) {
    const place = state.items[gate]
    if (!placed(place) && !(place === 'nowhere' && state.flags[GATES[gate].flag] === true)) problems.push(`${gate} is in ${place}`)
  }
  for (const spare of [KEY, LANTERN, 'tallow_candle']) {
    const place = state.items[spare]
    if (!placed(place) && !(spare === KEY && place === 'nowhere' && state.flags['puzzle:p_key'] !== true && !state.moved.includes(KEY))) {
      problems.push(`${spare} is in ${place}`)
    }
  }
  return problems
}

describe('lanternfall keeping invariant (real engine)', () => {
  const { configs, productSize } = generate()
  // KEEPING_FILTER narrows the run to configurations whose key contains the text (for reproducing one failure).
  const filter = process.env.KEEPING_FILTER
  const selected = filter
    ? configs.filter((entry) => entry.key.includes(filter))
    : FULL ? configs : configs.filter((entry, index) => entry.core || index % SAMPLE_STRIDE === 0)
  // KEEPING_SHARD=k/n runs only every n-th configuration starting at k (0-based), so a full run can be split across
  // parallel processes: `for shard in 0 1 2 3; do KEEPING_SHARD=$shard/4 npm run check:keepings & done`.
  const [shardIndex, shardCount] = (process.env.KEEPING_SHARD ?? '0/1').split('/').map(Number)
  const chosen = selected.filter((_, index) => index % shardCount === shardIndex)

  it('has a sound set of random rng values', () => {
    expect(SAFE_RNG.length).toBe(3)
  })

  it('names every keeping and gate item by a noun the parser takes it with', () => {
    expect(KEEPINGS).toHaveLength(11)
    for (const keeping of TARGETS) {
      const start: GameState = moveItem({ ...engine.start(1).state, location: 'lamp_hall' }, keeping, 'lamp_hall')
      const taken = engine.step(start, `take ${nounOf(keeping)}`).state
      expect(taken.items[keeping], keeping).toBe('inventory')
    }
  })

  it('generates configurations', () => {
    console.log(
      `keeping invariant: ${configs.length} configurations generated (${productSize} before dedup); `
      + `running ${chosen.length} (${FULL ? 'full' : `core plus 1 in ${SAMPLE_STRIDE}`}); `
      + "'nowhere' only for the four hidden keepings, the crank and the rope searched as gate items",
    )
    expect(chosen.length).toBeGreaterThan(filter ? 0 : 100)
  })

  it('every unscored keeping can still be scored, and every gate item still used', () => {
    const started = Date.now()
    const failures: string[] = []
    let deepest = 0
    for (const { config, key } of chosen) {
      const result = search(build(config), config.keeping)
      deepest = Math.max(deepest, result.expansions)
      if (result.success) continue
      failures.push(
        `${describeConfig(config, key)} -> ${result.exhausted ? 'search space exhausted' : 'expansion bound hit'} after ${result.expansions} expansions; `
        + `frontier: ${[...new Set(result.frontier)].slice(0, 6).join(' ; ') || '(empty)'}`,
      )
      if (failures.length >= Number(process.env.KEEPING_MAXFAIL ?? 10)) break
    }
    console.log(`keeping invariant: ${chosen.length} configurations in ${((Date.now() - started) / 1000).toFixed(1)}s, deepest search ${deepest} expansions, ${failures.length} failures`)
    expect(failures).toEqual([])
  }, FULL ? 0 : 3_600_000)
})

// The closure tests do not depend on the shard, so a sharded full run does them once, on shard 0.
const [closureShard] = (process.env.KEEPING_SHARD ?? '0/1').split('/').map(Number)
const closureIt = closureShard === 0 ? it : it.skip

describe('lanternfall keeping closure (real engine)', () => {
  // The default run stands in the hall, the cabinet room and the landing (lit, so floors and cabinet show); the full run
  // stands in every room, lit and then dark.
  const closureRooms = FULL ? ROOM_SPECS.map((spec) => spec.id) : ['lamp_hall', 'mould_room', 'north_landing']
  const darkRooms = FULL ? ROOM_SPECS.filter((spec) => spec.dark).map((spec) => spec.id) : []

  closureIt('has a verb list that covers every verb the parser knows', () => {
    expect(VERBS).toEqual(expect.arrayContaining(['take', 'drop', 'throw', 'put', 'give', 'search', 'use', 'tie', 'hand', 'place']))
    expect(VERBS).not.toContain('go')
  })

  closureIt('leaves every item in a place the search generates, after one command of any verb in any form', () => {
    const failures: string[] = []
    for (const item of CLOSURE_ITEMS) {
      const base = closureBase(item)
      for (const room of closureRooms) failures.push(...closureFailures(item, base, room, true))
      for (const room of darkRooms) failures.push(...closureFailures(item, base, room, false))
    }
    expect(failures.slice(0, 12)).toEqual([])
  }, FULL ? 0 : 300_000)

  closureIt('never takes a scored keeping out of Lantern Hall', () => {
    const base = openedState()
    const failures: string[] = []
    for (const keeping of KEEPINGS) {
      let home = moveItem({ ...base, location: TREASURE_ROOM }, keeping, TREASURE_ROOM)
      home = { ...home, awarded: [...new Set([...home.awarded, `treasure:${keeping}`])] }
      home = moveItem(home, LANTERN, 'inventory')
      for (const command of closureCommands(nounOf(keeping), TREASURE_ROOM)) {
        const after = engine.step(home, command).state
        if (after.items[keeping] !== TREASURE_ROOM) failures.push(`${keeping}: "${command}" leaves it in ${after.items[keeping]}`)
      }
    }
    expect(failures.slice(0, 12)).toEqual([])
  })

  closureIt('keeps what the rat finds: keepings stay where they lie and other things go to the nest at worst', () => {
    const failures: string[] = []
    for (const item of CLOSURE_ITEMS) {
      const base = closureBase(item)
      for (const room of [...RAT_ROOMS, RAT_NEST]) {
        for (const player of [room, TREASURE_ROOM]) {
          for (const seed of [1, 2, 3]) {
            let state = closureState(base, item, player, 'floor', undefined, true)
            state = { ...moveItem(state, item, room), rng: seed * 104729 }
            for (let turn = 0; turn < 40; turn += 1) state = engine.step(state, 'wait').state
            const now = state.items[item]
            const allowed = KEEPINGS.includes(item) ? [room, 'inventory'] : [room, RAT_NEST]
            if (!allowed.includes(now)) failures.push(`${item} left in ${room} (player in ${player}, seed ${seed}) is now in ${now}`)
          }
        }
      }
    }
    expect(failures.slice(0, 12)).toEqual([])
  })

  closureIt('keeps what the player carries when they fall in the dark', () => {
    const failures: string[] = []
    const base = openedState()
    for (const item of CLOSURE_ITEMS) {
      for (const room of ['tallow_cellars', 'rat_run', 'far_shore', 'cenotaph']) {
        const exits = Object.keys(world.rooms[room].exits)
        for (const rng of FALL_RNG) {
          const start: GameState = { ...closureState(base, item, room, 'inventory', undefined, false), rng }
          for (const direction of exits) {
            const after = engine.step(start, `go ${direction}`).state
            if (after.deaths !== start.deaths + 1) failures.push(`no fall going ${direction} from ${room} with rng ${rng}`)
            if (after.items[item] !== 'inventory') failures.push(`${item} left in the hand by a fall from ${room} going ${direction}: ${after.items[item]}`)
          }
        }
      }
    }
    expect(failures.slice(0, 12)).toEqual([])
  })

  closureIt('shuts no door for good: every exit has a way back, and a door that needs a puzzle opens back freely', () => {
    const lit = (state: GameState): GameState => {
      const carried = moveItem(state, LANTERN, 'inventory')
      return { ...carried, lit: [...new Set([...carried.lit, LANTERN])], fuel: { ...carried.fuel, [LANTERN]: LIGHT_SPECS[LANTERN].fuel } }
    }
    const solved = lit(openedState())
    const fresh = lit(engine.start(1).state)
    const isOpen = (exit: (typeof world.rooms)[string]['exits'][keyof (typeof world.rooms)[string]['exits']], state: GameState) =>
      typeof exit === 'string' || !exit || !exit.when || exit.when(state)
    const problems: string[] = []
    for (const spec of ROOM_SPECS) {
      for (const [direction, exit] of Object.entries(world.rooms[spec.id].exits)) {
        const target = typeof exit === 'string' ? exit : exit.to
        const back = Object.values(world.rooms[target].exits).find((candidate) => (typeof candidate === 'string' ? candidate : candidate.to) === spec.id)
        if (back === undefined) problems.push(`${spec.id} ${direction} -> ${target} has no exit back`)
        // With every puzzle solved no exit is shut.
        if (!isOpen(exit, solved)) problems.push(`${spec.id} ${direction} -> ${target} stays shut after every puzzle`)
        // A door that is shut until a puzzle is solved must open freely from the far side.
        if (!isOpen(exit, fresh) && back !== undefined && !isOpen(back, fresh)) problems.push(`${spec.id} ${direction} -> ${target} is shut, and so is the way back`)
      }
    }
    expect(problems).toEqual([])
  })

  closureIt('can still score every keeping from where a random play leaves the world', () => {
    const base = openedState()
    const walks = Number(process.env.KEEPING_WALKS ?? (FULL ? 300 : 20))
    const steps = 70
    let seed = Number(process.env.KEEPING_FUZZ_SEED ?? 11)
    const roll = (limit: number) => {
      const next = nextRandom(seed)
      seed = next.rng
      return Math.floor(next.value * limit)
    }
    const carriable = Object.values(world.items).filter((item) => item.portable).map((item) => bareName(item))
    const extras = ['fill lantern', 'take all', 'drop all', 'unlock cabinet with key', 'open cabinet', 'close cabinet', 'lock cabinet with key', 'wait', 'search hearth', 'extinguish lantern', 'light lantern']
    const command = () => {
      const kind = roll(10)
      if (kind < 5) return `go ${DIRECTIONS[roll(10)]}`
      if (kind < 7) return `${['take', 'drop', 'throw', 'light', 'extinguish'][roll(5)]} ${carriable[roll(carriable.length)]}`
      if (kind < 8) return `put ${carriable[roll(carriable.length)]} in cabinet`
      if (kind < 9) return `give ${carriable[roll(carriable.length)]} to shade`
      return extras[roll(extras.length)]
    }
    const failures: string[] = []
    for (let walk = 0; walk < walks && failures.length < 10; walk += 1) {
      let state: GameState = { ...base, rng: roll(1_000_000_000) + 1 }
      const trail: string[] = []
      for (let step = 0; step < steps && state.ended === null; step += 1) {
        trail.push(command())
        state = engine.step(state, trail[trail.length - 1]).state
        for (const problem of whereabouts(state)) failures.push(`${problem} after ${trail.slice(-5).join(' | ')}`)
      }
      if (state.ended !== null) continue
      let start = moveItem(state, LANTERN, 'inventory')
      start = { ...start, lit: [...new Set([...start.lit, LANTERN])], fuel: { ...start.fuel, [LANTERN]: LIGHT_SPECS[LANTERN].fuel } }
      for (const keeping of KEEPINGS) {
        if (scored(start, keeping)) continue
        const result = search(start, keeping)
        if (!result.success) failures.push(`${keeping} in ${start.items[keeping]}, player in ${start.location}: no route (${result.expansions} expansions) after ${trail.slice(-8).join(' | ')}`)
      }
    }
    expect(failures.slice(0, 10)).toEqual([])
  }, FULL ? 0 : 600_000)
})
