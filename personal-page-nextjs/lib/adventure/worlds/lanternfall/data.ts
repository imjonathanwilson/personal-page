// GENERATED from plans/10-text-adventure/world-design.json by the M3 skeleton script.
// Structure only: rooms, exits, darkness, item placement, points and light. Prose and hooks live elsewhere.
// Regenerate rather than hand-edit; world.md amendments are applied in the world builder, not here.
import type { Direction, ItemLocation } from '../../types.ts'

export interface RoomSpec {
  id: string
  name: string
  dark: boolean
  region: string
  summary: string
  /** condition = puzzle id whose flag must be true for the exit to open; '' = always open */
  exits: Array<{ direction: Direction; to: string; condition: string; oneWay: boolean }>
}

export interface ItemSpec {
  id: string
  name: string
  location: ItemLocation
  portable: boolean
  treasurePoints: number
  consumable: boolean
  notes: string
}

export const START = "pass_road"
export const TREASURE_ROOM = "lamp_hall"
export const MAX_SCORE = 150
export const INTRO: string[] = ["LANTERNFALL", "Nine winters ago the Great Lamp of Tallow Pass went dark, and the pass road has been quiet ever since.", "You are the last apprentice of the Wickwrights. The old tales say the Lamp will burn again if its eleven keepings are carried home from the caves beneath it.", "You have a thick coat, a stubborn streak, and a lodge with a lantern in it. That will have to do. (Type HELP for commands.)"]

