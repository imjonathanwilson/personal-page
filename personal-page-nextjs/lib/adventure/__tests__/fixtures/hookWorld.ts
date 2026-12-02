import type { GameState, Hook, HookResult, WorldDef } from '../../types.ts'

/**
 * Purpose-built fixture for hook tests. All hooks are pure and return new state objects.
 *
 * Verb behaviour (hall = start room, rod and chest and idol start in the hall):
 * - give/throw/pour/attack: every hook level prints a marker line so dispatch order is visible.
 *   - give: nobody handles it (all handled:false), room hook also sets flags.roomSeen.
 *   - throw: room and direct pass, the indirect item handles it (chain stops before the world hook).
 *   - pour: the room hook handles it (chain stops immediately).
 *   - attack: room passes, the direct item (idol) handles it.
 * - wave/brandish rod: world hook sets flags.bridge, which opens the east exit.
 * - kelvar: lone magic word, world hook sets flags.kelvar.
 * - say "open sesame": world hook sets flags.sesame.
 * - gamble: world hook rolls context.random(state, 1000) and stores it in flags.lastRoll.
 * - afterTurn counts turns in flags.ticks.
 */

export const HOOK_MARKERS = {
  room: 'room hook',
  direct: 'direct hook',
  indirect: 'indirect hook',
  world: 'world hook',
} as const

/** Every flag key this fixture's hooks may set. */
export const HOOK_FLAG_KEYS = ['roomSeen', 'bridge', 'kelvar', 'sesame', 'lastRoll', 'ticks']

function withFlag(state: GameState, key: string, value: boolean | number | string): GameState {
  return { ...state, flags: { ...state.flags, [key]: value } }
}

const marked = (state: GameState, marker: string, handled: boolean): HookResult => ({
  state,
  output: [marker],
  handled,
})

const roomHook: Hook = ({ state, command }) => {
  if (command.verb === 'give') {
    return marked(withFlag(state, 'roomSeen', true), HOOK_MARKERS.room, false)
  }
  if (command.verb === 'throw' || command.verb === 'attack') {
    return marked(state, HOOK_MARKERS.room, false)
  }
  if (command.verb === 'pour') {
    return { state, output: [HOOK_MARKERS.room, 'The room swallows the pour.'], handled: true }
  }
  return null
}

const rodHook: Hook = ({ state, command }) => {
  if (command.direct !== 'rod') return null
  if (command.verb === 'give' || command.verb === 'throw' || command.verb === 'pour') {
    return marked(state, HOOK_MARKERS.direct, false)
  }
  return null
}

const idolHook: Hook = ({ state, command }) => {
  if (command.verb === 'attack' && command.direct === 'idol') {
    return { state, output: [HOOK_MARKERS.direct, 'The idol does not even blink.'], handled: true }
  }
  if (command.indirect !== 'idol') return null
  if (command.verb === 'give') return marked(state, HOOK_MARKERS.indirect, false)
  if (command.verb === 'throw') {
    return { state, output: [HOOK_MARKERS.indirect, 'The idol catches it and tosses it back.'], handled: true }
  }
  return null
}

const worldHook: Hook = ({ state, command, random }) => {
  switch (command.verb) {
    case 'give':
    case 'throw':
    case 'pour':
    case 'attack':
      return marked(state, HOOK_MARKERS.world, false)
    case 'wave':
      if (command.direct !== 'rod') return null
      return {
        state: withFlag(state, 'bridge', true),
        output: ['The rod hums and a bridge of light spans the chasm.'],
        handled: true,
      }
    case 'kelvar':
      return { state: withFlag(state, 'kelvar', true), output: ['The word rings out.'], handled: true }
    case 'say':
      if (command.text === 'open sesame') {
        return { state: withFlag(state, 'sesame', true), output: ['The far wall grinds aside.'], handled: true }
      }
      return null
    case 'gamble': {
      const roll = random(state, 1000)
      return {
        state: withFlag(roll.state, 'lastRoll', roll.value),
        output: [`The dice show ${roll.value}.`],
        handled: true,
      }
    }
    default:
      return null
  }
}

export const hookWorld: WorldDef = {
  id: 'hook-fixture',
  version: 1,
  title: 'Hook Fixture',
  intro: ['HOOK FIXTURE'],
  start: 'hall',
  treasureRoom: 'hall',
  scoreEvents: [],
  rooms: {
    hall: {
      id: 'hall',
      name: 'Hook Hall',
      description: 'A bare hall with a chasm to the east.',
      exits: {
        east: {
          to: 'ledge',
          when: (state) => state.flags.bridge === true,
          blocked: 'The chasm is too wide to cross.',
        },
        north: { to: 'ledge', when: () => false },
      },
      onCommand: roomHook,
    },
    ledge: {
      id: 'ledge',
      name: 'Far Ledge',
      description: 'A narrow ledge on the far side of the chasm.',
      exits: { west: 'hall' },
    },
  },
  items: {
    rod: {
      id: 'rod',
      name: 'a copper rod',
      nouns: ['rod'],
      description: 'A copper rod, warm to the touch.',
      location: 'hall',
      portable: true,
      onCommand: rodHook,
    },
    idol: {
      id: 'idol',
      name: 'a stone idol',
      nouns: ['idol'],
      description: 'A squat stone idol.',
      location: 'hall',
      portable: false,
      onCommand: idolHook,
    },
    chest: {
      id: 'chest',
      name: 'a wooden chest',
      nouns: ['chest'],
      description: 'A plain wooden chest.',
      location: 'hall',
      portable: false,
      container: { openable: true, open: false, locked: false },
    },
    coin: {
      id: 'coin',
      name: 'a gold coin',
      nouns: ['coin'],
      description: 'A gold coin.',
      location: 'in:chest',
      portable: true,
    },
  },
  isWon: () => false,
  ending: [],
  afterTurn: ({ state }) => {
    const previous = typeof state.flags.ticks === 'number' ? state.flags.ticks : 0
    return { state: withFlag(state, 'ticks', previous + 1), output: [], handled: false }
  },
  onCommand: worldHook,
  vocabulary: { wave: 'wave', brandish: 'wave', kelvar: 'kelvar', gamble: 'gamble' },
}
