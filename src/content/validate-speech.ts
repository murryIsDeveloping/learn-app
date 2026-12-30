/** Rules that tie phrases, their audio files and the steps that use them together. */
import type { Lesson, Module, Phrase, Step } from './schema.ts'
import { judge, plainSpeech } from '../engine/judge.ts'
import { checkMadeOf } from './made-of.ts'
import { LINE_PAUSE_MS, phraseUses, recordingsOf } from './speech-checks.ts'
import type { Finding } from './validate.ts'

export interface AudioFile {
  name: string
  bytes: number
  /** Whether it starts like the kind of file its name says it is. */
  isAudio: boolean
  /** How long it plays. Missing when the file does not say, as in MP3. */
  seconds?: number
}

/** Longer than this is hard to keep in mind. */
export const MAX_SCENE_SECONDS = 45

export interface AudioFolder {
  /** Folder path as shown to people. */
  path: string
  files: AudioFile[]
  /** Whether a LICENSE.txt says who made the recordings and under which terms. */
  hasLicence: boolean
}

/** About 12 seconds of clear speech. A phrase to repeat is much shorter. */
export const MAX_CLIP_BYTES = 60_000
/** Every phone downloads all of it before the app works without a connection. */
export const LARGE_AUDIO_BYTES = 3_000_000
export const MAX_AUDIO_BYTES = 8_000_000

const inKb = (bytes: number) => `${Math.ceil(bytes / 1000)} KB`

const isForSaying = (use: Phrase['use']): boolean => use === 'say' || use === 'say-friends'

/** The phrase to say instead must be there, safe, and only given where it is needed. */
function checkSayInstead(phrases: readonly Phrase[]): Pick<Finding, 'field' | 'problem' | 'fix'>[] {
  return phrases.flatMap((phrase, index) => {
    if (phrase.sayInstead === undefined) return []
    const field = `phrases[${index}].sayInstead`
    if (phrase.use === 'say') return [{ field, problem: 'is on a phrase that the learner can say to anyone', fix: 'remove it' }]
    const partner = phrases.find(({ id }) => id === phrase.sayInstead)
    if (!partner) return [{ field, problem: `there is no phrase "${phrase.sayInstead}"`, fix: 'use the id of a phrase in this module' }]
    return partner.use === 'say' ? [] : [{ field, problem: `"${partner.id}" has "use": "${partner.use}"`, fix: 'use a phrase that is safe to say to anyone' }]
  })
}

/**
 * Tries the speech check on the phrases themselves. Each must be understood when it is said as written,
 * and not when another one is said, unless the author knows about that and named the difference.
 */
export function checkJudging(phrases: readonly Phrase[]): Pick<Finding, 'field' | 'problem' | 'fix'>[] {
  return phrases.flatMap((phrase, index) => {
    // Nobody is asked to say it.
    if (!isForSaying(phrase.use)) return []
    const field = `phrases[${index}].parts`
    const own = judge(phrase, [phrase.text])
    if (own.kind !== 'understood') {
      const missed = own.parts.filter((part) => !part.isHeard).map((part) => `"${part.say}"`)
      return [{
        field,
        problem: `would reject its own "text"${missed.length > 0 ? `: ${missed.join(', ')} is not in it` : ', because the parts cover too little of it'}`,
        fix: 'add the spelling that "text" uses to "accept", and keep the parts in the order of the text',
      }]
    }
    return phrases.flatMap((other) => {
      if (other.lang !== phrase.lang || plainSpeech(other.text, other.lang) === plainSpeech(phrase.text, phrase.lang)) return []
      const verdict = judge(phrase, [other.text])
      if (verdict.kind !== 'understood' || verdict.also.length > 0) return []
      return [{
        field,
        problem: `"${other.id}" would also pass as "${phrase.id}"`,
        fix: 'make "accept" stricter, or list the word that makes the difference in "mixUps", so that the result names it',
      }]
    })
  })
}