export const ROOM_SPECS: RoomSpec[] = [
  {"id": "pass_road", "name": "Windward Pass", "dark": false, "region": "Threshold", "summary": "Start. Snowy road; lodge west, cairn east, Lantern Hall north.", "exits": [{"direction": "west", "to": "lodge", "condition": "", "oneWay": false}, {"direction": "north", "to": "lamp_hall", "condition": "", "oneWay": false}, {"direction": "east", "to": "cairn", "condition": "", "oneWay": false}]},
  {"id": "lodge", "name": "Wickwrights' Lodge", "dark": false, "region": "Threshold", "summary": "Storm lantern on a peg, ledger, carved hearthstone hiding the brass key.", "exits": [{"direction": "east", "to": "pass_road", "condition": "", "oneWay": false}]},
  {"id": "cairn", "name": "Pilgrim's Cairn", "dark": false, "region": "Threshold", "summary": "Stone heap with one tin star left (treasure, an early point).", "exits": [{"direction": "west", "to": "pass_road", "condition": "", "oneWay": false}]},
  {"id": "lamp_hall", "name": "Lantern Hall", "dark": false, "region": "Threshold", "summary": "Treasure room. Empty Great Lamp, tallow vat (refuel), stairs down, chandlery east. Brightens as keepings return.", "exits": [{"direction": "south", "to": "pass_road", "condition": "", "oneWay": false}, {"direction": "down", "to": "wick_stair", "condition": "", "oneWay": false}, {"direction": "east", "to": "chandlery", "condition": "", "oneWay": false}]},
  {"id": "chandlery", "name": "Chandlery", "dark": true, "region": "Threshold", "summary": "First dark room, dead-end storeroom: rope and spare candle.", "exits": [{"direction": "west", "to": "lamp_hall", "condition": "", "oneWay": false}]},
  {"id": "wick_stair", "name": "Wick Stair", "dark": true, "region": "Waxworks", "summary": "Spiral stair, wicks hanging like roots.", "exits": [{"direction": "up", "to": "lamp_hall", "condition": "", "oneWay": false}, {"direction": "down", "to": "dipping_hall", "condition": "", "oneWay": false}]},
  {"id": "dipping_hall", "name": "Dipping Hall", "dark": true, "region": "Waxworks", "summary": "Waxworks hub: mould room east, drying loft west, gallery south, cellars down.", "exits": [{"direction": "up", "to": "wick_stair", "condition": "", "oneWay": false}, {"direction": "east", "to": "mould_room", "condition": "", "oneWay": false}, {"direction": "west", "to": "drying_loft", "condition": "", "oneWay": false}, {"direction": "south", "to": "gallery", "condition": "", "oneWay": false}, {"direction": "down", "to": "tallow_cellars", "condition": "", "oneWay": false}]},
  {"id": "mould_room", "name": "Mould Room", "dark": true, "region": "Waxworks", "summary": "Lens-moulds and a locked iron cabinet holding the ferry crank.", "exits": [{"direction": "west", "to": "dipping_hall", "condition": "", "oneWay": false}]},
  {"id": "drying_loft", "name": "Drying Loft", "dark": true, "region": "Waxworks", "summary": "Drying wicks; paw-prints in the dust lead south.", "exits": [{"direction": "east", "to": "dipping_hall", "condition": "", "oneWay": false}, {"direction": "south", "to": "rat_run", "condition": "", "oneWay": false}]},
  {"id": "rat_run", "name": "Rat Run", "dark": true, "region": "Waxworks", "summary": "Gnawed tunnel smelling of old tallow.", "exits": [{"direction": "north", "to": "drying_loft", "condition": "", "oneWay": false}, {"direction": "east", "to": "rat_nest", "condition": "", "oneWay": false}]},
  {"id": "rat_nest", "name": "Tallow-Rat Nest", "dark": true, "region": "Waxworks", "summary": "Shiny hoard; the founder's candle (treasure).", "exits": [{"direction": "west", "to": "rat_run", "condition": "", "oneWay": false}]},
  {"id": "gallery", "name": "Lampwrights' Gallery", "dark": true, "region": "Waxworks", "summary": "A hundred unlit lamps; crossroads to moths, bells, sun and archive.", "exits": [{"direction": "north", "to": "dipping_hall", "condition": "", "oneWay": false}, {"direction": "west", "to": "moth_stair", "condition": "", "oneWay": false}, {"direction": "east", "to": "bell_stair", "condition": "", "oneWay": false}, {"direction": "south", "to": "sun_stair", "condition": "", "oneWay": false}, {"direction": "northwest", "to": "archive", "condition": "", "oneWay": false}]},
  {"id": "archive", "name": "Wickmasters' Archive", "dark": true, "region": "Waxworks", "summary": "Pigeonholes of papers; lore on the eleven keepings (optional).", "exits": [{"direction": "southeast", "to": "gallery", "condition": "", "oneWay": false}]},
  {"id": "moth_stair", "name": "Moth Stair", "dark": true, "region": "Moth Choir", "summary": "Descending passage; green light and a hum ahead.", "exits": [{"direction": "east", "to": "gallery", "condition": "", "oneWay": false}, {"direction": "west", "to": "moth_choir", "condition": "", "oneWay": false}]},
  {"id": "moth_choir", "name": "Moth Choir", "dark": false, "region": "Moth Choir", "summary": "Self-lit cavern of glim-moths. A lit light left on the floor draws the moths from the hollow.", "exits": [{"direction": "east", "to": "moth_stair", "condition": "", "oneWay": false}, {"direction": "north", "to": "silk_ledge", "condition": "", "oneWay": false}, {"direction": "south", "to": "hollow", "condition": "", "oneWay": false}, {"direction": "up", "to": "rime_stair", "condition": "", "oneWay": false}]},
  {"id": "silk_ledge", "name": "Silk Ledge", "dark": false, "region": "Moth Choir", "summary": "Moth-looms; graffiti clues the light-on-the-floor lure.", "exits": [{"direction": "south", "to": "moth_choir", "condition": "", "oneWay": false}]},
  {"id": "hollow", "name": "Larval Hollow", "dark": false, "region": "Moth Choir", "summary": "Warm nursery; the moth-silk hood is smothered in moths until they are lured away.", "exits": [{"direction": "north", "to": "moth_choir", "condition": "", "oneWay": false}]},
  {"id": "rime_stair", "name": "Rime Stair", "dark": true, "region": "Rime Caves", "summary": "Frosted steps, cold draught.", "exits": [{"direction": "down", "to": "moth_choir", "condition": "", "oneWay": false}, {"direction": "north", "to": "rime_gallery", "condition": "", "oneWay": false}]},
  {"id": "rime_gallery", "name": "Rime Gallery", "dark": true, "region": "Rime Caves", "summary": "Frost-furred crossing: ice hall east, icicle hall west.", "exits": [{"direction": "south", "to": "rime_stair", "condition": "", "oneWay": false}, {"direction": "east", "to": "ice_hall", "condition": "", "oneWay": false}, {"direction": "west", "to": "icicle_hall", "condition": "", "oneWay": false}]},
  {"id": "ice_hall", "name": "Ice Hall", "dark": true, "region": "Rime Caves", "summary": "Frozen pool with the Rime Crown inside; melt the ice with a lit lantern.", "exits": [{"direction": "west", "to": "rime_gallery", "condition": "", "oneWay": false}]},
  {"id": "icicle_hall", "name": "Hall of Icicles", "dark": true, "region": "Rime Caves", "summary": "Chiming icicles; stair up to a window.", "exits": [{"direction": "east", "to": "rime_gallery", "condition": "", "oneWay": false}, {"direction": "up", "to": "frost_window", "condition": "", "oneWay": false}]},
  {"id": "frost_window", "name": "Frost Window", "dark": false, "region": "Rime Caves", "summary": "Daylit slit over the pass and the empty bracket; a quiet beat and a lit refuge.", "exits": [{"direction": "down", "to": "icicle_hall", "condition": "", "oneWay": false}]},
  {"id": "sun_stair", "name": "Sun Stair", "dark": true, "region": "Sunwell", "summary": "Stair toward a warm white glow.", "exits": [{"direction": "north", "to": "gallery", "condition": "", "oneWay": false}, {"direction": "down", "to": "sunwell", "condition": "", "oneWay": false}]},
  {"id": "sunwell", "name": "The Sunwell", "dark": false, "region": "Sunwell", "summary": "Daylight shaft and the swivel bronze mirror; shop west, eye corridor east.", "exits": [{"direction": "up", "to": "sun_stair", "condition": "", "oneWay": false}, {"direction": "east", "to": "eye_corridor", "condition": "", "oneWay": false}, {"direction": "west", "to": "grinders_shop", "condition": "", "oneWay": false}]},
  {"id": "grinders_shop", "name": "Lens-Grinders' Shop", "dark": true, "region": "Sunwell", "summary": "Workbench engraved with the aiming rule; amber pane under a dust sheet.", "exits": [{"direction": "east", "to": "sunwell", "condition": "", "oneWay": false}]},
  {"id": "eye_corridor", "name": "Corridor of the Eye", "dark": true, "region": "Sunwell", "summary": "Passage ending at a door with a blank glass eye that wakes to sunlight.", "exits": [{"direction": "west", "to": "sunwell", "condition": "", "oneWay": false}, {"direction": "east", "to": "lens_vault", "condition": "p_mirror", "oneWay": false}]},
  {"id": "lens_vault", "name": "Lens Vault", "dark": true, "region": "Sunwell", "summary": "Prism chamber with the sunstone prism.", "exits": [{"direction": "west", "to": "eye_corridor", "condition": "", "oneWay": false}]},
  {"id": "tallow_cellars", "name": "Tallow Cellars", "dark": true, "region": "Tallowmere", "summary": "Vaulted cellars sloping to the water; cistern west, landing south.", "exits": [{"direction": "up", "to": "dipping_hall", "condition": "", "oneWay": false}, {"direction": "south", "to": "north_landing", "condition": "", "oneWay": false}, {"direction": "west", "to": "cistern", "condition": "", "oneWay": false}]},
  {"id": "cistern", "name": "Rain Cistern", "dark": true, "region": "Tallowmere", "summary": "Echoing tank room; painted gauge says the Mere falls when the sluice is drawn.", "exits": [{"direction": "east", "to": "tallow_cellars", "condition": "", "oneWay": false}]},
  {"id": "north_landing", "name": "Near Landing", "dark": true, "region": "Tallowmere", "summary": "Stone stage on the black Mere; ferry winch lacking its handle; sign; drowned steps down.", "exits": [{"direction": "north", "to": "tallow_cellars", "condition": "", "oneWay": false}, {"direction": "east", "to": "sluice_house", "condition": "", "oneWay": false}, {"direction": "west", "to": "shingle", "condition": "", "oneWay": false}, {"direction": "south", "to": "ferry", "condition": "p_ferry", "oneWay": false}, {"direction": "down", "to": "drowned_gallery", "condition": "p_sluice", "oneWay": false}]},
  {"id": "sluice_house", "name": "Sluice House", "dark": true, "region": "Tallowmere", "summary": "Iron wheel that draws down the Mere's upper level, once.", "exits": [{"direction": "west", "to": "north_landing", "condition": "", "oneWay": false}]},
  {"id": "shingle", "name": "Pebble Shingle", "dark": true, "region": "Tallowmere", "summary": "Quiet beach, half-sunk punt, hint about the depth.", "exits": [{"direction": "east", "to": "north_landing", "condition": "", "oneWay": false}]},
  {"id": "ferry", "name": "On the Chain-Ferry", "dark": true, "region": "Tallowmere", "summary": "Flat ferry gliding along a chain over black water.", "exits": [{"direction": "north", "to": "north_landing", "condition": "", "oneWay": false}, {"direction": "south", "to": "far_shore", "condition": "", "oneWay": false}]},
  {"id": "far_shore", "name": "Far Shore", "dark": true, "region": "Tallowmere", "summary": "Landing beneath the ring-door; say HOMEWARD. Path south to the Chainfall.", "exits": [{"direction": "north", "to": "ferry", "condition": "", "oneWay": false}, {"direction": "east", "to": "underlight", "condition": "p_homeward", "oneWay": false}, {"direction": "south", "to": "chain_gallery", "condition": "", "oneWay": false}]},
  {"id": "underlight", "name": "The Underlight", "dark": false, "region": "Tallowmere", "summary": "Self-lit chamber holding the Underlight Ember (15 points); a lit refuge.", "exits": [{"direction": "west", "to": "far_shore", "condition": "", "oneWay": false}]},
  {"id": "drowned_gallery", "name": "Drowned Gallery", "dark": true, "region": "Tallowmere", "summary": "Silted gallery uncovered by the drain.", "exits": [{"direction": "up", "to": "north_landing", "condition": "", "oneWay": false}, {"direction": "south", "to": "drowned_chapel", "condition": "", "oneWay": false}]},
  {"id": "drowned_chapel", "name": "Drowned Chapel", "dark": true, "region": "Tallowmere", "summary": "Lamplighters' chapel with the silver hand-glass.", "exits": [{"direction": "north", "to": "drowned_gallery", "condition": "", "oneWay": false}]},
  {"id": "chain_gallery", "name": "Chain Gallery", "dark": true, "region": "Chainfall", "summary": "Rim of the great shaft, an iron ring with a frayed rope end; cenotaph east.", "exits": [{"direction": "north", "to": "far_shore", "condition": "", "oneWay": false}, {"direction": "east", "to": "cenotaph", "condition": "", "oneWay": false}, {"direction": "down", "to": "shaft_mid", "condition": "p_rope", "oneWay": false}]},
  {"id": "cenotaph", "name": "Wickmaster's Rest", "dark": true, "region": "Chainfall", "summary": "Memorial alcove, the Wickmaster's shade and an empty shrine bracket.", "exits": [{"direction": "west", "to": "chain_gallery", "condition": "", "oneWay": false}]},
  {"id": "shaft_mid", "name": "The Chainfall", "dark": true, "region": "Chainfall", "summary": "Hanging halfway down the shaft beside giant chain links.", "exits": [{"direction": "up", "to": "chain_gallery", "condition": "", "oneWay": false}, {"direction": "down", "to": "shaft_foot", "condition": "", "oneWay": false}]},
  {"id": "shaft_foot", "name": "Foot of the Fall", "dark": true, "region": "Chainfall", "summary": "Debris and glittering glass where the Deep Lamp landed.", "exits": [{"direction": "up", "to": "shaft_mid", "condition": "", "oneWay": false}, {"direction": "east", "to": "wreck_hall", "condition": "", "oneWay": false}]},
  {"id": "wreck_hall", "name": "Wreck of the Deep Lamp", "dark": true, "region": "Chainfall", "summary": "Shattered lamp-cage; the Last Link is buried in the shards.", "exits": [{"direction": "west", "to": "shaft_foot", "condition": "", "oneWay": false}]},
  {"id": "bell_stair", "name": "Bell Stair", "dark": true, "region": "Bell Vaults", "summary": "Short stair, a hum in the stone.", "exits": [{"direction": "west", "to": "gallery", "condition": "", "oneWay": false}, {"direction": "east", "to": "bell_vault", "condition": "", "oneWay": false}]},
  {"id": "bell_vault", "name": "Bell Vault", "dark": true, "region": "Bell Vaults", "summary": "Three bells: great, middle, small. Right order opens the hatch up.", "exits": [{"direction": "west", "to": "bell_stair", "condition": "", "oneWay": false}, {"direction": "north", "to": "listening_gallery", "condition": "", "oneWay": false}, {"direction": "up", "to": "bell_niche", "condition": "p_bells", "oneWay": false}]},
  {"id": "listening_gallery", "name": "Listening Gallery", "dark": true, "region": "Bell Vaults", "summary": "Whispering gallery with the Hours of the Wick plaque (ringing order).", "exits": [{"direction": "south", "to": "bell_vault", "condition": "", "oneWay": false}]},
  {"id": "bell_niche", "name": "Bell Niche", "dark": true, "region": "Bell Vaults", "summary": "Hidden cubby with the silver tuning bell.", "exits": [{"direction": "down", "to": "bell_vault", "condition": "", "oneWay": false}]},
]

