import { awardEvent } from '../../scoring.ts'
import type { WorldDef } from '../../types.ts'

/** Permanent test fixture: a tiny world that exercises light, containers, keys and treasure. */
export const sliceWorld: WorldDef = {
  id: 'slice',
  version: 1,
  title: 'Lanternfall: Slice',
  intro: ['LANTERNFALL: SLICE', 'A small test world. Fetch the geode from the cave and bring it to the ranger shed.'],
  start: 'trailhead',
  treasureRoom: 'shed',
  rooms: {
    trailhead: {
      id: 'trailhead',
      name: 'Trailhead',
      description:
        'A packed-earth clearing where the footpath gives up and the hillside begins. A weathered shed leans to the east, and a dark opening yawns in the rock to the north.',
      brief: 'Trailhead',
      exits: { east: 'shed', north: 'cave_mouth' },
    },
    shed: {
      id: 'shed',
      name: 'Ranger Shed',
      description:
        'Rain has worked its way into every board of this cramped shed, and the air smells of lamp oil and wet rope. A workbench runs along the back wall.',
      brief: 'Ranger Shed',
      exits: { west: 'trailhead' },
    },
    cave_mouth: {
      id: 'cave_mouth',
      name: 'Cave Mouth',
      description:
        'Daylight reaches a few paces into the hill before the rock swallows it. A steep slope of loose scree drops away into the dark beneath your feet.',
      brief: 'Cave Mouth',
      exits: { south: 'trailhead', down: 'gallery' },
    },
    gallery: {
      id: 'gallery',
      name: 'Echoing Gallery',
      description:
        'Every footstep comes back to you a heartbeat late, as though the cavern were thinking it over. The ceiling soars out of reach, and a narrow passage leads off to the east.',
      brief: 'Echoing Gallery',
      dark: true,
      exits: { up: 'cave_mouth', east: 'grotto' },
    },
    grotto: {
      id: 'grotto',
      name: 'Crystal Grotto',
      description:
        'Pale crystals crowd the walls and throw the light back in a thousand cold sparks. The floor is smooth and damp, and the only way out is back to the west.',
      brief: 'Crystal Grotto',
      dark: true,
      exits: { west: 'gallery' },
    },
  },
  items: {
    lantern: {
      id: 'lantern',
      name: 'a tin lantern',
      nouns: ['lantern', 'lamp'],
      adjectives: ['tin'],
      description: 'A dented tin lantern with a sliding glass pane and a wick trimmed short.',
      initialText: 'A tin lantern hangs from a nail by the door.',
      location: 'shed',
      portable: true,
      light: { fuel: 40 },
    },
    brass_key: {
      id: 'brass_key',
      name: 'a brass key',
      nouns: ['key'],
      adjectives: ['brass'],
      description: 'A small brass key, worn smooth by many pockets.',
      location: 'shed',
      portable: true,
    },
    iron_key: {
      id: 'iron_key',
      name: 'an iron key',
      nouns: ['key'],
      adjectives: ['iron'],
      description: 'A heavy iron key, flecked with rust. It looks too big for a small lock.',
      location: 'shed',
      portable: true,
    },
    tin_box: {
      id: 'tin_box',
      name: 'a small tin box',
      nouns: ['box'],
      adjectives: ['tin', 'small'],
      description: 'A small tin box with a keyhole under its latch.',
      initialText: 'A small tin box sits on the workbench.',
      location: 'shed',
      portable: false,
      container: { openable: true, open: false, locked: true, keyId: 'brass_key' },
    },
    ranger_note: {
      id: 'ranger_note',
      name: 'a ranger note',
      nouns: ['note', 'paper'],
      adjectives: ['ranger'],
      description: 'A folded scrap of paper with a few lines of cramped handwriting.',
      location: 'in:tin_box',
      portable: true,
      readable: 'The note reads: "The gallery eats the careless. Keep a flame lit, and mind the way back east."',
    },
    geode: {
      id: 'geode',
      name: 'a crystal geode',
      nouns: ['geode', 'crystal'],
      adjectives: ['crystal'],
      description: 'A cracked-open geode, its hollow heart lined with violet crystal.',
      initialText: 'A crystal geode rests in a hollow of the floor, glittering.',
      location: 'grotto',
      portable: true,
      treasure: { points: 10 },
    },
  },
  scoreEvents: [{ id: 'first_light', points: 5, description: 'Lit the lantern for the first time' }],
  afterTurn: ({ state, world }) => {
    if (state.lit.length === 0) return null
    const result = awardEvent(state, world, 'first_light')
    return { state: result.state, output: result.output, handled: false }
  },
  isWon: (state) => state.items.geode === 'shed',
  ending: [
    'You set the geode down among the coils of rope and the shed seems to brighten around it.',
    'Somewhere behind you the hill gives a long, satisfied creak. The cave has let you go.',
    '*** You have won ***',
  ],
}
