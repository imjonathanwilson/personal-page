// Puzzle logic, creatures and vocabulary for Lanternfall. Hooks are pure: state in, new state out.
import {
  awardEvent, carriesLitLight, getFlag, handled, isLit, moveItem, pass, setFlag, setFuel,
} from '../../helpers.ts'
import { bareName, capitalize } from '../../state.ts'
import { runVerb } from '../../verbs.ts'
import type { GameState, Hook, HookContext, HookResult, ItemId, RoomId, WorldDef } from '../../types.ts'
import { ROOM_SPECS, TREASURE_ROOM } from './data.ts'
import { MESSAGES, RAT_ESCAPES, ROOM_VARIANTS } from './prose.ts'

type Handler = (context: HookContext) => HookResult | null

const LANTERN_FUEL = 400
const BELL_ORDER: ItemId[] = ['bell_great', 'bell_middle', 'bell_small']
const BELL_LINES: Record<string, string> = {
  bell_great: MESSAGES.bellGreat,
  bell_middle: MESSAGES.bellMiddle,
  bell_small: MESSAGES.bellSmall,
}
const MIRROR_FACINGS = ['south', 'west', 'north', 'east']
const HOOD_ROOM: RoomId = 'hollow'
const MOTH_ROOMS: RoomId[] = ['moth_choir', 'silk_ledge', 'hollow']
const RAT_DOMAIN: RoomId[] = ['dipping_hall', 'mould_room', 'drying_loft', 'rat_run', 'tallow_cellars']
const RAT_NEST: RoomId = 'rat_nest'
const RAT_START: RoomId = 'rat_run'
const RAT_FLAVOUR = [MESSAGES.ratFlavour1, MESSAGES.ratFlavour2, MESSAGES.ratFlavour3, MESSAGES.ratFlavour4]
const MOTH_FLUTTER = [MESSAGES.mothFlutter1, MESSAGES.mothFlutter2, MESSAGES.mothFlutter3, MESSAGES.mothFlutter4]

/** Rooms the rat can reach from each of its rooms, taken from the generated map. */
const RAT_NEIGHBOURS: Record<RoomId, RoomId[]> = Object.fromEntries(
  RAT_DOMAIN.map((room) => {
    const spec = ROOM_SPECS.find((candidate) => candidate.id === room)
    const neighbours = (spec?.exits ?? []).map((exit) => exit.to).filter((target) => RAT_DOMAIN.includes(target))
    return [room, neighbours]
  }),
)

function fillTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match))
}

function solved(state: GameState, puzzleId: string): boolean {
  return getFlag(state, `puzzle:${puzzleId}`) === true
}

function award(state: GameState, world: WorldDef, eventId: string, lines: string[]): { state: GameState; output: string[] } {
  const result = awardEvent(state, world, eventId)
  return { state: result.state, output: [...lines, ...result.output] }
}

/** Treasure ids in the world, and how many of them have already scored. */
function treasureIds(world: WorldDef): ItemId[] {
  return Object.values(world.items).filter((item) => item.treasure).map((item) => item.id)
}

function keepingsHome(state: GameState, world: WorldDef): number {
  return treasureIds(world).filter((itemId) => state.awarded.includes(`treasure:${itemId}`)).length
}

/** True while a lit light source lies on the floor of the Moth Choir. */
function mothsLured(state: GameState): boolean {
  return state.lit.some((itemId) => state.items[itemId] === 'moth_choir')
}

// ---------- state-dependent text ----------

