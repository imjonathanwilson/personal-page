// Prose for Lanternfall: room text, item text, messages and the ending.
// Data only. Logic lives in the world builder and hooks.

export const ROOM_TEXT: Record<string, { description: string; brief?: string }> = {
  pass_road: {
    description:
      "Snow slides sideways across the road in long dry hisses, and the sky is the colour of an old pewter plate. Above the mountain's mouth to the north, an empty iron bracket still points down the road. A lodge squats to the west with its chimney faintly warm, and a heap of stones stands east of the track.",
  },
  lodge: {
    description:
      'Pegs line the walls of this low room, and most have stood empty for years. One still holds an old coat. The hearth is wide enough to roast a goat and has long since gone cold, its stones carved and worn. Daylight comes in at the door, which opens east onto the pass road.',
  },
  cairn: {
    description:
      'Pilgrims left a stone each, once, and the heap has grown taller than a man. Wind has worn its top into a smooth shoulder, and frost glitters in every gap between the rocks. The track runs west, back to the road.',
  },
  lamp_hall: {
    description:
      "The mountain hollows into a round hall, its floor worn smooth by a thousand lamplighters' boots. A cage of dark iron with every pane gone hangs over a stone cradle, and beside it a tallow vat holds the soft wax of better years. Snow-light leaks in from the south, stairs lead down, and a low doorway opens east.",
  },
  chandlery: {
    description:
      'A narrow storeroom, its shelves climbing to the ceiling and sagging under nine winters of dust. Hooks, hanks of cord and empty tins stand in patient rows. A single doorway leads west, back to the hall.',
  },
  wick_stair: {
    description:
      'A spiral stair winds down through the rock. From the ceiling hang old wicks, long and pale as roots, and they brush your hair as you pass. The stair climbs up toward the hall and goes on down into the waxworks.',
  },
  dipping_hall: {
    description:
      'A vaulted workshop, its floor crossed by rails where racks of candles once rode over the dipping vats. The vats are crusted dry. A stair leads up, a low door east, an opening west, a broad archway south, and a ramp slopes down toward the smell of water.',
  },
  mould_room: {
    description:
      'Lens-moulds crowd the benches, each a hollow in black iron the size of a dinner plate. The air tastes of old metal. An iron cabinet stands against the wall with a small keyhole. The only door leads west, to the dipping hall.',
  },
  drying_loft: {
    description:
      'Wicks hang in curtains from the rafters, thousands of them, stiff as dry grass. Dust lies thick underfoot, printed with the tracks of small clawed feet that head south toward a gap in the wall. A doorway leads east to the dipping hall.',
  },
  rat_run: {
    description:
      'A tunnel gnawed through fallen masonry, low enough to make you stoop and smelling of very old tallow. Scratches mark the walls at nose height. It runs north back to the loft and east toward a faint glitter.',
  },
  rat_nest: {
    description:
      'Shredded wicks, buttons, thimbles and bright scraps are heaped in this hollow, collected with great seriousness. Everything glints, even the dull things. The only way out is west, back down the tunnel.',
  },
  gallery: {
    description:
      'Hundreds of unlit lamps stand on shelves up the walls, every shape a lampwright ever dreamed up, their glass furred with dust. Passages leave in every direction. North is the dipping hall, west and east are short stairs, south runs toward a faint white glow, and a narrow arch opens northwest.',
  },
  archive: {
    description:
      "Pigeonholes climb into the dark, stuffed with papers gone the colour of tea. Every record in them names the Lamp's eleven keepings, from a tin star to a gold link, and the oldest says amber was the first pane. Southeast leads out.",
  },
  moth_stair: {
    description:
      'The passage tilts steadily downhill between damp walls. Ahead to the west a green light breathes on the stone, and a hum comes up the passage with it. East, behind you, the gallery waits.',
  },
  moth_choir: {
    description:
      'The ceiling is alive. Glim-moths cling to it in drifts, and their wings beat out a soft green light that moves across the walls like slow weather. The air hums. Passages lead north to a ledge of looms, south into a hollow, and east to the stair, and frosted steps climb up into a cold draught.',
  },
  silk_ledge: {
    description:
      'Wooden looms stand along this ledge, strung with silk that glows green from the moths resting on it. That glow is all the light there is. Words are daubed on the rock in shining paste. The ledge ends in a drop, and the only path is south.',
  },
  hollow: {
    description:
      'The air is warm and smells of honey and dust. Moths smother the floor and walls in a living blanket, and their green glow lights the whole hollow. Something pale lies hidden under the thickest drift. They shift and settle around you. The only way out is north.',
  },
  rime_stair: {
    description:
      'Frost furs every step of this stair, and the cold gets into your teeth. A thin draught comes down from the north. Back down the steps, the green glow of the choir still shows.',
  },
  rime_gallery: {
    description:
      'White crystals cover the walls of this crossing like fur on a sleeping animal, and your breath hangs in front of you. A smooth archway leads east, a ragged one west, and the stair you came by lies south.',
  },
  ice_hall: {
    description:
      'A round pool lies frozen here, the ice as thick and clear as a lens. Something glints at its heart, far out of reach. The cold is enormous and patient. The only way out is west.',
  },
  icicle_hall: {
    description:
      'Icicles hang from the ceiling like organ pipes, and they chime thin and sweet whenever you move. At the far end a stair of frozen stone climbs up toward grey light. The gallery lies east.',
  },
  frost_window: {
    description:
      'A narrow slit in the rock looks out over the pass, and pale daylight pours through it, lighting the little landing. Far below, the empty bracket of the Great Lamp points at the road. Snow ticks against the stone. The stair leads back down.',
  },
  sun_stair: {
    description:
      'A broad stair runs down through warm air, and the walls glow milk-white from somewhere below. It smells of hot stone and dust. North climbs back to the gallery, and the steps go on down.',
  },
  sunwell: {
    description:
      'A shaft as wide as a well-house climbs through the rock, and one column of daylight stands in it like a pillar of white wood. It is the only light here. At its foot a bronze mirror waits on a swivel-post, the floor scuffed round by careful aiming. Doorways open east and west, and the stair climbs up.',
  },
  grinders_shop: {
    description:
      'Spectacle blanks, grinding wheels and tins of red rouge fill this narrow shop. A long workbench carries an engraving along its edge, and a dust sheet lies in the corner over something the size of a lens-frame. The doorway leads east to the daylight.',
  },
  eye_corridor: {
    description:
      'A long plain passage ends at a door of dark wood with a blank glass eye set in its centre. The eye looks back at you without interest. The corridor runs west to the sunlit shaft, and the door, when it opens, leads east.',
  },
  lens_vault: {
    description:
      'Prisms and smaller lenses hang in this round vault from fine chains, dark and dusty, waiting for light. Your own flame slides over them in little rainbows. The corridor lies west.',
  },
  tallow_cellars: {
    description:
      'Vaulted cellars slope down toward black water you smell before you see. Old casks lie on their sides, split and empty. A stair climbs up, an arch leads west to a tank room, and the floor runs south to a stone landing.',
  },
  cistern: {
    description:
      'A huge tank room that echoes every drip. A painted gauge on the wall runs from FULL to LOW, with a line near the top marked MERE and a note: the level falls when the sluice is drawn. The arch back east is the only exit.',
  },
  north_landing: {
    description:
      'A stone stage juts onto the black Mere, with the water lapping close. A chain runs south over it into the dark, beside a winch with no handle and a signboard. Steps go down into the water. A door opens east, a shingle path leads west, and the cellars lie north.',
  },
  sluice_house: {
    description:
      'An iron wheel as tall as a door stands in the middle of this plain stone room, set on a spindle that vanishes through the floor. Its rim is bright where hands once turned it. Spray hangs in the air. The landing is west.',
  },
  shingle: {
    description:
      'A little beach of grey pebbles curves along the Mere, and the half-sunk shell of a punt lies at the edge, its planks black. The water is deep right off the shingle, deeper than any pole could reach. The landing is east.',
  },
  ferry: {
    description:
      'A flat deck rides a chain over black water, sliding along with a patient clanking. Your light shows only the nearest ripples. North, the landing recedes, and south, the far shore draws near.',
  },
  far_shore: {
    description:
      'A wet stone landing runs up to a tall round door ringed in iron, set in the rock to the east, with words cut into the stone beside it. The ferry chain lies north, and a low path leads south into the dark.',
  },
  underlight: {
    description:
      'A plinth of black stone, a bowl of rough glass, and in the bowl an ember that has never learned to go out, pulsing slow as a sleeper\'s breath. It lights the chamber and warms it, and the air smells of toast and of home. The ring-door stands open to the west.',
  },
  drowned_gallery: {
    description:
      'Silt lies ankle-deep along this long gallery, still dripping from the drained Mere. Carved lamps line the walls, green with weed, and ghost-pale mussel shells pave the floor. Steps lead up to the landing, and the gallery runs on south.',
  },
  drowned_chapel: {
    description:
      "The lamplighters' chapel is small and low, with benches still in their rows beneath the silt. Weed hangs from the altar like loose hair. Everything drips. A single door leads north.",
  },
  chain_gallery: {
    description:
      'The gallery ends at the rim of a great shaft. Cold air breathes up from far below, and an iron ring is set in the stone with a frayed end of rope still tied to it. The path leads north to the shore and east to an alcove, and the shaft itself falls away down.',
  },
  cenotaph: {
    description:
      'A stone bench and an empty lamp-bracket face a wall where a name has been chiselled and never finished. A bronze lamp waits in the bracket, words cut beneath it. Beside the bench stands a woman of lamplight and patience, hands cupped around nothing, waiting like someone whose guest is only slightly late. The passage leads west.',
  },
  shaft_mid: {
    description:
      'You hang beside links of black iron, each the size of a cart, the chain falling past you into the dark. Wind hums in them like a low note. The rope runs up to the gallery, and below you the shaft goes on down.',
  },
  shaft_foot: {
    description:
      'Broken glass and bent iron cover the floor of the shaft in glittering rubble. The great chain ends here in a heap. The shaft climbs up behind you, and an opening leads east toward the larger wreck.',
  },
  wreck_hall: {
    description:
      'The Deep Lamp lies where it fell, its cage split like a dropped egg and its panes ground to a drift of shards. A faint gleam of gold shows somewhere in the glass. The only way out is west.',
  },
  bell_stair: {
    description:
      'A short stair rises through the stone, and a deep hum comes down it that you feel in your teeth. West lies the gallery, and east the steps open into a larger vault.',
  },
  bell_vault: {
    description:
      'Three bells hang from the roof of this round vault, a great one, a middle one and a small one, each on its own chain. A faint hum lingers around them. Arches lead west to the stair and north to a gallery, and a sealed hatch shows as a seam in the ceiling above.',
  },
  listening_gallery: {
    description:
      'A curved gallery where the walls carry every sound, so a pebble dropped at one end would be heard at the other. Your footsteps come back to you softly. A bronze plaque is set in the wall. The only way out is south.',
  },
  bell_niche: {
    description:
      'A cramped cupboard of stone, hardly higher than a kneeling person, its floor swept clean by someone who knew they would be back. A faint ring lingers in the air. The hatch leads down.',
  },
}