export const ITEM_SPECS: ItemSpec[] = [
  {"id": "lantern", "name": "storm lantern", "location": "lodge", "portable": true, "treasurePoints": 0, "consumable": false, "notes": "Light, 400 fuel, refilled by fill lantern at the tallow vat. Hook warnings at 60 and 25 plus the engine's 10."},
  {"id": "brass_key", "name": "brass key", "location": "nowhere", "portable": true, "treasurePoints": 0, "consumable": false, "notes": "Revealed in the lodge by search hearth. Opens the Mould Room cabinet."},
  {"id": "ledger", "name": "Wickwrights' ledger", "location": "lodge", "portable": true, "treasurePoints": 0, "consumable": false, "notes": "Readable hints: key under the hearthstone, top up at the vat, a lamp's patience melts the Rime, the shade wants a flame, a rat covets the founder's candle."},
  {"id": "hearth", "name": "hearthstone", "location": "lodge", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "Carved THE LIGHT GOES HOMEWARD, HEARTH TO HEARTH; one stone is loose."},
  {"id": "tin_star", "name": "tin star", "location": "cairn", "portable": true, "treasurePoints": 5, "consumable": false, "notes": "Treasure."},
  {"id": "great_lamp", "name": "Great Lamp", "location": "lamp_hall", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "kindle lamp wins once all eleven keepings have scored; otherwise it reports how many are missing."},
  {"id": "tallow_vat", "name": "tallow vat", "location": "lamp_hall", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "fill lantern resets fuel to full. Inexhaustible."},
  {"id": "rope", "name": "coil of rope", "location": "chandlery", "portable": true, "treasurePoints": 0, "consumable": false, "notes": "Tagged SHAFT. tie rope at the iron ring fixes it in place, usable both ways."},
  {"id": "tallow_candle", "name": "tallow candle", "location": "chandlery", "portable": true, "treasurePoints": 0, "consumable": true, "notes": "Spare light, 40 fuel. Not needed for any puzzle."},
  {"id": "cabinet", "name": "iron cabinet", "location": "mould_room", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "Lockable container, brass key."},
  {"id": "crank", "name": "iron crank", "location": "in:cabinet", "portable": true, "treasurePoints": 0, "consumable": false, "notes": "Square-ended handle for the ferry winch. Becomes a fixture when fitted."},
  {"id": "founder_candle", "name": "founder's candle", "location": "rat_nest", "portable": true, "treasurePoints": 8, "consumable": false, "notes": "Treasure. Synonym founder. Will not take a flame."},
  {"id": "bell_great", "name": "great bell", "location": "bell_vault", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "ring great bell."},
  {"id": "bell_middle", "name": "middle bell", "location": "bell_vault", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "ring middle bell."},
  {"id": "bell_small", "name": "small bell", "location": "bell_vault", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "ring small bell. Wrong order resets harmlessly."},
  {"id": "plaque", "name": "bronze plaque", "location": "listening_gallery", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "Hours of the Wick: great calls the lamps lit, middle bids them keep, small sends them home."},
  {"id": "tuning_bell", "name": "silver tuning bell", "location": "bell_niche", "portable": true, "treasurePoints": 10, "consumable": false, "notes": "Treasure."},
  {"id": "dust_sheet", "name": "dust sheet", "location": "grinders_shop", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "move sheet reveals the amber pane."},
  {"id": "bench", "name": "workbench", "location": "grinders_shop", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "Engraving: The Eye sits at the east end of the walk. Set the glass to face it and the Eye will wake."},
  {"id": "amber_pane", "name": "amber pane", "location": "nowhere", "portable": true, "treasurePoints": 10, "consumable": false, "notes": "Treasure, revealed under the sheet."},
  {"id": "mirror", "name": "bronze mirror", "location": "sunwell", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "Fixed swivel mirror. turn mirror cycles south, west, north, east, each printing where the beam lands. East opens the Eye door permanently."},
  {"id": "prism", "name": "sunstone prism", "location": "lens_vault", "portable": true, "treasurePoints": 12, "consumable": false, "notes": "Treasure."},
  {"id": "silk_hood", "name": "moth-silk hood", "location": "hollow", "portable": true, "treasurePoints": 8, "consumable": false, "notes": "Treasure. Take is blocked while moths cover it; allowed when a lit light lies on the Moth Choir floor."},
  {"id": "graffiti", "name": "glow-graffiti", "location": "silk_ledge", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "Moths keep no counsel but they keep company. A light on the floor draws them all."},
  {"id": "ice_sheet", "name": "sheet of ice", "location": "ice_hall", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "melt ice with the lit lantern carried frees the crown."},
  {"id": "rime_crown", "name": "rime crown", "location": "nowhere", "portable": true, "treasurePoints": 10, "consumable": false, "notes": "Treasure, revealed when the ice melts."},
  {"id": "sign", "name": "ferry sign", "location": "north_landing", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "Winch wants its handle (iron, square-ended) kept in the Mould Room cabinet; steps below drowned while the Mere stands high; the sluice east holds it."},
  {"id": "winch", "name": "ferry winch", "location": "north_landing", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "put crank in winch runs the ferry."},
  {"id": "wheel", "name": "sluice wheel", "location": "sluice_house", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "turn wheel drains the upper Mere at once, once; harmless."},
  {"id": "hand_glass", "name": "silver hand-glass", "location": "drowned_chapel", "portable": true, "treasurePoints": 10, "consumable": false, "notes": "Treasure. Named glass; does not clash with the fixed bronze mirror."},
  {"id": "ring_door", "name": "ring-door", "location": "far_shore", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "Inscription: Name the way the light goes."},
  {"id": "iron_ring", "name": "iron ring", "location": "chain_gallery", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "Frayed rope end shows something once hung here. tie rope opens the descent."},
  {"id": "shade", "name": "Wickmaster's shade", "location": "cenotaph", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "give lantern to shade (lit): she lights the shrine lamp, the lantern returns to the player still lit, and she gives the signet."},
  {"id": "shrine_lamp", "name": "shrine lamp", "location": "cenotaph", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "Plaque: A flame kept is a promise kept."},
  {"id": "signet", "name": "Wickmaster's signet", "location": "nowhere", "portable": true, "treasurePoints": 12, "consumable": false, "notes": "Treasure, created by the shade scene."},
  {"id": "shards", "name": "glass shards", "location": "wreck_hall", "portable": false, "treasurePoints": 0, "consumable": false, "notes": "search shards reveals the Last Link."},
  {"id": "last_link", "name": "last link", "location": "nowhere", "portable": true, "treasurePoints": 12, "consumable": false, "notes": "Treasure."},
  {"id": "ember", "name": "Underlight ember", "location": "underlight", "portable": true, "treasurePoints": 15, "consumable": false, "notes": "Treasure. Not a fuel light, so it cannot be used up."},
]

