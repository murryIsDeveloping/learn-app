/** Nothing is tested before it was taught: a phrase is introduced by a `concept` step with that phrase. */
import { plainSpeech } from '../engine/judge.ts'
import type { Lesson, Module, Phrase, Step } from './schema.ts'
import { phraseUses } from './speech-checks.ts'
import type { Finding } from './validate.ts'

export interface Untaught {
  /** File name of the lesson. */
  lesson: string
  step: Pick<Step, 'id' | 'type'>
  field: string
  phrase: string
}

/** Every use of a phrase that no earlier `concept` introduced. `lessons` are in the order they are played. */
export function findUntaught(
  lessons: readonly { name: string; steps: readonly Step[] }[],
  isKnown: (phraseId: string) => boolean = () => false,
  /** What a phrase is put together from, if anything. */
  madeOf: (phraseId: string) => readonly string[] | undefined = () => undefined,
  /** What the learner would say instead. A scene shows it, so it must be known by then. */
  sayInstead: (phraseId: string) => string | undefined = () => undefined,
): Untaught[] {
  const taught = new Set<string>()
  /** `trail` stops a circle, which is an error of its own. */
  const isTaught = (id: string, trail: readonly string[] = []): boolean => {
    if (taught.has(id) || isKnown(id)) return true
    const pieces = trail.includes(id) ? undefined : madeOf(id)
    return pieces !== undefined && pieces.length > 0 && pieces.every((piece) => isTaught(piece, [...trail, id]))
  }
  return lessons.flatMap(({ name, steps }) =>
    phraseUses(steps).flatMap(({ step, field, phrase }) => {
      if (step.type === 'concept') taught.add(phrase)
      const partner = step.type === 'scene' ? sayInstead(phrase) : undefined
      return [phrase, ...(partner === undefined ? [] : [partner])].filter((id) => !isTaught(id)).map((id) => ({ lesson: name, step, field, phrase: id }))
    }),
  )
}

type Modules = ReadonlyMap<string, { module: Module; lessons: ReadonlyMap<string, Pick<Lesson, 'steps'>> }>

const lessonOrder = (module: Module): string[] => module.units.flatMap((unit) => [...unit.lessons, unit.boss])

/** The modules that come before this one, also those that do not exist: those it requires, and the one a side quest grew from, with theirs. */
export function modulesBefore(folder: string, modules: Modules): string[] {
  const found = new Set<string>()
  const visit = (name: string) => {
    const module = modules.get(name)?.module
    if (!module) return
    for (const next of [...module.prerequisites, ...(module.sideQuest ? [module.sideQuest.from.module] : [])]) {
      if (next === folder || found.has(next)) continue
      found.add(next)
      visit(next)
    }
  }
  visit(folder)
  return [...found]
}

/** Ids are only unique in a module, so across modules the same phrase is the one that is said the same way. */
const soundOf = ({ lang, text }: Phrase): string => `${lang.toLowerCase()} ${plainSpeech(text, lang)}`

function taughtSounds(entry: { module: Module; lessons: ReadonlyMap<string, Pick<Lesson, 'steps'>> }): string[] {
  const phrases = new Map((entry.module.phrases ?? []).map((phrase) => [phrase.id, phrase]))
  return [...entry.lessons.values()].flatMap(({ steps }) =>
    steps.flatMap((step) => {
      const phrase = step.type === 'concept' && step.phrase !== undefined ? phrases.get(step.phrase) : undefined
      return phrase ? [soundOf(phrase)] : []
    }),
  )
}

export function checkTaught(modules: Modules, pathOf: (folder: string) => string): Finding[] {
  return [...modules].flatMap(([folder, { module, lessons }]) => {
    if (!module.phrases) return []
    const order = lessonOrder(module)
    const before = modulesBefore(folder, modules)
    const isWhole = (name: string) => {
      const entry = modules.get(name)
      return entry !== undefined && lessonOrder(entry.module).every((lesson) => entry.lessons.has(lesson))
    }
    // The introduction may be in a file with another error. That error comes first.
    if (![folder, ...before].every(isWhole)) return []
    const sounds = new Set(before.flatMap((name) => {
      const entry = modules.get(name)
      return entry ? taughtSounds(entry) : []
    }))
    const phrases = new Map(module.phrases.map((phrase) => [phrase.id, phrase]))
    const isKnown = (id: string) => {
      const phrase = phrases.get(id)
      // An unknown phrase is an error of its own.
      return !phrase || sounds.has(soundOf(phrase))
    }
    return findUntaught(order.map((name) => ({ name, steps: lessons.get(name)?.steps ?? [] })), isKnown, (id) => phrases.get(id)?.madeOf, (id) => phrases.get(id)?.sayInstead).map(({ lesson, step, field, phrase }) => ({
      severity: 'error' as const,
      module: folder,
      file: `${pathOf(folder)}/lessons/${lesson}.json`,
      step: `step "${step.id}" (${step.type})`,
      field,
      problem: `uses "${phrase}" before the learner was taught it`,
      fix: `add a concept step with "phrase": "${phrase}" earlier in this lesson or in an earlier one. A module in "prerequisites" that teaches the same phrase counts too. If it only joins taught phrases, list them in its "madeOf"`,
    }))
  })
}