export const ROOM_VARIANTS: {
  lamp_hall: { none: string; few: string; many: string; nearly: string; all: string; kindled: string }
  hollow: { moths: string; mothsBare: string; empty: string }
  underlight: { ember: string; bare: string }
  ice_hall: { frozen: string; melted: string }
  chain_gallery: { loose: string; tied: string }
  north_landing: { high: string; fitted: string; drained: string }
  [roomId: string]: Record<string, string>
} = {
  lamp_hall: {
    none: "The mountain hollows into a round hall, its floor worn smooth by a thousand lamplighters' boots. A cage of dark iron with every pane gone hangs over a stone cradle, and beside it a tallow vat holds the soft wax of better years. Snow-light leaks in from the south, stairs lead down, and a low doorway opens east.",
    few: 'The round hall is no longer quite so empty. A few keepings glint on the flagstones, and the cage of the Great Lamp has taken a faint sheen, like a pewter cup after polishing. The tallow vat has warmed. Snow-light comes in from the south, stairs lead down, and the low doorway opens east.',
    many: "Light pools on the floor beneath the cage, thrown by the keepings laid out there. The Great Lamp's iron has lost its look of ruin and gained one of waiting. Shadows have drawn back to the corners, and the vat steams faintly. The south door, the stairs down and the east doorway all look closer.",
    nearly:
      'The hall glows. Keepings crowd the flagstones under the Great Lamp, and their light climbs the iron cage until the empty panes seem to hold something. Warmth rolls off the vat. A few places remain for what is still missing. The road lies south, the stairs go down, and the east doorway waits.',
    all: 'Eleven keepings lie beneath the cage, and the whole hall hums like a struck glass. The Great Lamp hangs ready, its wick trimmed by nothing you can see. All it wants now is for someone to kindle it. Snow-light shines in from the south, the stairs fall away down, and the east doorway is warm.',
    kindled:
      'The Great Lamp burns. Gold light fills the hall to its ceiling and spills out of the south doorway onto the snow, and the stairs down are lit as far as you can see. The vat bubbles contentedly. The east doorway glows like a hearth.',
  },
  underlight: {
    ember:
      'A plinth of black stone, a bowl of rough glass, and in the bowl an ember that has never learned to go out, pulsing slow as a sleeper\'s breath. It lights the chamber and warms it, and the air smells of toast and of home. The ring-door stands open to the west.',
    bare:
      'A plinth of black stone and a bowl of rough glass, the bowl empty now. The chamber still glows and keeps its warmth, and the air still smells of toast and of home. The ring-door stands open to the west.',
  },
  hollow: {
    moths:
      'The air is warm and smells of honey and dust. Moths smother the floor and walls in a living blanket, and their green glow lights the whole hollow. Something pale lies hidden under the thickest drift. They shift and settle around you. The only way out is north.',
    mothsBare:
      'The air is warm and smells of honey and dust. Moths smother the floor and walls in a living blanket, and their green glow lights the whole hollow. They shift and settle around you. The only way out is north.',
    empty:
      'The hollow is still and warm, and the green glow has gone out of it. Shed silk lies in pale drifts on the floor, and the air smells of honey and dust. The only way out is north.',
  },
  ice_hall: {
    frozen:
      'A round pool lies frozen here, the ice as thick and clear as a lens. Something glints at its heart, far out of reach. The cold is enormous and patient. The only way out is west.',
    melted:
      'A shallow pool of meltwater fills the round hollow, and the cold has gone out of the room. Rime clings to the stone where the ice stood. The only way out is west.',
  },
  chain_gallery: {
    loose:
      'The gallery ends at the rim of a great shaft. Cold air breathes up from far below, and an iron ring is set in the stone with a frayed end of rope still tied to it. The path leads north to the shore and east to an alcove, and the shaft itself falls away down.',
    tied:
      'The gallery ends at the rim of a great shaft. Cold air breathes up from far below, and an iron ring is set in the stone with your rope knotted through it, hanging away into the dark. The path leads north to the shore and east to an alcove, and the shaft itself falls away down.',
  },
  grinders_shop: {
    covered:
      'Spectacle blanks, grinding wheels and tins of red rouge fill this narrow shop. A long workbench carries an engraving along its edge, and a dust sheet lies in the corner over something the size of a lens-frame. The doorway leads east to the daylight.',
    bare:
      'Spectacle blanks, grinding wheels and tins of red rouge fill this narrow shop. A long workbench carries an engraving along its edge, and a grey dust sheet lies dragged aside in the corner. The doorway leads east to the daylight.',
  },
  wreck_hall: {
    glint:
      'The Deep Lamp lies where it fell, its cage split like a dropped egg and its panes ground to a drift of shards. A faint gleam of gold shows somewhere in the glass. The only way out is west.',
    searched:
      'The Deep Lamp lies where it fell, its cage split like a dropped egg and its panes ground to a drift of shards. The only way out is west.',
  },
  cenotaph: {
    waiting:
      'A stone bench and an empty lamp-bracket face a wall where a name has been chiselled and never finished. A bronze lamp waits in the bracket, words cut beneath it. Beside the bench stands a woman of lamplight and patience, hands cupped around nothing, waiting like someone whose guest is only slightly late. The passage leads west.',
    kept:
      'A stone bench and a bracket holding a small burning lamp face a wall where a name has been chiselled and never finished. Words are cut beneath the lamp. Beside the bench stands a woman of lamplight and patience, her hands at rest, watching the flame like someone whose guest has come. The passage leads west.',
  },
  eye_corridor: {
    shut: 'A long plain passage ends at a door of dark wood with a blank glass eye set in its centre. The eye looks back at you without interest. The corridor runs west to the sunlit shaft, and the door, when it opens, leads east.',
    open: 'A long plain passage ends at a door of dark wood, standing open now. The glass eye in its centre is bright and awake, and beyond the doorway to the east a vault glitters. The corridor runs west to the sunlit shaft.',
  },
  bell_vault: {
    shut: 'Three bells hang from the roof of this round vault, a great one, a middle one and a small one, each on its own chain. A faint hum lingers around them. Arches lead west to the stair and north to a gallery, and a sealed hatch shows as a seam in the ceiling above.',
    open: 'Three bells hang from the roof of this round vault, a great one, a middle one and a small one, each on its own chain, still swaying. Arches lead west to the stair and north to a gallery, and in the ceiling a hatch stands open on a small dark space above.',
  },
  far_shore: {
    shut:
      'A wet stone landing runs up to a tall round door ringed in iron, set in the rock to the east, with words cut into the stone beside it. The ferry chain lies north, and a low path leads south into the dark.',
    open:
      'A wet stone landing runs up to a tall round door ringed in iron, set in the rock to the east and standing open on a soft, warm light, with words cut into the stone beside it. The ferry chain lies north, and a low path leads south into the dark.',
  },
  north_landing: {
    high: 'A stone stage juts onto the black Mere, with the water lapping close. A chain runs south over it into the dark, beside a winch with no handle and a signboard. Steps go down into the water. A door opens east, a shingle path leads west, and the cellars lie north.',
    fitted:
      'A stone stage juts onto the black Mere, with the water lapping close. A chain runs south over it into the dark, beside a winch with its crank fitted and a signboard. Steps go down into the water. A door opens east, a shingle path leads west, and the cellars lie north.',
    drained:
      'A stone stage juts onto the black Mere, which has dropped a body-length down the walls and left a tide line of green. A chain runs south over it into the dark, beside a winch and a signboard. Dry steps go down into the silt. A door opens east, a shingle path leads west, and the cellars lie north.',
  },
}

