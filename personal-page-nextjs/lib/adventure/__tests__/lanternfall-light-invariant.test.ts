// Exhaustive light-reachability check for Lanternfall, driven by the real engine (createEngine + step).
//
// Claim: wherever the lights are and whatever their fuel, a player standing in any room they have visited (lit or dark)
// can always get to a state where they carry a lit light with fuel left, using ordinary commands.
//
// Default run (npm test) checks a deterministic sample of the configurations. `npm run check:light` sets
// LIGHT_CHECK=full and checks every configuration the generator produces.
import { describe, expect, it } from 'vitest'
import { moveItem } from '../index.ts'
import { bareName } from '../state.ts'
import type { Engine, GameState } from '../index.ts'
import { nextRandom } from '../rng.ts'
import { lanternfallWorld } from '../worlds/lanternfall/index.ts'
import { LIGHT_SPECS } from '../worlds/lanternfall/data.ts'
import { WALKTHROUGH_COMMANDS, newLanternfall } from './lanternfall-support.ts'

const FULL = process.env.LIGHT_CHECK === 'full'
const SAMPLE_STRIDE = Number(process.env.LIGHT_STRIDE ?? 250)
const MAX_EXPANSIONS = Number(process.env.LIGHT_BOUND ?? 400)
const RANDOM_PAIRS = 12
const DIRECTIONS = [
  'north', 'south', 'east', 'west', 'northeast', 'northwest', 'southeast', 'southwest', 'up', 'down', 'in', 'out',
]
const LIGHT_IDS = Object.keys(LIGHT_SPECS)
// The candle (and the lantern) are never destroyed by the game: nothing in hooks.ts or verbs.ts moves a light to
// 'nowhere', so 'nowhere' is not a reachable configuration and is not generated.

interface LightConfig {
  place: string
  fuelFull: boolean
  lit: boolean
}