export function roomDescription(roomId: RoomId, base: string, state: GameState, world: WorldDef): string {
  const variants = ROOM_VARIANTS[roomId]
  if (!variants) return base
  switch (roomId) {
    case 'lamp_hall': {
      if (getFlag(state, 'won') === true) return variants.kindled
      const count = keepingsHome(state, world)
      if (count === 0) return variants.none
      if (count <= 3) return variants.few
      if (count <= 7) return variants.many
      if (count < treasureIds(world).length) return variants.nearly
      return variants.all
    }
    case 'chain_gallery': return solved(state, 'p_rope') ? variants.tied : variants.loose
    case 'ice_hall': return solved(state, 'p_ice') ? variants.melted : variants.frozen
    case 'hollow':
      if (mothsLured(state)) return variants.empty
      return state.items.silk_hood === 'hollow' ? variants.moths : variants.mothsBare
    case 'underlight': return state.items.ember === 'underlight' ? variants.ember : variants.bare
    case 'eye_corridor': return solved(state, 'p_mirror') ? variants.open : variants.shut
    case 'bell_vault': return solved(state, 'p_bells') ? variants.open : variants.shut
    case 'north_landing':
      if (solved(state, 'p_sluice')) return variants.drained
      return solved(state, 'p_ferry') ? variants.fitted : variants.high
    case 'grinders_shop': return state.items.amber_pane === 'nowhere' ? variants.covered : variants.bare
    case 'wreck_hall': return state.items.last_link === 'nowhere' ? variants.glint : variants.searched
    case 'cenotaph': return solved(state, 'p_shade') ? variants.kept : variants.waiting
    case 'far_shore': return solved(state, 'p_homeward') ? variants.open : variants.shut
    default: return base
  }
}

/** Item descriptions that change as puzzles are solved. Returns the plain text when there is no change. */
export function itemDescription(itemId: ItemId, base: string): string | ((state: GameState) => string) {
  switch (itemId) {
    case 'hearth': return (state) => (state.items.brass_key === 'nowhere' ? base : MESSAGES.hearthSearched)
    case 'ice_sheet': return (state) => (solved(state, 'p_ice') ? MESSAGES.iceMelted : base)
    case 'iron_ring': return (state) => (solved(state, 'p_rope') ? MESSAGES.ringTied : base)
    case 'shards': return (state) => (state.items.last_link === 'nowhere' ? base : MESSAGES.shardsEmptied)
    case 'dust_sheet': return (state) => (state.items.amber_pane === 'nowhere' ? base : MESSAGES.sheetAside)
    case 'winch': return (state) => (solved(state, 'p_ferry') ? MESSAGES.winchFitted : base)
    case 'shade': return (state) => (solved(state, 'p_shade') ? MESSAGES.shadeSatisfied : base)
    case 'wheel': return (state) => (solved(state, 'p_sluice') ? MESSAGES.wheelSpent : base)
    case 'ring_door': return (state) => (solved(state, 'p_homeward') ? MESSAGES.ringDoorStands : base)
    case 'shrine_lamp': return (state) => (solved(state, 'p_shade') ? MESSAGES.shrineBurning : base)
    default: return base
  }
}

// ---------- verb handlers ----------

const fillHandler: Handler = ({ state, command }) => {
  const target = command.direct
  if (target !== 'lantern' && target !== 'tallow_vat') return null
  if (state.location !== 'lamp_hall') return handled(state, [MESSAGES.nothingToFill])
  if (target === 'tallow_vat' && state.items.lantern !== 'inventory') return handled(state, [MESSAGES.vatNoLantern])
  if (state.fuel.lantern === LANTERN_FUEL) return handled(state, [MESSAGES.vatFull])
  return handled(setFuel(state, 'lantern', LANTERN_FUEL), [MESSAGES.vatFill])
}

const searchHandler: Handler = ({ state, command }) => {
  if (command.direct === 'hearth' && state.location === 'lodge' && state.items.brass_key === 'nowhere') {
    return handled(moveItem(state, 'brass_key', 'lodge'), [MESSAGES.searchHearth])
  }
  if (command.direct === 'shards' && state.location === 'wreck_hall' && state.items.last_link === 'nowhere') {
    const revealed = setFlag(moveItem(state, 'last_link', 'wreck_hall'), 'puzzle:p_shards', true)
    return handled(revealed, [MESSAGES.shardsSearched])
  }
  return null
}

