/** Rules that tie phrases, their audio files and the steps that use them together. */
import type { Lesson, Module } from './schema.ts'
import { phraseUses } from './speech-checks.ts'
import type { Finding } from './validate.ts'

export interface AudioFile {
  name: string
  bytes: number
  /** Whether it starts like the kind of file its name says it is. */
  isAudio: boolean
}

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
    for (const field of ['audio', 'slow'] as const) {
      const name = phrase[field]
      if (name === undefined) continue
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
  const used = new Set<string>()
  for (const [name, lesson] of lessons) {
    for (const { step, phrase } of phraseUses(lesson.steps)) {
      used.add(phrase)
      if (known.has(phrase)) continue
      add({
        file: files.lessons.find((file) => file.name === name)?.path ?? name,
        step: `step "${step.id}" (${step.type})`,
        field: 'phrase',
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
        fix: 'use it in a say, build or blank step, or remove it with its audio',
      })
    })
  }
  return findings
}
