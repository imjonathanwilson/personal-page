import { describe, expect, it } from 'vitest'
import { moveItem, setFlag } from '../index.ts'
import type { GameState } from '../index.ts'
import { carry, newLanternfall, runCommands, teleport, textOf, withLitLantern } from './lanternfall-support.ts'

const engine = newLanternfall()

function lit(room: string): GameState {
  return teleport(withLitLantern(engine.start(142).state), room)
}

function lastOutput(state: GameState, command: string): { state: GameState; text: string } {
  const run = runCommands(engine, state, [command])
  return { state: run.state, text: textOf(run.output) }
}

describe('M5 round 6: take X from/off/out of a fixture', () => {
  it('takes the lantern from the peg however the player says it', () => {
    for (const command of ['take lantern from peg', 'get the lantern from the peg', 'take lantern off the peg', 'take the lantern off the peg', 'get lantern out of the peg']) {
      const run = lastOutput(teleport(engine.start(142).state, 'lodge'), command)
      expect(run.state.items.lantern, `${command}: ${run.text}`).toBe('inventory')
    }
  })

  it('takes rope, candle and ledger from where they lie', () => {
    const cases: Array<[string, string, string]> = [
      ['chandlery', 'take rope from hook', 'rope'],
      ['chandlery', 'take the candle off the shelf', 'tallow_candle'],
      ['lodge', 'take ledger from table', 'ledger'],
    ]
    for (const [room, command, itemId] of cases) {
      const run = lastOutput(lit(room), command)
      expect(run.state.items[itemId], `${command}: ${run.text}`).toBe('inventory')
    }
  })

  it('takes the crank out of the open cabinet, and remove ... from works too', () => {
    const open = {
      ...moveItem(lit('mould_room'), 'crank', 'in:cabinet'),
      containers: { cabinet: { open: true, locked: false } },
    }
    for (const command of ['take crank from cabinet', 'get the crank out of the cabinet', 'take crank out of cabinet', 'remove crank from cabinet']) {
      const run = lastOutput(open, command)
      expect(run.state.items.crank, `${command}: ${run.text}`).toBe('inventory')
    }
  })

  it('still lifts the dust sheet with remove ... from and keeps the key hidden until the hearth is searched', () => {
    const shop = lastOutput(lit('grinders_shop'), 'remove the dust sheet from the frame')
    expect(shop.state.items.amber_pane).toBe('grinders_shop')
    const lodge = lastOutput(teleport(engine.start(142).state, 'lodge'), 'take key from under hearthstone')
    expect(lodge.text).toContain("can't see any key")
    const searched = runCommands(engine, teleport(engine.start(142).state, 'lodge'), ['look under hearthstone', 'take key from under hearthstone'])
    expect(searched.state.items.brass_key).toBe('inventory')
  })
})

describe('M5 round 6: adjectives copied from the printed text', () => {
  it('accepts the printed noun phrase for the items the game describes', () => {
    const cases: Array<[string, string, string]> = [
      ['lodge', 'take small brass key', 'brass_key'],
      ['mould_room', 'take the heavy iron crank', 'crank'],
      ['moth_choir', 'take pale silk hood', 'silk_hood'],
      ['rat_nest', 'take the founders candle', 'founder_candle'],
      ['lens_vault', 'take long sunstone prism', 'prism'],
      ['wreck_hall', 'take golden link', 'last_link'],
      ['ice_hall', 'take white crown', 'rime_crown'],
      ['grinders_shop', 'take pane of amber glass', 'amber_pane'],
    ]
    for (const [room, command, itemId] of cases) {
      const placed = moveItem(lit(room), itemId, room)
      const run = lastOutput(placed, command)
      expect(run.state.items[itemId], `${command}: ${run.text}`).toBe('inventory')
    }
  })

  it('names a lit light as lit, and an unlit one as not', () => {
    const run = lastOutput(lit('cenotaph'), 'give the lit lantern to the shade')
    expect(run.text).toContain('gold signet')
    expect(lastOutput(lit('lodge'), 'drop the lit lantern').state.items.lantern).toBe('lodge')
    const cold = lastOutput(teleport(carry(engine.start(142).state, 'lantern'), 'lodge'), 'x lit lantern')
    expect(cold.text).toContain("can't see any lit lantern")
  })

  it('addresses the lock and key by their printed names', () => {
    const base = moveItem(carry(teleport(engine.start(142).state, 'mould_room'), 'brass_key'), 'brass_key', 'inventory')
    const run = lastOutput({ ...base, lit: ['lantern'], items: { ...base.items, lantern: 'inventory' } }, 'unlock the iron cabinet with the small brass key')
    expect(run.text).not.toContain("can't see")
  })

  it('does not let an unrelated adjective match', () => {
    expect(lastOutput(teleport(engine.start(142).state, 'lodge'), 'take red lantern').text).toContain("can't see any red lantern")
  })

  it('light bronze lamp reaches the shrine lamp', () => {
    expect(lastOutput(lit('cenotaph'), 'light bronze lamp').text).toContain('handed')
  })
})

describe('M5 round 6: "of" is skipped, so printed names with "of" can be typed', () => {
  it('coil of rope and sheet of ice', () => {
    const rope = lastOutput(lit('chandlery'), 'take the coil of rope')
    expect(rope.state.items.rope).toBe('inventory')
    const melted = lastOutput(lit('ice_hall'), 'melt the sheet of ice')
    expect(melted.text).toContain('crown')
    expect(lastOutput(lit('ice_hall'), 'x sheet of ice').text).not.toContain('nothing special')
  })
})