const putHandler: Handler = (context) => {
  const { state, world, command } = context
  const itemId = command.direct
  const targetId = command.indirect
  if (!itemId || !targetId) return null
  if (world.items[itemId].light && world.items[targetId].container) return handled(state, [MESSAGES.flameNeedsAir])
  // "use lantern on ice" and "put lantern on ice" bring a flame to the ice.
  if (world.items[itemId].light && targetId === 'ice_sheet') return meltHandler({ ...context, command: { ...command, verb: 'melt', direct: 'ice_sheet', indirect: undefined } })
  if (targetId === 'great_lamp' && state.items[itemId] === 'inventory') {
    // "put keeping in the cradle" is the same act as dropping it beneath the Great Lamp.
    const laid = dropHandler({ state, world, command: { ...command, verb: 'drop', indirect: undefined, preposition: undefined }, random: context.random })
    return laid ?? handled(moveItem(state, itemId, state.location), ['Dropped.'])
  }
  if (itemId === 'crank' && targetId === 'winch' && state.items.crank === 'inventory') {
    const fitted = setFlag(moveItem(state, 'crank', 'nowhere'), 'puzzle:p_ferry', true)
    const result = award(fitted, world, 'e_ferry', [MESSAGES.crankFit])
    return handled(result.state, result.output)
  }
  return null
}

const ringHandler: Handler = ({ state, command }) => {
  const bellId = command.direct
  if (bellId === 'tuning_bell') return handled(state, [MESSAGES.tuningRings])
  const position = bellId ? BELL_ORDER.indexOf(bellId) : -1
  if (!bellId || position < 0) return null
  const lines = [BELL_LINES[bellId]]
  if (solved(state, 'p_bells')) return handled(state, lines)
  const progress = Number(getFlag(state, 'bells:progress') ?? 0)
  if (progress === position) {
    if (position === BELL_ORDER.length - 1) {
      const opened = setFlag(setFlag(state, 'bells:progress', 0), 'puzzle:p_bells', true)
      return handled(opened, [...lines, MESSAGES.bellsSolved])
    }
    return handled(setFlag(state, 'bells:progress', progress + 1), lines)
  }
  // Out of order: ringing the first bell starts a fresh attempt, anything else resets.
  if (position === 0) return handled(setFlag(state, 'bells:progress', 1), lines)
  return handled(setFlag(state, 'bells:progress', 0), [...lines, MESSAGES.bellsWrongOrder])
}

const moveHandler: Handler = (context) => {
  const { state, command } = context
  if (command.direct === 'hearth') return searchHandler({ ...context, command: { ...command, verb: 'search' } })
  // Pushing or pulling the mirror swings it round, just like turning it.
  if (command.direct === 'mirror') return turnHandler({ ...context, command: { ...command, verb: 'turn', direction: undefined } })
  // The gauge says the level falls when the sluice is drawn: pulling the wheel is turning it.
  if (command.direct === 'wheel') return turnHandler({ ...context, command: { ...command, verb: 'turn', direction: undefined } })
  if (command.direct !== 'dust_sheet' || state.items.amber_pane !== 'nowhere') return null
  const revealed = setFlag(moveItem(state, 'amber_pane', 'grinders_shop'), 'puzzle:p_pane', true)
  return handled(revealed, [MESSAGES.sheetMoved])
}

