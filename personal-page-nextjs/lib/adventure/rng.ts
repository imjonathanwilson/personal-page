import type { GameState } from './types.ts'

/** mulberry32 over a uint32 state. Returns the next state and a float in [0, 1). */
export function nextRandom(rngState: number): { rng: number; value: number } {
  const next = (rngState + 0x6d2b79f5) >>> 0
  let mixed = Math.imul(next ^ (next >>> 15), 1 | next)
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
  const value = ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  return { rng: next, value }
}

/** Deterministic integer in [0, max). Returns a new state; never mutates the input. */
export function random(state: GameState, max: number): { state: GameState; value: number } {
  const { rng, value } = nextRandom(state.rng)
  return { state: { ...state, rng }, value: Math.floor(value * max) }
}
