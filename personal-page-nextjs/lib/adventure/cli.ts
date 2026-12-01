import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { createEngine } from './engine.ts'
import { parseTranscript, runTranscript } from './transcript.ts'
import { lanternfallWorld } from './worlds/lanternfall/index.ts'
import { sliceWorld } from './worlds/slice/index.ts'
import type { Effect, Engine, GameState, WorldDef } from './types.ts'

// World registry: name to definition.
const WORLDS: Record<string, WorldDef> = { lanternfall: lanternfallWorld, slice: sliceWorld }

interface Options {
  world: string
  seed: number
  script: string | null
  json: boolean
  saveFile: string
}

function parseArgs(argv: string[]): Options {
  const options: Options = { world: 'lanternfall', seed: 1, script: null, json: false, saveFile: './.lanternfall-save.json' }
  for (let index = 0; index < argv.length; index++) {
    const flag = argv[index]
    if (flag === '--json') options.json = true
    else if (flag === '--world') options.world = argv[++index]
    else if (flag === '--seed') options.seed = Number(argv[++index])
    else if (flag === '--script') options.script = argv[++index]
    else if (flag === '--save-file') options.saveFile = argv[++index]
    else throw new Error(`Unknown argument: ${flag}`)
  }
  if (!Number.isFinite(options.seed)) throw new Error('--seed must be a number')
  return options
}

function summary(engine: Engine, state: GameState, failures: string[]): string {
  return JSON.stringify({
    ended: state.ended,
    score: state.score,
    maxScore: engine.maxScore(),
    turns: state.turns,
    location: state.location,
    failures,
  })
}

/** Carries out effects against the save file. Returns replacement state and extra output lines. */
function applyEffects(engine: Engine, options: Options, state: GameState, effects: Effect[]): { state: GameState; output: string[]; quit: boolean } {
  let current = state
  const output: string[] = []
  let quit = false
  for (const effect of effects) {
    if (effect.kind === 'save') {
      writeFileSync(options.saveFile, effect.data)
    } else if (effect.kind === 'restore') {
      try {
        const result = engine.restore(readFileSync(options.saveFile, 'utf8'))
        if (result.ok) {
          current = result.state
          output.push(...result.output)
        } else {
          output.push(result.message)
        }
      } catch {
        output.push('There is no saved game.')
      }
    } else if (effect.kind === 'restart') {
      const fresh = engine.start(options.seed)
      current = fresh.state
      output.push(...fresh.output)
    } else {
      quit = true
    }
  }
  return { state: current, output, quit }
}

function main(): void {
  const options = parseArgs(process.argv.slice(2))
  const world = WORLDS[options.world]
  if (!world) throw new Error(`Unknown world "${options.world}". Available: ${Object.keys(WORLDS).join(', ')}`)
  const engine = createEngine(world)

  if (options.script) {
    const steps = parseTranscript(readFileSync(options.script, 'utf8'))
    const result = runTranscript(engine, options.seed, steps)
    console.log(engine.start(options.seed).output.join('\n'))
    console.log(result.transcript.join('\n'))
    for (const failure of result.failures) console.error(`FAIL ${failure}`)
    if (options.json) console.log(summary(engine, result.state, result.failures))
    process.exitCode = result.failures.length > 0 ? 1 : 0
    return
  }

  const first = engine.start(options.seed)
  let state = first.state
  console.log(first.output.join('\n'))

  const handleLine = (line: string): boolean => {
    const result = engine.step(state, line)
    state = result.state
    console.log(result.output.join('\n'))
    const applied = applyEffects(engine, options, state, result.effects)
    state = applied.state
    if (applied.output.length > 0) console.log(applied.output.join('\n'))
    return applied.quit
  }

  const finish = (): void => {
    if (options.json) console.log(summary(engine, state, []))
  }

  if (!process.stdin.isTTY) {
    let input = ''
    try {
      input = readFileSync(0, 'utf8')
    } catch {
      input = ''
    }
    for (const line of input.split(/\r?\n/)) {
      if (line.trim() === '') continue
      console.log(`> ${line}`)
      if (handleLine(line)) break
    }
    finish()
    return
  }

  const reader = createInterface({ input: process.stdin, output: process.stdout, prompt: '> ' })
  reader.prompt()
  reader.on('line', (line) => {
    if (handleLine(line)) {
      reader.close()
      return
    }
    reader.prompt()
  })
  reader.on('close', finish)
}

main()