const turnHandler: Handler = (context) => {
  const { state, world, command } = context
  // Turning the crank where the unfitted winch stands is the same act as fitting it ("turn crank in winch").
  if (command.direct === 'crank' || (command.direct === 'winch' && command.indirect === 'crank')) {
    const winchHere = state.items.winch === state.location && !solved(state, 'p_ferry')
    if (winchHere && state.items.crank === 'inventory') {
      return putHandler({ ...context, command: { ...command, verb: 'put', direct: 'crank', indirect: 'winch' } })
    }
    return handled(state, [winchHere ? MESSAGES.crankNotHeld : MESSAGES.crankNeedsWinch])
  }
  if (command.direct === 'wheel') {
    if (solved(state, 'p_sluice')) return handled(state, [MESSAGES.wheelDone])
    const drained = setFlag(state, 'puzzle:p_sluice', true)
    const result = award(drained, world, 'e_sluice', [MESSAGES.wheelTurns])
    return handled(result.state, result.output)
  }
  if (command.direct === 'mirror') {
    // "turn mirror west" sets the facing; a bare "turn mirror" cycles to the next one.
    const requested = command.direction === undefined ? -1 : MIRROR_FACINGS.indexOf(command.direction)
    if (command.direction !== undefined && requested < 0) return handled(state, [MESSAGES.mirrorFourWays])
    const facingIndex = requested >= 0 ? requested : (Number(getFlag(state, 'mirror:facing') ?? 0) + 1) % MIRROR_FACINGS.length
    const facing = MIRROR_FACINGS[facingIndex]
    let current = setFlag(state, 'mirror:facing', facingIndex)
    const lines = [fillTemplate(MESSAGES.mirrorFacing, { facing })]
    if (facing === 'east' && !solved(current, 'p_mirror')) {
      current = setFlag(current, 'puzzle:p_mirror', true)
      const result = award(current, world, 'e_mirror', [...lines, MESSAGES.eyeOpens])
      return handled(result.state, result.output)
    }
    return handled(current, lines)
  }
  return null
}

const meltHandler: Handler = ({ state, command }) => {
  if (command.direct !== 'ice_sheet') return null
  if (!carriesLitLight(state)) return handled(state, [MESSAGES.iceNeedsFlame])
  if (state.items.rime_crown !== 'nowhere') return null
  const melted = setFlag(moveItem(state, 'rime_crown', 'ice_hall'), 'puzzle:p_ice', true)
  return handled(melted, [MESSAGES.iceMelts])
}

/** The ice text promises patience: waiting in the Ice Hall with a flame in hand does what melt does. */
const waitHandler: Handler = (context) => {
  const { state, command } = context
  if (state.location !== 'ice_hall' || solved(state, 'p_ice') || !carriesLitLight(state)) return null
  return meltHandler({ ...context, command: { ...command, verb: 'melt', direct: 'ice_sheet' } })
}

function speakHomeward({ state, world }: HookContext): HookResult {
  if (state.location !== 'far_shore') return handled(state, [MESSAGES.homewardElsewhere])
  if (solved(state, 'p_homeward')) return handled(state, [MESSAGES.homewardOpens])
  const result = award(setFlag(state, 'puzzle:p_homeward', true), world, 'e_homeward', [MESSAGES.homewardOpens])
  return handled(result.state, result.output)
}

const sayHandler: Handler = (context) => {
  const words = (context.command.text ?? '').split(' ')
  return words.includes('homeward') ? speakHomeward(context) : null
}

const homewardHandler: Handler = (context) => speakHomeward(context)

const tieHandler: Handler = ({ state, command }) => {
  if (command.direct === 'iron_ring' && solved(state, 'p_rope')) return handled(state, [MESSAGES.ropeAlreadyTied])
  if (command.direct !== 'rope') return null
  if (state.items.rope !== 'inventory') return handled(state, ["You aren't carrying that."])
  const tiesToRing = state.location === 'chain_gallery' && (command.indirect === undefined || command.indirect === 'iron_ring')
  if (!tiesToRing) return handled(state, [MESSAGES.ropeNeedsRing])
  const tied = setFlag(moveItem(state, 'rope', 'nowhere'), 'puzzle:p_rope', true)
  return handled(tied, [MESSAGES.ropeTied])
}

