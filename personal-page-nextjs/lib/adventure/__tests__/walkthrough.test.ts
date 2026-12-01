import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parseTranscript, runTranscript } from '../index.ts'
import { WALKTHROUGH_COMMANDS, newEngine } from './helpers.ts'

const walkthroughPath = fileURLToPath(new URL('../worlds/slice/walkthrough.txt', import.meta.url))
const walkthroughText = readFileSync(walkthroughPath, 'utf8')

describe('parseTranscript', () => {
  it('skips comments and blank lines and attaches expectations to the preceding command', () => {
    const steps = parseTranscript('# a comment\n\nlook\n= Ranger Shed\n= lantern\n\n  # indented comment?\ntake lantern\n')
    expect(steps.map((step) => step.command)).toEqual(['look', 'take lantern'])
    expect(steps[0].expect).toEqual(['Ranger Shed', 'lantern'])
    expect(steps[1].expect).toEqual([])
  })

  it('handles CRLF line endings', () => {
    const steps = parseTranscript('look\r\n= shed\r\nwait\r\n')
    expect(steps.map((step) => step.command)).toEqual(['look', 'wait'])
    expect(steps[0].expect).toEqual(['shed'])
  })

  it('returns an empty list for empty input', () => {
    expect(parseTranscript('')).toEqual([])
    expect(parseTranscript('# only a comment\n')).toEqual([])
  })
})

describe('runTranscript', () => {
  it('echoes commands with "> " and records output', () => {
    const engine = newEngine()
    const run = runTranscript(engine, 1, [{ command: 'e', expect: [] }])
    expect(run.transcript).toContain('> e')
    expect(run.transcript.length).toBeGreaterThan(1)
    expect(run.state.location).toBe('shed')
    expect(run.failures).toEqual([])
  })

  it('matches expectations case-insensitively', () => {
    const engine = newEngine()
    const run = runTranscript(engine, 1, [{ command: 'e', expect: ['RANGER SHED'] }])
    expect(run.failures).toEqual([])
  })

  it('records a failure when an expectation is missing from that command output', () => {
    const engine = newEngine()
    const run = runTranscript(engine, 1, [
      { command: 'e', expect: ['definitely not in the output xyzzy'] },
      { command: 'look', expect: [] },
    ])
    expect(run.failures).toHaveLength(1)
    expect(run.failures[0]).toContain('xyzzy')
  })

  it('checks expectations against only the command they follow', () => {
    const engine = newEngine()
    const run = runTranscript(engine, 1, [
      { command: 'e', expect: [] },
      { command: 'wait', expect: ['ranger shed'] },
    ])
    // 'wait' output does not necessarily mention the room; a failure is acceptable only if absent from that output.
    const waitOutput = run.transcript.slice(run.transcript.indexOf('> wait') + 1).join('\n').toLowerCase()
    expect(run.failures.length).toBe(waitOutput.includes('ranger shed') ? 0 : 1)
  })
})

describe('slice golden walkthrough', () => {
  it('lists the expected commands in order', () => {
    const steps = parseTranscript(walkthroughText)
    expect(steps.map((step) => step.command)).toEqual(WALKTHROUGH_COMMANDS)
  })

  it('has at least one expectation line', () => {
    const steps = parseTranscript(walkthroughText)
    expect(steps.some((step) => step.expect.length > 0)).toBe(true)
  })

  it('runs with seed 1 with no failures, ends won, score 15 of 15', () => {
    const engine = newEngine()
    const run = runTranscript(engine, 1, parseTranscript(walkthroughText))
    expect(run.failures).toEqual([])
    expect(run.state.ended).toBe('won')
    expect(run.state.score).toBe(15)
    expect(run.state.score).toBe(engine.maxScore())
    expect(engine.maxScore()).toBe(15)
  })

  it('wins with any seed because the path never leaves a lit room dark', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const engine = newEngine()
      const run = runTranscript(engine, seed, parseTranscript(walkthroughText))
      expect(run.failures, `seed ${seed}`).toEqual([])
      expect(run.state.ended, `seed ${seed}`).toBe('won')
    }
  })
})