export const SCORE_EVENTS = [
  {"id": "e_light", "points": 2, "description": "First lighting of the storm lantern."},
  {"id": "e_ferry", "points": 5, "description": "Fitting the crank so the chain-ferry runs."},
  {"id": "e_mirror", "points": 5, "description": "Aiming the sunwell mirror east so the Eye door opens."},
  {"id": "e_sluice", "points": 5, "description": "Turning the sluice wheel to draw down the Mere."},
  {"id": "e_homeward", "points": 5, "description": "Speaking HOMEWARD at the ring-door."},
  {"id": "e_relight", "points": 16, "description": "Kindling the Great Lamp with all eleven keepings home (win)."},
]

/** world.md amendment 5: per-light fuel and warnings. */
export const LIGHT_SPECS: Record<string, { fuel: number; warnAt: number[] }> = {"lantern": {"fuel": 400, "warnAt": [60, 25, 10]}, "tallow_candle": {"fuel": 40, "warnAt": [10]}}

export const PUZZLE_IDS = ["p_light", "p_refuel", "p_key", "p_cabinet", "p_ferry", "p_homeward", "p_mirror", "p_pane", "p_bells", "p_moths", "p_ice", "p_nest", "p_sluice", "p_rope", "p_shards", "p_shade", "p_kindle"] as const