const giveHandler: Handler = ({ state, command }) => {
  if (command.indirect !== 'shade') return null
  const gift = command.direct
  // Once her lamp burns she is content, whatever else is offered.
  if (solved(state, 'p_shade') && gift !== undefined && state.items[gift] === 'inventory') return handled(state, [MESSAGES.shadeDone])
  if (gift === 'tallow_candle' || gift === 'founder_candle') {
    const flame = isLit(state, gift)
    return handled(state, [flame ? MESSAGES.shadeDeclinesCandle : MESSAGES.shadeDeclinesColdCandle])
  }
  if (gift !== 'lantern') {
    return gift !== undefined && state.items[gift] === 'inventory' ? handled(state, [MESSAGES.shadeDeclinesOther]) : null
  }
  if (state.items.lantern !== 'inventory') return handled(state, ["You aren't carrying that."])
  if (solved(state, 'p_shade')) return handled(state, [MESSAGES.shadeDone])
  if (!isLit(state, 'lantern')) return handled(state, [MESSAGES.shadeUnlit])
  // She lights the shrine lamp with it and hands it back still burning, so the lantern does not move.
  const gifted = setFlag(moveItem(state, 'signet', 'inventory'), 'puzzle:p_shade', true)
  return handled(gifted, [MESSAGES.shadeGiftLit])
}

const kindleHandler: Handler = ({ state, world, command }) => {
  // "ignite lantern" and "kindle the candle" light a light of your own, as "light" does.
  if (command.direct !== undefined && world.items[command.direct].light) {
    const lit = runVerb(state, world, { ...command, verb: 'light' })
    return handled(lit.state, lit.output)
  }
  if (command.direct !== undefined && command.direct !== 'great_lamp') return null
  if (state.location !== 'lamp_hall') return handled(state, [MESSAGES.kindleNothing])
  const missing = treasureIds(world).length - keepingsHome(state, world)
  if (missing > 0) return handled(state, [fillTemplate(MESSAGES.kindleMissing, { count: missing })])
  const result = award(setFlag(state, 'won', true), world, 'e_relight', [MESSAGES.kindleWin])
  return handled(result.state, result.output)
}

const lightHandler: Handler = ({ state, command }) => {
  if (command.direct === 'great_lamp') return handled(state, [MESSAGES.lightLampHint])
  if (command.direct === 'founder_candle') return handled(state, [MESSAGES.founderNoFlame])
  if (command.direct === 'shrine_lamp') return handled(state, [solved(state, 'p_shade') ? MESSAGES.lightShrineDone : MESSAGES.lightShrineHint])
  return null
}

/** A keeping that has scored and lies in Lantern Hall is home for good (amendment 2). */
function isKeepingHome(state: GameState, itemId: ItemId): boolean {
  return state.awarded.includes(`treasure:${itemId}`) && state.items[itemId] === TREASURE_ROOM
}

const takeHandler: Handler = ({ state, world, command }) => {
  // The moths cover the hood only where they roost: once it is out of the hollow it is just a hood.
  const hoodCovered = state.items.silk_hood === HOOD_ROOM && state.location === HOOD_ROOM && !mothsLured(state)
  // A keeping already home stays home, the hood included, so this answer comes before the hood's own rule.
  if (command.direct !== undefined && isKeepingHome(state, command.direct)) return handled(state, [MESSAGES.keepingHome])
  if (command.direct === 'silk_hood') {
    if (state.items.silk_hood !== HOOD_ROOM) return null
    return mothsLured(state) ? pass(state, [MESSAGES.hoodFree]) : handled(state, [MESSAGES.hoodCovered])
  }
  if (command.all && (hoodCovered || state.location === TREASURE_ROOM)) {
    // Take everything except the hood, which the moths still cover, and the keepings already home.
    let current = state
    const lines: string[] = []
    let keepingsLeft = false
    for (const item of Object.values(world.items)) {
      if (!item.portable || current.items[item.id] !== state.location) continue
      if (item.id === 'silk_hood' && hoodCovered) continue
      if (isKeepingHome(state, item.id)) {
        keepingsLeft = true
        continue
      }
      current = moveItem(current, item.id, 'inventory')
      lines.push(`${capitalize(bareName(item))}: Taken.`)
    }
    if (hoodCovered) lines.push(MESSAGES.hoodCovered)
    if (keepingsLeft) lines.push(MESSAGES.keepingHome)
    // Nothing to take: let the plain "nothing here to take" answer stand instead of a blank reply.
    return lines.length === 0 ? null : handled(current, lines)
  }
  return null
}

