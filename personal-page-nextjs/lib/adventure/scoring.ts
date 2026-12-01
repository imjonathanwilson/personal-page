import type { GameState, WorldDef } from './types.ts'

export function maxScore(world: WorldDef): number {
  const treasurePoints = Object.values(world.items).reduce((total, item) => total + (item.treasure?.points ?? 0), 0)
  const eventPoints = world.scoreEvents.reduce((total, event) => total + event.points, 0)
  return treasurePoints + eventPoints
}

function awardOnce(state: GameState, awardId: string, points: number): { state: GameState; output: string[] } {
  if (state.awarded.includes(awardId)) return { state, output: [] }
  return {
    state: { ...state, score: state.score + points, awarded: [...state.awarded, awardId] },
    output: [`[Your score has gone up by ${points}.]`],
  }
}

/** Award a world score event once. Safe to call every turn. Hooks use this. */
export function awardEvent(state: GameState, world: WorldDef, eventId: string): { state: GameState; output: string[] } {
  const event = world.scoreEvents.find((candidate) => candidate.id === eventId)
  if (!event) return { state, output: [] }
  return awardOnce(state, eventId, event.points)
}

/** Award treasures that are in the treasure room, once each. */
export function awardTreasures(state: GameState, world: WorldDef): { state: GameState; output: string[] } {
  let current = state
  const output: string[] = []
  for (const item of Object.values(world.items)) {
    if (!item.treasure || current.items[item.id] !== world.treasureRoom) continue
    const result = awardOnce(current, `treasure:${item.id}`, item.treasure.points)
    current = result.state
    output.push(...result.output)
  }
  return { state: current, output }
}

export function scoreLine(state: GameState, world: WorldDef): string {
  const turnWord = state.turns === 1 ? 'turn' : 'turns'
  return `You have scored ${state.score} out of ${maxScore(world)} in ${state.turns} ${turnWord}.`
}
