import { describe, expect, it } from 'vitest'
import { WALKTHROUGH_COMMANDS, clone, deepFreeze, playFromStart } from './helpers.ts'
import { createEngine } from '../index.ts'
import { sliceWorld } from '../worlds/slice/index.ts'

// Every verb the engine knows, each tried on a deep-frozen state at several points in the walkthrough.
// A verb that mutates its input either throws on the frozen object or changes the snapshot.
const EVERY_VERB = [
  'look', 'n', 's', 'e', 'w', 'u', 'd', 'take all', 'drop all', 'take lantern', 'drop lantern',
  'inventory', 'examine box', 'open box', 'close box', 'unlock box with brass key', 'lock box with brass key',
  'light lantern', 'extinguish lantern', 'read note', 'put note in box', 'wait', 'score', 'save', 'restore',
  'restart', 'quit', 'help', 'brief', 'verbose', 'give note to box', 'throw note', 'attack box', 'eat note',
  'drink note', 'fill box', 'pour box', 'push box', 'pull box', 'move box', 'turn box', 'climb', 'jump',
  'listen', 'smell', 'search box', 'say hello', 'xyzzy', '', 'take geode',
]

describe('purity sweep', () => {
  const engine = createEngine(sliceWorld)
  const checkpoints = [0, 1, 3, 5, 8, 11, 13, WALKTHROUGH_COMMANDS.length - 1]

  for (const checkpoint of checkpoints) {
    it(`no verb mutates its input after ${checkpoint} walkthrough steps`, () => {
      const base = playFromStart(WALKTHROUGH_COMMANDS.slice(0, checkpoint)).state
      for (const command of EVERY_VERB) {
        const snapshot = clone(base)
        const frozen = deepFreeze(clone(base))
        const result = engine.step(frozen, command)
        expect(frozen, `"${command}" mutated its input`).toEqual(snapshot)
        expect(JSON.parse(JSON.stringify(result.state)), `"${command}" produced non-JSON state`).toEqual(result.state)
      }
    })
  }
})