const openHandler: Handler = (context) => {
  if (context.command.direct === 'wheel') return turnHandler({ ...context, command: { ...context.command, verb: 'turn', direction: undefined } })
  return ringDoorHandler(context)
}

const ringDoorHandler: Handler = ({ state, command }) => {
  if (command.direct !== 'ring_door') return null
  if (command.verb === 'knock') return handled(state, [solved(state, 'p_homeward') ? MESSAGES.ringDoorOpen : MESSAGES.ringDoorKnock])
  return handled(state, [solved(state, 'p_homeward') ? MESSAGES.ringDoorOpen : MESSAGES.ringDoorWord])
}

const dropHandler: Handler = ({ state, world, command }) => {
  const itemId = command.direct
  if (!itemId || command.all || state.items[itemId] !== 'inventory') return null
  const item = world.items[itemId]
  if (item.treasure && state.location === 'lamp_hall') {
    return handled(moveItem(state, itemId, 'lamp_hall'), ['Dropped.', MESSAGES.keepingLaid])
  }
  // The lure works on the choir floor only, so the ledge and the hollow get a nudge.
  if (isLit(state, itemId) && (state.location === 'silk_ledge' || state.location === 'hollow')) {
    return pass(state, [MESSAGES.mothsIgnore])
  }
  return null
}

const HANDLERS: Record<string, Handler> = {
  open: openHandler,
  unlock: ringDoorHandler,
  lock: ringDoorHandler,
  knock: ringDoorHandler,
  drop: dropHandler,
  fill: fillHandler,
  search: searchHandler,
  put: putHandler,
  ring: ringHandler,
  move: moveHandler,
  pull: moveHandler,
  turn: turnHandler,
  melt: meltHandler,
  wait: waitHandler,
  push: moveHandler,
  say: sayHandler,
  homeward: homewardHandler,
  tie: tieHandler,
  give: giveHandler,
  kindle: kindleHandler,
  light: lightHandler,
  take: takeHandler,
}

/** Ferry crossings are announced before the new room is described. */
const rideHandler: Handler = ({ state, command }) => {
  if (command.verb !== 'go') return null
  const boarding =
    (state.location === 'north_landing' && command.direction === 'south') ||
    (state.location === 'far_shore' && command.direction === 'north')
  if (!boarding || !solved(state, 'p_ferry')) return null
  return pass(state, [MESSAGES.ferryRide])
}

/** "look in the hearth" / "look through the shards" search where the world has something to find. */
const LOOK_INSIDE = /^\s*look\s+(in|inside|into|through|under|beneath|behind)\b/i
/** "look under the sheet" lifts it, like "move sheet". */
const LOOK_UNDER = /^\s*look\s+(under|beneath|behind)\b/i

export const onCommand: Hook = (context) => {
  if (context.command.verb === 'examine' && LOOK_INSIDE.test(context.command.raw)) {
    const searched = searchHandler(context)
    if (searched) return searched
    if (context.command.direct === 'dust_sheet' && LOOK_UNDER.test(context.command.raw)) return moveHandler(context)
  }
  const ride = rideHandler(context)
  if (ride) return ride
  const handler = Object.hasOwn(HANDLERS, context.command.verb) ? HANDLERS[context.command.verb] : undefined
  return handler ? handler(context) : null
}

// ---------- after each turn ----------

function pick(context: HookContext, state: GameState, lines: string[]): { state: GameState; line: string } {
  const roll = context.random(state, lines.length)
  return { state: roll.state, line: lines[roll.value] }
}