export function checkSpeech(
  files: { folder: string; path: string; lessons: readonly { name: string; path: string }[]; audio?: AudioFolder },
  module: Pick<Module, 'phrases' | 'audioCredit'>,
  /** By file name. A lesson with errors is missing here. */
  lessons: ReadonlyMap<string, Pick<Lesson, 'steps'>>,
): Finding[] {
  const phrases = module.phrases ?? []
  const audio = files.audio?.files ?? []
  const findings: Finding[] = []
  const add = (finding: Omit<Finding, 'module' | 'severity'> & { severity?: Finding['severity'] }) =>
    findings.push({ severity: 'error', module: files.folder, ...finding })
  const moduleFile = `${files.path}/module.json`

  // Files that phrases need.
  const wanted = new Set<string>()
  phrases.forEach((phrase, index) => {
    for (const { field, name } of recordingsOf(phrase)) {
      wanted.add(name)
      if (audio.some((file) => file.name === name)) continue
      add({
        file: moduleFile,
        field: `phrases[${index}].${field}`,
        problem: `is "${name}", but there is no audio/${name}`,
        fix: `add ${files.path}/audio/${name}, or correct the name`,
      })
    }
  })

  findings.push(...[...checkJudging(phrases), ...checkMadeOf(phrases), ...checkSayInstead(phrases)].map((finding) => ({ severity: 'error' as const, module: files.folder, file: moduleFile, ...finding })))

  // Files that are there.
  for (const file of audio) {
    const path = `${files.audio?.path}/${file.name}`
    if (!wanted.has(file.name)) {
      add({ file: path, problem: 'is not used by any phrase', fix: 'delete it, every phone would download it for nothing' })
    }
    if (!file.isAudio) {
      add({ file: path, problem: 'is not the kind of audio its name says', fix: 'export it again as Ogg Opus or MP3' })
    }
    if (file.bytes > MAX_CLIP_BYTES) {
      add({
        file: path,
        problem: `is ${inKb(file.bytes)}, a recording may be at most ${inKb(MAX_CLIP_BYTES)}`,
        fix: 'shorten the phrase, or export it in mono at about 32 kbit/s',
      })
    }
  }
  const total = audio.reduce((sum, file) => sum + file.bytes, 0)
  if (total > LARGE_AUDIO_BYTES) {
    const isTooMuch = total > MAX_AUDIO_BYTES
    add({
      severity: isTooMuch ? 'error' : 'warning',
      file: moduleFile,
      field: 'phrases',
      problem: `has ${inKb(total)} of audio, which every phone downloads before the app works offline`,
      fix: `leave out "slow" files, the app then plays the normal one slower. ${isTooMuch ? `At most ${inKb(MAX_AUDIO_BYTES)} is allowed` : `Aim for ${inKb(LARGE_AUDIO_BYTES)} or less`}`,
    })
  }
  if (audio.length > 0 && !files.audio?.hasLicence) {
    add({
      file: `${files.audio?.path}/LICENSE.txt`,
      problem: 'does not exist',
      fix: 'say who or what made the recordings, quote the terms and link to them',
    })
  }
  if (phrases.length > 0 && module.audioCredit === undefined) {
    add({ file: moduleFile, field: 'audioCredit', problem: 'is missing', fix: 'name who or what made the recordings, as their terms ask' })
  }

  // Steps that play phrases.
  const known = new Set(phrases.map((phrase) => phrase.id))
  // Being a part of another phrase is a use as well.
  const used = new Set(phrases.flatMap((phrase) => [...(phrase.madeOf ?? []), ...(phrase.sayInstead === undefined ? [] : [phrase.sayInstead])]))
  for (const [name, lesson] of lessons) {
    const inLesson = (step: Step) => ({ file: files.lessons.find((file) => file.name === name)?.path ?? name, step: `step "${step.id}" (${step.type})` })
    for (const step of lesson.steps) {
      if (step.type === 'say' && step.situation === undefined && phrases.find(({ id }) => id === step.phrase)?.use === 'say-friends') {
        add({ ...inLesson(step), field: 'situation', problem: `is missing, and "${step.phrase}" is only right between friends`, fix: 'say in "situation" that the learner talks to a friend' })
      }
      if (step.type !== 'scene') continue
      let seconds = 0
      step.lines.forEach((line, index) => {
        const phrase = phrases.find(({ id }) => id === line.phrase)
        // An unknown phrase is an error of its own.
        if (!phrase) return
        const recordings = [phrase, ...(phrase.voices ?? [])]
        const recording = recordings.find(({ voice }) => voice === line.voice)
        if (!recording) {
          const names = recordings.flatMap(({ voice }) => (voice === undefined ? [] : [voice]))
          add({
            ...inLesson(step),
            field: `lines[${index}].voice`,
            problem: `"${phrase.id}" has no voice "${line.voice}"`,
            fix: names.length > 0 ? `use one of: ${names.join(', ')}, or record it` : 'name its recordings with "voice" in module.json',
          })
        }
        seconds += (line.pauseMs ?? LINE_PAUSE_MS) / 1000 + (audio.find((file) => file.name === recording?.audio)?.seconds ?? 0)
      })
      if (seconds > MAX_SCENE_SECONDS) {
        add({ ...inLesson(step), severity: 'warning', field: 'lines', problem: `takes ${Math.round(seconds)} seconds, which is long to keep in mind`, fix: `aim for ${MAX_SCENE_SECONDS} or less, or make two scenes` })
      }
    }
    for (const { step, field, phrase } of phraseUses(lesson.steps)) {
      used.add(phrase)
      const use = phrases.find(({ id }) => id === phrase)?.use
      if (step.type === 'say' && field === 'phrase' && use !== undefined && !isForSaying(use)) {
        add({
          file: files.lessons.find((file) => file.name === name)?.path ?? name,
          step: `step "${step.id}" (${step.type})`,
          field,
          problem: `asks the learner to say "${phrase}", which has "use": "${use}"`,
          fix: 'use a phrase that is safe to say, or test this one with choice or build. It may be the line in "replyTo"',
        })
      }
      if (known.has(phrase)) continue
      add({
        file: files.lessons.find((file) => file.name === name)?.path ?? name,
        step: `step "${step.id}" (${step.type})`,
        field,
        problem: `there is no phrase "${phrase}"`,
        fix: known.size > 0 ? `use one of: ${[...known].join(', ')}` : 'add it to "phrases" in module.json',
      })
    }
  }
  // A lesson that could not be read may be the one that uses it.
  if (lessons.size === files.lessons.length) {
    phrases.forEach((phrase, index) => {
      if (used.has(phrase.id)) return
      add({
        file: moduleFile,
        field: `phrases[${index}]`,
        problem: `"${phrase.id}" is not used by any step`,
        fix: 'use it in a step, or remove it with its audio',
      })
    })
  }
  return findings
}
