import type { Engine, GameState } from './types.ts'

export interface TranscriptStep {
  command: string
  expect: string[]
}

export function parseTranscript(text: string): TranscriptStep[] {
  const steps: TranscriptStep[] = []
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed === '' || trimmed.startsWith('#')) continue
    if (trimmed.startsWith('= ')) {
      const last = steps[steps.length - 1]
      if (last) last.expect.push(trimmed.slice(2).trim())
      continue
    }
    steps.push({ command: trimmed, expect: [] })
  }
  return steps
}

/** Run steps from a fresh game. save/restore effects use one in-memory slot; restart restarts with the same seed. */
export function runTranscript(
  engine: Engine,
  seed: number,
  steps: TranscriptStep[],
): { state: GameState; transcript: string[]; failures: string[] } {
  let state = engine.start(seed).state
  let savedData: string | null = null
  const transcript: string[] = []
  const failures: string[] = []
  for (const step of steps) {
    const result = engine.step(state, step.command)
    state = result.state
    const output = [...result.output]
    for (const effect of result.effects) {
      if (effect.kind === 'save') savedData = effect.data
      if (effect.kind === 'restart') {
        const fresh = engine.start(seed)
        state = fresh.state
        output.push(...fresh.output)
      }
      if (effect.kind === 'restore') {
        const restored = savedData === null ? { ok: false as const, message: 'There is no saved game.' } : engine.restore(savedData)
        if (restored.ok) {
          state = restored.state
          output.push(...restored.output)
        } else {
          output.push(restored.message)
        }
      }
    }
    transcript.push(`> ${step.command}`, ...output)
    const haystack = output.join('\n').toLowerCase()
    for (const expected of step.expect) {
      if (!haystack.includes(expected.toLowerCase())) {
        failures.push(`"${step.command}": expected output to contain "${expected}"`)
      }
    }
  }
  return { state, transcript, failures }
}