function runRat(context: HookContext, start: GameState, output: string[]): GameState {
  const { world } = context
  let current = start
  let ratRoom = String(getFlag(current, 'rat:room') ?? RAT_START)
  const move = context.random(current, 2)
  current = move.state
  if (move.value === 0) {
    const neighbours = RAT_NEIGHBOURS[ratRoom] ?? []
    const choice = context.random(current, neighbours.length)
    current = choice.state
    ratRoom = neighbours[choice.value] ?? ratRoom
  }
  current = setFlag(current, 'rat:room', ratRoom)
  let stole = false
  for (const item of Object.values(world.items)) {
    if (current.items[item.id] !== ratRoom || !item.portable || item.light || item.treasure) continue
    const chance = context.random(current, 3)
    current = chance.state
    if (chance.value !== 0) continue
    current = moveItem(current, item.id, RAT_NEST)
    stole = true
    output.push(fillTemplate(MESSAGES.ratSteals, {
      item: bareName(item), room: world.rooms[ratRoom].name, escape: RAT_ESCAPES[ratRoom] ?? 'into the dark',
    }))
  }
  if (!stole && current.location === ratRoom) {
    const chance = context.random(current, 3)
    current = chance.state
    if (chance.value === 0) {
      const line = pick(context, current, RAT_FLAVOUR)
      current = line.state
      output.push(line.line)
    }
  }
  return current
}

export const afterTurn: Hook = (context) => {
  const { world } = context
  let current = context.state
  const output: string[] = []

  // After a fall, the lantern comes home with the player so the way down is never lost.
  if (current.deaths > Number(getFlag(current, 'deaths:handled') ?? 0)) {
    current = setFlag(current, 'deaths:handled', current.deaths)
    // Only a lantern lying in the dark is fetched back (amendment 17): one left lit in a lit room stays put.
    const lanternPlace = current.items.lantern
    const lyingInLitRoom = ROOM_SPECS.some((room) => room.id === lanternPlace && !room.dark)
    if (current.items.lantern !== 'inventory' && !lyingInLitRoom) {
      current = moveItem(current, 'lantern', 'inventory')
      output.push(MESSAGES.respawnLantern)
    }
  }

  if (isLit(current, 'lantern')) {
    const first = awardEvent(current, world, 'e_light')
    current = first.state
    output.push(...first.output)
    // The vat hint is for a lantern the player carries or can see, like the dimming warnings.
    const lanternSeen = current.items.lantern === 'inventory' || current.items.lantern === current.location
    if (current.fuel.lantern === 25 && lanternSeen) output.push(MESSAGES.lanternLowVat)
  }

  const lured = mothsLured(current)
  const wasLured = getFlag(current, 'moths:away') === true
  if (lured !== wasLured) {
    current = setFlag(current, 'moths:away', lured)
    if (current.location === 'moth_choir') output.push(lured ? MESSAGES.mothsLeave : MESSAGES.mothsReturn)
  }
  // The moths have left the hollow, so it has none to flutter there.
  const hollowEmpty = lured && current.location === 'hollow'
  if (MOTH_ROOMS.includes(current.location) && !hollowEmpty) {
    const chance = context.random(current, 3)
    current = chance.state
    if (chance.value === 0) {
      const line = pick(context, current, MOTH_FLUTTER)
      current = line.state
      output.push(line.line)
    }
  }

  current = runRat(context, current, output)
  return { state: current, output, handled: false }
}

export const vocabulary: Record<string, string> = {
  ring: 'ring',
  toll: 'ring',
  melt: 'melt',
  thaw: 'melt',
  tie: 'tie',
  fasten: 'tie',
  kindle: 'kindle',
  homeward: 'homeward',
  lift: 'move',
  uncover: 'move',
  strike: 'ring',
  knock: 'knock',
  heat: 'melt',
  warm: 'melt',
  aim: 'turn',
  point: 'turn',
  swivel: 'turn',
  place: 'put',
  lay: 'put',
  remove: 'move',
  draw: 'pull',
  fit: 'put',
  insert: 'put',
  hand: 'give',
  show: 'give',
  offer: 'give',
  present: 'give',
  attach: 'tie',
  secure: 'tie',
  knot: 'tie',
  chant: 'say',
  whisper: 'say',
  utter: 'say',
  sift: 'search',
  ignite: 'kindle',
  relight: 'kindle',
  spin: 'turn',
  bring: 'give',
  name: 'say',
}