export const ITEM_TEXT: Record<
  string,
  {
    nouns: string[]
    adjectives?: string[]
    description: string
    initialText?: string
    roomText?: string
    readable?: string
  }
> = {
  lantern: {
    nouns: ['lantern', 'light', 'flame'],
    adjectives: ['storm'],
    description:
      'A sturdy storm lantern of dented tin and thick glass, with a wick the width of your thumb and a handle worn smooth by other hands. A small brass wheel trims the flame.',
    initialText: 'A storm lantern hangs from a peg by the door, waiting with great patience.',
  },
  brass_key: {
    nouns: ['key'],
    adjectives: ['brass', 'spare'],
    description: 'A small brass key, bright where thumbs have rubbed it. The bow is cut in the shape of a flame.',
    initialText: 'A small brass key lies in the hollow under the stone.',
  },
  ledger: {
    nouns: ['ledger', 'book'],
    adjectives: ['wickwrights', 'oilcloth'],
    description: "The Wickwrights' ledger, bound in oilcloth, its pages brown at the edges. Someone has written in it in many hands.",
    initialText: 'A ledger lies open on the table.',
    readable:
      "WICKWRIGHTS' LEDGER, LODGE COPY\nSpare key to the cabinet in the Mould Room: under the hearthstone, where it has always been. Apprentices, put it back.\nLantern running low? The vat in Lantern Hall holds wax enough for any wick. Fill it there, and often.\nRime gives way to a lamp's patience. Carry a flame in and wait.\nThe old Wickmaster wants a flame brought to her, and a lit one. She is particular.\nThe rat in the loft has her eye on the founder's candle again. Mind what you set down in the waxworks.\nThe carving on the hearthstone says all that needs saying. The light goes HOMEWARD. Learn the word before you need it.",
  },
  hearth: {
    nouns: ['hearth', 'hearthstone', 'fireplace', 'stone', 'letters', 'carving'],
    roomText: '',
    adjectives: ['carved', 'loose'],
    description:
      'A broad hearthstone, worn into a shallow dish by nine winters of cold. Letters are cut along its front. One stone at the edge sits a little proud of its neighbours.',
    readable: 'THE LIGHT GOES HOMEWARD, HEARTH TO HEARTH',
  },
  tin_star: {
    nouns: ['star'],
    adjectives: ['tin'],
    description: 'A five-pointed star stamped from tin, no bigger than your palm, with a pin on the back. Pilgrims pinned them to their coats, once, for luck.',
    initialText: 'A single tin star hangs from a crack between the stones, turning in the wind.',
  },
  great_lamp: {
    nouns: ['lamp', 'cage', 'cradle'],
    adjectives: ['great'],
    description:
      'The Great Lamp: a cage of dark iron as tall as two people, hung from a broken chain above a stone cradle. Every pane is gone. It will wake only when the eleven keepings lie beneath it and someone kindles it.',
    roomText: '',
  },
  tallow_vat: {
    nouns: ['vat', 'wax'],
    adjectives: ['tallow', 'soft'],
    description:
      'A stone vat as wide as a cart, still full of soft pale tallow that smells of summer and candle shops. It never seems to run low. A lantern could be filled here.',
    roomText: '',
  },
  rope: {
    nouns: ['rope', 'coil'],
    adjectives: ['coil', 'hemp'],
    description: 'A long coil of good hemp rope, stiff with age but sound. A wooden tag on it reads SHAFT in square letters.',
    initialText: 'A coil of rope hangs from a hook, tagged SHAFT.',
    readable: 'SHAFT',
  },
  tallow_candle: {
    nouns: ['candle', 'light', 'flame'],
    adjectives: ['tallow'],
    description: 'A plain tallow candle, yellow and a little crooked. It will burn for a short while, and afterwards there will be a puddle.',
    initialText: 'A tallow candle lies on a shelf, a spare for somebody.',
  },
  cabinet: {
    nouns: ['cabinet'],
    adjectives: ['iron'],
    description: 'A tall iron cabinet with a small keyhole and rust on its hinges. Whatever is inside has been kept.',
    roomText: '',
  },
  crank: {
    nouns: ['crank', 'handle'],
    adjectives: ['iron'],
    description: 'A heavy iron crank with a square socket end, polished at the grip. It looks made to fit something that turns.',
  },
  founder_candle: {
    nouns: ['candle', 'founder'],
    adjectives: ['founders', 'founder', 'ivory'],
    description:
      "The founder's candle: tall, ivory, and old past reckoning, with a wick that has never been burned. Nothing you carry would light it, and you get the feeling it prefers things that way.",
    initialText: "Among the hoard stands a tall ivory candle, quite unburned. The founder's, by the look of it.",
  },
  bell_great: {
    nouns: ['bell'],
    adjectives: ['great'],
    description: 'The great bell, as big as a hay barrel, green with age and hung from a beam on a chain of black links. It can be rung.',
    roomText: '',
  },
  bell_middle: {
    nouns: ['bell'],
    adjectives: ['middle'],
    description: 'The middle bell, about the size of a cauldron, its rim polished by a hundred years of ringers. It can be rung.',
    roomText: '',
  },
  bell_small: {
    nouns: ['bell'],
    adjectives: ['small'],
    description: 'The small bell, bright as a new coin and no bigger than a hat. It can be rung.',
    roomText: '',
  },
  plaque: {
    nouns: ['plaque'],
    roomText: '',
    adjectives: ['bronze'],
    description: 'A bronze plaque, green at the corners, set at ear height in the gallery wall. The words on it are worn but readable.',
    readable:
      'THE HOURS OF THE WICK\nThe great bell calls the lamps lit.\nThe middle bell bids them keep.\nThe small bell sends them home.',
  },
  tuning_bell: {
    nouns: ['bell'],
    adjectives: ['silver', 'tuning'],
    description: 'A silver tuning bell the length of your hand, with a clapper like a seed. It rings once, very true, and then thinks about it for a long time.',
    initialText: 'A silver bell the length of a hand rests on a folded cloth.',
  },
  dust_sheet: {
    nouns: ['sheet', 'dustsheet'],
    roomText: '',
    adjectives: ['dust'],
    description: 'A grey dust sheet, stiff as a sail, draped over something lens-shaped in the corner. It could be moved.',
  },
  bench: {
    nouns: ['bench', 'workbench', 'engraving', 'letters'],
    roomText: '',
    adjectives: ['work'],
    description: 'A long oak workbench scarred by chisels and gone smooth in the middle. Letters are cut into its edge.',
    readable: 'THE EYE SITS AT THE EAST END OF THE WALK. TURN THE MIRROR TO FACE IT AND THE EYE WILL WAKE.',
  },
  amber_pane: {
    nouns: ['pane', 'amber', 'glass'],
    adjectives: ['amber'],
    description: 'A pane of amber glass the size of a dinner tray, cloudy at the edge and clear as honey at the centre. Held up, it turns the lamplight to late afternoon.',
    initialText: 'Under the sheet lies a pane of amber glass in a worn frame.',
  },
  mirror: {
    nouns: ['mirror'],
    adjectives: ['bronze', 'swivel'],
    description:
      'A great disc of polished bronze on a swivel-post. It catches the column of daylight and throws it as a bar of light across the floor, and it can be turned to face any way you like.',
    roomText: '',
  },
  prism: {
    nouns: ['prism'],
    adjectives: ['sunstone'],
    description: 'A prism of yellow sunstone, longer than your forearm and heavy for it. Light goes in white and leaves as a small, orderly rainbow.',
    initialText: 'A long sunstone prism lies in a velvet-lined cradle.',
  },
  silk_hood: {
    nouns: ['hood'],
    adjectives: ['mothsilk', 'moth', 'silk'],
    description: 'A hood of moth-silk, pale as breath and weighing nothing at all. It glimmers faintly when you hold it up to the light.',
    initialText: 'A pale silk hood lies on the floor of the hollow.',
  },
  graffiti: {
    nouns: ['graffiti', 'writing', 'words'],
    adjectives: ['glow', 'glowing', 'glowgraffiti'],
    description: 'Words daubed on the rock in a paste that shines faintly green, in the careless capitals of someone who has had a long day.',
    readable:
      'MOTHS KEEP NO COUNSEL, BUT THEY KEEP COMPANY. PUT A LIGHT ON THE FLOOR OF THE CHOIR AND THEY WILL ALL COME TO IT.',
    roomText: '',
  },
  ice_sheet: {
    nouns: ['ice', 'pool', 'sheet'],
    roomText: '',
    adjectives: ['ice', 'frozen'],
    description: 'A sheet of ice as thick as a door, perfectly clear. Deep in it, something circular glints. It would give way to a lamp\'s patience.',
  },
  rime_crown: {
    nouns: ['crown'],
    adjectives: ['rime'],
    description: 'A crown of frost-white metal, light as a dry leaf, set with little hard points of ice that never melt.',
    initialText: 'In the wet hollow where the ice stood lies a crown of white metal.',
  },
  sign: {
    nouns: ['sign', 'signboard'],
    adjectives: ['ferry', 'wooden'],
    description: 'A wooden signboard nailed to a post, its letters picked out in white paint long since gone grey.',
    readable:
      'FERRY. The winch wants its handle: iron, square-ended, kept in the cabinet in the Mould Room. The steps below are drowned while the Mere stands high. The sluice house east holds it back.',
    roomText: '',
  },
  winch: {
    nouns: ['winch'],
    roomText: '',
    adjectives: ['ferry'],
    description:
      'A squat iron winch bolted to the stage, wound with the ferry chain. Its handle socket is square and empty.',
  },
  wheel: {
    nouns: ['wheel'],
    roomText: '',
    adjectives: ['sluice', 'iron'],
    description: 'An iron wheel as tall as a door, its spokes thick as wrists, its rim bright from long use. It could be turned.',
  },
  hand_glass: {
    nouns: ['glass', 'handglass'],
    adjectives: ['silver', 'hand', 'handglass'],
    description: 'A silver hand-glass with a bone handle, tarnished at the edges but clear. Your face looks back at you, wearier than you thought.',
    initialText: 'A silver hand-glass lies in the silt on the altar step.',
  },
  ring_door: {
    nouns: ['door', 'ringdoor', 'words', 'inscription', 'stone'],
    adjectives: ['ring', 'round', 'iron'],
    description: 'A tall round door of black stone, bound with a band of iron. There is no handle and no keyhole, only words.',
    readable: 'NAME THE WAY THE LIGHT GOES.\nUnder it, in smaller letters half worn away: ...EARTH TO HEARTH.',
    roomText: '',
  },
  iron_ring: {
    nouns: ['ring'],
    roomText: '',
    adjectives: ['iron'],
    description: 'A stout iron ring set in the rock at the shaft rim. A frayed end of rope is still knotted through it, so something once hung from here.',
  },
  shade: {
    nouns: ['shade', 'ghost', 'woman', 'wickmaster', 'her'],
    roomText: '',
    adjectives: ['wickmasters', 'wickmaster', 'old'],
    description:
      'A woman made of lamplight and patience, with a wickmaster\'s apron and her hands cupped around nothing. She looks at what you carry. She seems to be waiting for a flame.',
  },
  shrine_lamp: {
    nouns: ['lamp', 'words', 'stone', 'inscription'],
    adjectives: ['shrine', 'empty', 'small', 'burning'],
    roomText: '',
    description: 'A small bronze shrine lamp in the wall bracket, its bowl empty and dry. Words are cut in the stone beneath it.',
    readable: 'A FLAME KEPT IS A PROMISE KEPT.',
  },
  signet: {
    nouns: ['signet'],
    adjectives: ['wickmasters', 'wickmaster'],
    description: "The Wickmaster's signet: a heavy gold seal cut with a wick and a flame. Pressed into wax, it would say that the lamp is kept.",
    initialText: 'The shade leaves a gold signet in your palm.',
  },
  shards: {
    nouns: ['shards', 'shard', 'wreck'],
    roomText: '',
    adjectives: ['glass'],
    description: 'A drift of glass shards, thousands of them, from the panes of the Deep Lamp. Something gold shows in the glitter. They would repay a careful search.',
  },
  last_link: {
    nouns: ['link'],
    adjectives: ['last', 'gold', 'golden'],
    description: 'A single link of gold, thick as a thumb, worn smooth along the inside where the next link once pulled. It is warmer than it should be.',
    initialText: 'In the glass lies a single link of gold.',
  },
  ember: {
    nouns: ['ember'],
    adjectives: ['underlight'],
    description:
      'An ember the size of a plum, glowing slowly red and gold. It gives off no smoke and no hurt, only warmth, and a sense of being expected.',
    initialText: 'An ember glows in the bowl, patient as a sleeper.',
  },
}