describe('M5 round 6: turning, switching and blowing a light', () => {
  it('lights the lantern however it is asked', () => {
    for (const command of ['turn lantern on', 'switch lantern on', 'light up lantern', 'turn on lantern', 'ignite lantern', 'kindle the lantern']) {
      const start = carry(teleport(engine.start(142).state, 'lodge'), 'lantern')
      const run = lastOutput(start, command)
      expect(run.state.lit, `${command}: ${run.text}`).toContain('lantern')
    }
  })

  it('puts it out however it is asked', () => {
    for (const command of ['turn lantern off', 'switch lantern off', 'blow lantern out', 'put lantern out', 'put out lantern', 'snuff the lantern out']) {
      const run = lastOutput(lit('lodge'), command)
      expect(run.state.lit, `${command}: ${run.text}`).not.toContain('lantern')
    }
  })

  it('kindle on the Great Lamp is unchanged, and turning other things is unchanged', () => {
    expect(lastOutput(lit('lodge'), 'kindle').text).toContain('nothing here to kindle')
    expect(lastOutput(lit('sunwell'), 'turn mirror east').text).toContain('east')
  })
})

describe('M5 round 6: "the middle one" names a bell', () => {
  it('rings and examines a bell by its adjective alone', () => {
    const vault = lit('bell_vault')
    expect(lastOutput(vault, 'ring the middle one').text).toContain('middle bell')
    expect(lastOutput(vault, 'ring the great one').text).toContain('great bell')
    expect(lastOutput(vault, 'x small one').text).not.toContain('nothing special')
  })

  it('answers the which-bell question with "the middle one"', () => {
    const asked = runCommands(engine, lit('bell_vault'), ['ring bell', 'the middle one'])
    expect(textOf(asked.output)).toContain('middle bell')
    expect(textOf(asked.output)).not.toContain("don't know the word")
  })
})

describe('M5 round 6: climbing the rope and the shaft', () => {
  const tied = () => setFlag(moveItem(lit('chain_gallery'), 'rope', 'nowhere'), 'puzzle:p_rope', true)

  it('climbs down from the Chain Gallery by the shaft or the rope', () => {
    for (const command of ['climb shaft', 'climb the shaft', 'climb rope', 'climb the rope', 'descend rope', 'descend the rope', 'climb the rope down', 'descend into the shaft']) {
      const run = lastOutput(tied(), command)
      expect(run.state.location, `${command}: ${run.text}`).toBe('shaft_mid')
    }
  })

  it('asks which way when both are open', () => {
    const run = lastOutput({ ...tied(), location: 'shaft_mid' }, 'climb rope')
    expect(run.text).toContain('up or down')
    expect(run.state.location).toBe('shaft_mid')
    expect(lastOutput({ ...tied(), location: 'shaft_mid' }, 'ascend rope').state.location).toBe('chain_gallery')
  })

  it('before the rope is tied, the shaft stays shut and says why', () => {
    const run = lastOutput(lit('chain_gallery'), 'climb shaft')
    expect(run.state.location).toBe('chain_gallery')
    expect(run.text).toContain('rope')
  })

  it('climbing something that is not a way still fails plainly', () => {
    expect(lastOutput(lit('lodge'), 'climb tree').text).toContain("can't see any tree")
  })
})

describe('M5 round 6: drop considers what is carried', () => {
  it('drop glass drops the hand-glass although the amber pane lies in the room', () => {
    const base = moveItem(moveItem(lit('lamp_hall'), 'amber_pane', 'lamp_hall'), 'hand_glass', 'inventory')
    const run = lastOutput(base, 'drop glass')
    expect(run.text).not.toContain('which do you mean')
    expect(run.state.items.hand_glass).toBe('lamp_hall')
  })

  it('still asks when two carried things match', () => {
    const base = moveItem(moveItem(lit('lodge'), 'amber_pane', 'inventory'), 'hand_glass', 'inventory')
    expect(lastOutput(base, 'drop glass').text).toContain('which do you mean')
  })

  it('an item in the room is still not carried', () => {
    expect(lastOutput(lit('lodge'), 'drop ledger').text).toContain("aren't carrying")
  })
})

describe('M5 round 6: the shade and a cold candle', () => {
  it('an unlit candle is not called a flame', () => {
    const base = carry(lit('cenotaph'), 'tallow_candle')
    const run = lastOutput(base, 'give candle to woman')
    expect(run.text).not.toContain('that flame')
    expect(run.text).toContain('lit lantern she is waiting for')
  })

  it('a burning candle still gets the flame answer', () => {
    const base = { ...carry(lit('cenotaph'), 'tallow_candle') }
    const run = lastOutput({ ...base, lit: [...base.lit, 'tallow_candle'] }, 'give candle to woman')
    expect(run.text).toContain('that flame is not the one')
  })
})

describe('M5 round 6: text after the ring-door opens and the Mere drains', () => {
  it('Far Shore, the door and the wheel report the solved state', () => {
    const opened = setFlag(lit('far_shore'), 'puzzle:p_homeward', true)
    expect(lastOutput(opened, 'look').text).toContain('standing open')
    expect(lastOutput(opened, 'x door').text).toContain('standing open')
    expect(lastOutput(opened, 'x door').text).not.toContain('no handle')
    expect(lastOutput(lit('far_shore'), 'x door').text).toContain('no handle')
    const drained = setFlag(lit('sluice_house'), 'puzzle:p_sluice', true)
    expect(lastOutput(drained, 'x wheel').text).not.toContain('could be turned')
    expect(lastOutput(lit('sluice_house'), 'x wheel').text).toContain('could be turned')
  })
})