interface Configuration {
  base: GameState
  player: string
  lights: Record<string, LightConfig>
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

function initialPlace(lightId: string): string {
  return world.items[lightId].location
}

/** Starting states: the walkthrough on seed 1, after every prefix, one per distinct puzzle state. */
function startingStates(): Array<{ state: GameState; visited: string[] }> {
  const bySignature = new Map<string, { state: GameState; visited: Set<string> }>()
  let state = engine.start(1).state
  const register = (current: GameState) => {
    // After the win the engine accepts no commands, so that state cannot start a search.
    if (current.ended !== null) return
    const signature = JSON.stringify([current.flags, current.containers])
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
  return [...bySignature.values()].map((entry) => ({ state: entry.state, visited: [...entry.visited] }))
}

function lightConfigs(places: string[]): LightConfig[] {
  return places.flatMap((place) => [
    { place, fuelFull: false, lit: false },
    { place, fuelFull: true, lit: false },
    { place, fuelFull: true, lit: true },
  ])
}

function configKey(config: Configuration, signature: string): string {
  return [signature, config.player, ...LIGHT_IDS.map((id) => {
    const light = config.lights[id]
    return `${id}@${light.place}/${light.fuelFull ? 'F' : '0'}${light.lit ? 'L' : 'u'}`
  })].join('|')
}

/** The state with the lights placed as the configuration says. */
function build(config: Configuration): GameState {
  let state: GameState = { ...config.base, location: config.player }
  for (const id of LIGHT_IDS) {
    const light = config.lights[id]
    state = moveItem(state, id, light.place)
    const moved = light.place === initialPlace(id) ? state.moved.filter((movedId) => movedId !== id) : [...new Set([...state.moved, id])]
    const lit = state.lit.filter((litId) => litId !== id)
    if (light.lit) lit.push(id)
    state = {
      ...state,
      moved,
      lit,
      fuel: { ...state.fuel, [id]: light.fuelFull ? LIGHT_SPECS[id].fuel : 0 },
    }
  }
  return state
}

/** Deterministic pseudo-random choice, so a failing sample can be reproduced. */
function* sequence(seed: number): Generator<number> {
  let current = seed
  while (true) {
    const next = nextRandom(current)
    current = next.rng
    yield next.value
  }
}

function generate(): { configs: Array<{ config: Configuration; key: string }>; productSize: number } {
  const seen = new Set<string>()
  const configs: Array<{ config: Configuration; key: string }> = []
  let productSize = 0
  const picker = sequence(4242)
  for (const { state, visited } of startingStates()) {
    const signature = JSON.stringify([state.flags, state.containers])
    const places = [...visited, 'inventory']
    // Lights cannot be put into a container (the flameNeedsAir rule), so no 'in:<container>' place is generated.
    // The player may stand in any visited room, dark ones included (a light can die while they are in the dark).
    const playerRooms = visited
    const perLight = Object.fromEntries(LIGHT_IDS.map((id) => [id, lightConfigs(places)]))
    for (const player of playerRooms) {
      productSize += LIGHT_IDS.reduce((total, id) => total * perLight[id].length, 1)
      const add = (lights: Record<string, LightConfig>) => {
        const config: Configuration = { base: state, player, lights }
        const key = configKey(config, signature)
        if (seen.has(key)) return
        seen.add(key)
        configs.push({ config, key })
      }
      // Representative settings of one light while the other one takes every configuration.
      const representatives = (id: string): LightConfig[] => [
        { place: initialPlace(id), fuelFull: true, lit: false },
        { place: 'inventory', fuelFull: false, lit: false },
        { place: player, fuelFull: false, lit: false },
        { place: 'lamp_hall', fuelFull: false, lit: false },
        { place: 'chandlery', fuelFull: false, lit: false },
      ].filter((entry) => entry.place === 'inventory' || visited.includes(entry.place) || entry.place === initialPlace(id))
      for (const lantern of perLight.lantern) {
        for (const candle of representatives('tallow_candle')) add({ lantern, tallow_candle: candle })
      }
      for (const candle of perLight.tallow_candle) {
        for (const lantern of representatives('lantern')) add({ lantern, tallow_candle: candle })
      }
      for (let count = 0; count < RANDOM_PAIRS; count += 1) {
        const lantern = perLight.lantern[Math.floor(picker.next().value * perLight.lantern.length)]
        const candle = perLight.tallow_candle[Math.floor(picker.next().value * perLight.tallow_candle.length)]
        add({ lantern, tallow_candle: candle })
      }
    }
  }
  return { configs, productSize }
}

function carriesUsableLight(state: GameState): boolean {
  return state.lit.some((id) => state.items[id] === 'inventory' && (state.fuel[id] ?? 0) > 0)
}

/**
 * Search-space reduction: only the lantern can be refuelled, so a burnt-out candle can never become useful again.
 * Where it lies is dropped from the key and its commands are not tried (otherwise the search spends its whole
 * bound dropping a dead candle in every room). A dead lantern keeps its place, because the vat can revive it.
 */
function inert(state: GameState, id: string): boolean {
  return id !== 'lantern' && (state.fuel[id] ?? 0) <= 0
}

function searchKey(state: GameState): string {
  return [
    state.location,
    state.containers.cabinet?.open ? 'cabinet-open' : 'cabinet-shut',
    ...LIGHT_IDS.map((id) => (inert(state, id) ? `${id}:dead` : `${id}:${state.items[id]}/${state.lit.includes(id) ? 'L' : 'u'}`)),
    `lantern-fuel:${(state.fuel.lantern ?? 0) > 0}`,
  ].join('|')
}

function commandsFrom(state: GameState): string[] {
  const exits = Object.keys(world.rooms[state.location].exits)
  const commands = DIRECTIONS.filter((direction) => exits.includes(direction)).map((direction) => `go ${direction}`)
  for (const id of LIGHT_IDS) {
    if (inert(state, id)) continue
    const noun = bareName(world.items[id])
    commands.push(`take ${noun}`, `drop ${noun}`, `fill ${noun}`, `light ${noun}`)
  }
  commands.push('take all')
  return commands
}

interface SearchResult {
  success: boolean
  expansions: number
  exhausted: boolean
  frontier: string[]
}

function search(start: GameState): SearchResult {
  if (carriesUsableLight(start)) return { success: true, expansions: 0, exhausted: false, frontier: [] }
  const seen = new Set<string>([searchKey(start)])
  const queue: GameState[] = [start]
  let expansions = 0
  for (let head = 0; head < queue.length; head += 1) {
    if (expansions >= MAX_EXPANSIONS) {
      return { success: false, expansions, exhausted: false, frontier: queue.slice(head).map(searchKey) }
    }
    expansions += 1
    const current = queue[head]
    const inDarkWithoutLight = Boolean(world.rooms[current.location].dark) && !current.lit.some((id) => current.items[id] === 'inventory')
    for (const command of commandsFrom(current)) {
      const starts = command.startsWith('go ') && inDarkWithoutLight
        ? SAFE_RNG.map((rng) => ({ ...current, rng }))
        : [current]
      for (const from of starts) {
        const next = engine.step(from, command).state
        if (carriesUsableLight(next)) return { success: true, expansions, exhausted: false, frontier: [] }
        const key = searchKey(next)
        if (seen.has(key)) continue
        seen.add(key)
        queue.push(next)
      }
    }
  }
  return { success: false, expansions, exhausted: true, frontier: [] }
}

function describeConfig(config: Configuration, key: string): string {
  const lights = LIGHT_IDS.map((id) => {
    const light = config.lights[id]
    return `${id} in ${light.place}, ${light.fuelFull ? 'full fuel' : 'no fuel'}, ${light.lit ? 'lit' : 'unlit'}`
  })
  return `player in ${config.player}; ${lights.join('; ')} [${key}]`
}

describe('lanternfall light invariant (real engine)', () => {
  const { configs, productSize } = generate()
  // LIGHT_FILTER narrows the run to configurations whose key contains the text (for reproducing one failure).
  const filter = process.env.LIGHT_FILTER
  const selected = filter
    ? configs.filter((entry) => entry.key.includes(filter))
    : FULL ? configs : configs.filter((_, index) => index % SAMPLE_STRIDE === 0)
  // LIGHT_SHARD=k/n runs only every n-th configuration starting at k (0-based), so a full run can be split across
  // parallel processes: `for shard in 0 1 2 3; do LIGHT_SHARD=$shard/4 npm run check:light & done`.
  const [shardIndex, shardCount] = (process.env.LIGHT_SHARD ?? '0/1').split('/').map(Number)
  const chosen = selected.filter((_, index) => index % shardCount === shardIndex)

  it('has a sound set of random rng values', () => {
    expect(SAFE_RNG.length).toBe(3)
  })

  it('generates configurations', () => {
    console.log(
      `light invariant: ${configs.length} configurations generated (full cross product would be ${productSize}); `
      + `running ${chosen.length} (${FULL ? 'full' : `sampled 1 in ${SAMPLE_STRIDE}`}); 'nowhere' not generated (lights are never consumed)`,
    )
    expect(chosen.length).toBeGreaterThan(filter ? 0 : 100)
  })

  it('every configuration reaches a lit light with fuel', () => {
    const started = Date.now()
    const failures: string[] = []
    let deepest = 0
    for (const { config, key } of chosen) {
      const result = search(build(config))
      deepest = Math.max(deepest, result.expansions)
      if (result.success) continue
      failures.push(
        `${describeConfig(config, key)} -> ${result.exhausted ? 'search space exhausted' : 'expansion bound hit'} after ${result.expansions} expansions; `
        + `frontier: ${[...new Set(result.frontier)].slice(0, 6).join(' ; ') || '(empty)'}`,
      )
      if (failures.length >= Number(process.env.LIGHT_MAXFAIL ?? 10)) break
    }
    console.log(`light invariant: ${chosen.length} configurations in ${((Date.now() - started) / 1000).toFixed(1)}s, deepest search ${deepest} expansions, ${failures.length} failures`)
    expect(failures).toEqual([])
  }, FULL ? 0 : 3_600_000)
})