/** Where the tallow rat bolts after taking something, by room. */
export const RAT_ESCAPES: Record<string, string> = {
  dipping_hall: 'west toward the drying loft',
  mould_room: 'west toward the dipping hall',
  drying_loft: 'south down the rat run',
  rat_run: 'east toward the nest',
  tallow_cellars: 'up the stair toward the dipping hall',
}

export const MESSAGES = {
  respawn1: "Hands you don't see catch you in the dark.",
  respawn2:
    "You wake on the warm floor of Lantern Hall, the vat's tallow smell in your nose and everything you carried still with you.",
  darkBeyond: "It's black as pitch beyond. You'd want a light before going on: light one you carry, fetch one from nearby, or fill the lantern at the vat.",
  vatFill: 'You dip the lantern into the vat and top it up with soft wax. The wick looks pleased.',
  mirrorFourWays: 'The mirror swings only to the four points of the compass.',
  respawnLantern: 'Your storm lantern is in your hand again, as if the dark had thought better of keeping it.',
  vatFull: 'You dip the lantern in again, but it is brimming already. The soft wax closes over the mark you made.',
  keepingLaid: 'The keeping settles on the flagstones beneath the Great Lamp, and the hall seems to take note.',
  mothsIgnore: 'The moths here stay on their looms. It is the choir below, where they gather, that wants a light on the floor.',
  ringDoorWord: 'The ring-door has no handle and no keyhole. It wants a word spoken, and no shoulder or key will do.',
  ringDoorOpen: 'The ring-door already stands open, warm light spilling through it.',
  ringDoorKnock: 'Your knuckles ring on the black stone, and the door waits, unmoved. It listens for something else.',
  vatNoLantern: 'You have nothing to fill.',
  nothingToFill: 'There is nothing here to fill it from.',
  lanternLowVat: 'A fill at the tallow vat in Lantern Hall would set it right.',
  searchHearth:
    'You run your fingers along the hearthstone. One stone shifts, and under it lies a small brass key. Letters cut into the hearthstone read: THE LIGHT GOES HOMEWARD, HEARTH TO HEARTH.',
  crankFit:
    'You slot the crank into the winch. It turns with a heavy, satisfied clank, and out in the dark the ferry chain begins to hum.',
  crankNotHeld: "The crank's square end would fit the winch's handle socket, but you are not holding it.",
  crankNeedsWinch: 'The crank has a square end, and nothing here has a square hole for it.',
  ferryRide: 'The chain clanks taut and the ferry slides out over the black water, carrying you across.',
  bellGreat: 'The great bell speaks, one slow note that you feel in your ribs.',
  bellMiddle: 'The middle bell answers, rounder and warmer, as if keeping something safe.',
  bellSmall: 'The small bell sends out a bright, clear note that runs away down the vault.',
  bellsSolved:
    'The three notes ring together for a moment. Above you, something clicks, and a hatch in the ceiling swings open on a little dark space.',
  bellsWrongOrder: 'The note dies away with nothing to answer it. Whatever the bells want, that was not the order.',
  sheetMoved: 'You drag the dust sheet aside in a cloud of grey. Beneath it lies a pane of amber glass in a worn frame.',
  mirrorFacing: 'The mirror creaks round on its post, and the beam of daylight now falls {facing}.',
  eyeOpens:
    'The beam climbs the corridor wall and lands on the blank glass eye. It brightens, blinks, and the dark door swings wide.',
  mothsLeave:
    'A green cloud of moths pours up the passage from the hollow to the south and gathers over the light on the floor, leaving the hollow quiet.',
  mothsReturn: 'The moths flutter back to the hollow, reluctantly, as if called home for supper.',
  hoodCovered: 'The moths lie too thick over it. You would have to get through a blanket of wings.',
  hoodFree: 'With the moths gone, the hood lies bare on the floor, soft as breath.',
  iceMelts:
    'You hold the flame close and wait. The ice goes cloudy, then wet, then slumps into a shallow pool, and a rime crown lies in the hollow where it stood.',
  iceNeedsFlame: 'The ice is not impressed. It wants a lit flame and a steady hand.',
  wheelTurns:
    'The wheel groans, then turns. Far below, water begins to pour away, and the whole Mere drops a body-length down the walls.',
  wheelDone: 'The wheel is stiff in its sockets now. The Mere has already dropped as far as it will.',
  homewardOpens:
    'The word goes into the stone and the ring turns by itself. The door swings inward on a soft, warm light.',
  homewardElsewhere: 'Your voice goes nowhere in particular.',
  ropeTied: 'You knot the rope through the iron ring and test it with your whole weight. It holds, and the shaft below is now yours to climb.',
  ropeNeedsRing: 'The rope would need something solid to tie to.',
  ropeAlreadyTied: 'The rope is already tied, and it looks steadier than you are.',
  shadeGiftLit:
    'The shade looks at the flame, then at you, and her cupped hands open. She takes the lantern, lights the shrine lamp with it, and gives it back still burning. In your palm lies a gold signet.',
  shadeUnlit: 'She looks at the cold wick, then at you, kindly.',
  shadeDeclinesCandle: 'She looks at the candle and shakes her head, gently. That flame is not the one she is waiting for.',
  shadeDeclinesColdCandle: 'She looks at the candle and shakes her head, gently. It is a lit lantern she is waiting for.',
  ringDoorStands:
    'A tall round door of black stone, bound with a band of iron, standing open on a soft, warm light. The words are still cut into the stone beside it.',
  wheelSpent:
    'An iron wheel as tall as a door, its spokes thick as wrists, its rim bright from long use. It is stiff in its sockets now: the Mere has dropped as far as it will.',
  shardsSearched:
    'You sift the glass with care, and near the bottom of the drift your fingers close on something heavy and warm. It is a single link of gold.',
  kindleMissing: 'The Lamp stirs and then settles. Keepings still missing from the hall: {count}. It will wait.',
  kindleWin:
    'You touch the flame to the wick, and the Great Lamp wakes after nine winters of waiting.',
  flameNeedsAir: 'The flame needs air.',
  ratSteals:
    'In {room}, a tallow rat darts out, seizes the {item} and is gone {escape} in a rattle of claws. Somewhere deep in the waxworks a hoard just got bigger.',
  ratFlavour1: 'A tallow rat watches you from a crack in the wall, whiskers working, and withdraws.',
  ratFlavour2: 'Something small scrabbles in the dark with a sound like a dropped button, then keeps well away from you.',
  ratFlavour3: 'A thin squeak echoes from somewhere nearby. It sounds like a complaint.',
  ratFlavour4: 'You catch a glint of eyes at floor level, and then no glint at all. Nothing of yours is missing.',
  mothFlutter1: 'A moth drifts past your face, trailing a thread of green light.',
  mothFlutter2: 'The glow overhead pulses, slowly, as if the whole colony drew one breath.',
  mothFlutter3: 'A few moths settle on your sleeve, and glow companionably until you move.',
  mothFlutter4: 'Somewhere in the drifts a moth hums a note and a dozen others take it up.',
  founderNoFlame: 'The founder\'s candle is older than any flame you carry, and will not take one.',
  blockedMirror: 'The door of dark wood is shut fast, and the glass eye in it stares back blankly.',
  blockedBells: 'The ceiling above is solid stone. If there is a way up, the vault is keeping it to itself.',
  blockedFerry: 'The chain hangs slack into the black water, and the winch has no handle to take it up.',
  blockedSluice: 'The steps go down into black water, and you are not that fond of swimming.',
  blockedHomeward: 'The ring-door stays shut until someone speaks the word it wants.',
  blockedRope: 'The shaft below is far too deep to climb unaided. A rope fixed to something solid might serve.',
  tuningRings: 'The silver bell rings once, very true, and the note hangs in the air for a long while.',
  keepingHome: 'The keepings that lie beneath the Great Lamp are home now, and stay there.',
  shardsEmptied: 'A drift of glass shards, thousands of them, from the panes of the Deep Lamp. You have turned them over and found what they hid.',
  hearthSearched:
    'A broad hearthstone, worn into a shallow dish by nine winters of cold. Letters are cut along its front. One stone at the edge has been shifted and set back, and nothing lies under it now.',
  sheetAside: 'A grey dust sheet, stiff as a sail, dragged aside into a heap against the wall.',
  winchFitted: 'A squat iron winch bolted to the stage, wound with the ferry chain. The crank sits in its handle socket now, and the chain beyond it hums faintly.',
  iceMelted: 'The ice has slumped into a shallow pool of meltwater, and the cold has gone out of the room.',
  ringTied: 'A stout iron ring set in the rock at the shaft rim. Your rope is knotted through it now and hangs away into the shaft.',
  shrineBurning: 'A small bronze shrine lamp in the wall bracket, burning with a steady golden flame. Words are cut in the stone beneath it.',
  shadeDeclinesOther: 'The shade looks at it, then at you, and shakes her head gently. It is a lit lantern she is waiting for.',
  shadeSatisfied: 'A woman made of lamplight and patience, with a wickmaster\'s apron and her hands cupped around nothing. Her shrine lamp burns behind her, and she looks content.',
  shadeDone: 'She smiles and shakes her head. She has given what she had to give.',
  kindleNothing: 'There is nothing here to kindle.',
  lightShrineHint: 'The shrine lamp is hers to light, high in its bracket. The woman stands with her hands cupped, waiting for a flame to be handed to her.',
  lightShrineDone: 'The shrine lamp is already burning.',
  lightLampHint: 'The Great Lamp is not lit like a candle. It must be kindled, and only once its keepings are home.',
} as const

export const ENDING: string[] = [
  'You lay the last keeping beneath the cage and step back, and the hall goes quiet the way a room does when a speaker rises.',
  'A flame the colour of honey stands up on the wick. It gutters once, considers the matter, and takes hold. One by one the empty panes fill with light, and the keepings answer from the floor, each in its own colour.',
  'Far above, iron groans and stone remembers its work. The glow climbs the shaft to the mouth of the mountain, and the pass road turns gold beneath the snow.',
  'Down in the valley a shepherd stops and shades his eyes. Somewhere a wick is trimmed that has not been trimmed in nine winters.',
  'The Great Lamp of Tallow Pass is alight, and its beam lies long and steady across the road.',
]
