import { describe, expect, it } from 'vitest'
import { carry, newLanternfall, runCommands, teleport, textOf } from './lanternfall-support.ts'

const engine = newLanternfall()

const TO_DIPPING_HALL = ['w', 'take lantern', 'search hearthstone', 'take key', 'light lantern', 'e', 'n', 'd', 'd']

describe('M5 round 8: the winch describes itself as it is', () => {
  it('seed 156: examining the fitted winch no longer calls the socket empty', () => {
    const run = runCommands(engine, engine.start(156).state, [
      ...TO_DIPPING_HALL, 'e', 'unlock cabinet with key', 'open cabinet', 'take crank', 'w', 'd', 's',
      'x winch', 'put crank in winch', 'x winch',
    ])
    const before = run.results[run.results.length - 3]
    const after = run.results[run.results.length - 1]
    expect(textOf(before.output)).toContain('socket is square and empty')
    expect(textOf(after.output)).toContain('crank sits in its handle socket')
    expect(textOf(after.output)).not.toContain('empty')
  })
})

describe('M5 round 8: room text matches what lies in the room', () => {
  it('the Underlight stops showing the ember in the bowl once it is carried, and shows it again when it is put back', () => {
    const base = teleport(engine.start(1).state, 'underlight')
    const look = (state: typeof base) => textOf(engine.step(state, 'look').output)
    expect(look(base)).toContain('in the bowl an ember')
    const taken = runCommands(engine, base, ['take ember'])
    expect(taken.state.items.ember).toBe('inventory')
    const after = look(taken.state)
    expect(after).not.toContain('ember')
    expect(after).toContain('bowl of rough glass')
    expect(after).toContain('plinth')
    expect(look(runCommands(engine, taken.state, ['drop ember']).state)).toContain('in the bowl an ember')
  })

  it('seed 2: the moth-filled hollow stops promising a hidden thing once the hood is taken', () => {
    const run = runCommands(engine, engine.start(2).state, [
      'w', 'take lantern', 'light lantern', 'e', 'n', 'd', 'd', 's', 'w', 'w', 'drop lantern', 's', 'take hood', 'n', 'take lantern', 's',
      'look',
    ])
    expect(run.state.items.silk_hood).toBe('inventory')
    const text = textOf(run.results[run.results.length - 1].output)
    expect(text).toContain('moths smother the floor')
    expect(text).not.toContain('something pale')
  })

  it('the hollow still hints at the hood while it lies there under the moths', () => {
    const text = textOf(engine.step(teleport(engine.start(2).state, 'hollow'), 'look').output)
    expect(text).toContain('something pale lies hidden')
  })
})

describe('M5 round 8: a room entered blind has not been seen', () => {
  it('seed 3: the first lit visit after a blind step prints the room in full', () => {
    const blind = runCommands(engine, engine.start(3).state, [
      'w', 'take lantern', 'light lantern', 'e', 'n', 'd', 'd', 'extinguish lantern', 'e',
    ])
    expect(blind.state.location).toBe('mould_room')
    expect(textOf(blind.results[blind.results.length - 1].output)).toContain('feel your way')
    expect(blind.state.visited).not.toContain('mould_room')
    const lit = runCommands(engine, blind.state, ['w', 'light lantern', 'e'])
    const arrival = textOf(lit.results[lit.results.length - 1].output)
    expect(arrival).toContain('lens-moulds crowd the benches')
    expect(arrival).toContain('iron cabinet')
    expect(lit.state.visited).toContain('mould_room')
    // The second lit visit is brief.
    const again = runCommands(engine, lit.state, ['w', 'e'])
    expect(textOf(again.results[again.results.length - 1].output)).not.toContain('lens-moulds')
  })

  it('lighting a light in a room entered blind describes it in full and marks it seen', () => {
    const blind = runCommands(engine, engine.start(3).state, [
      'w', 'take lantern', 'light lantern', 'e', 'n', 'd', 'd', 'extinguish lantern', 'e',
    ])
    const lit = runCommands(engine, blind.state, ['light lantern'])
    expect(textOf(lit.output)).toContain('lens-moulds crowd the benches')
    expect(lit.state.visited).toContain('mould_room')
  })
})

describe('M5 round 8: quantifiers before a noun are dropped', () => {
  const bellVault = (): ReturnType<typeof teleport> => carry(teleport(engine.start(1).state, 'bell_vault'), 'lantern')
  const lit = (state: ReturnType<typeof teleport>) => ({ ...state, lit: ['lantern'] })

  it.each(['ring all bells', 'ring every bell', 'ring each bell', 'ring both bells', 'x all bells'])(
    '"%s" asks which bell, never a mangled scenery reply',
    (command) => {
      const text = engine.step(lit(bellVault()), command).output.join(' ')
      expect(text).toContain('Which do you mean, the great bell, the middle bell or the small bell?')
      expect(text).not.toMatch(/all bells|every bell|each bell|both bells|part of the scenery/i)
    },
  )

  it('keeps a bare all: take all and take all from still mean everything', () => {
    const run = runCommands(engine, lit(carry(teleport(engine.start(1).state, 'lodge'), 'lantern')), ['drop all', 'take all'])
    expect(textOf(run.output)).toContain('lantern: dropped')
  })
})
