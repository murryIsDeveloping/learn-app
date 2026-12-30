/** Phrases with the addresses of their recordings, ready to play. */
import { phraseSchema, type Phrase } from './schema.ts'
import { z } from './zod.ts'

export interface Voice {
  /** Who speaks, when the author named them. */
  voice?: string | undefined
  audioUrl: string
  /** Null when the normal recording is played slower instead. */
  slowUrl: string | null
}

/** With the main voice. */
export interface PlayablePhrase extends Phrase, Voice {
  otherVoices: readonly Voice[]
}

/** What a module's file exports: its phrases, and the address of each audio file by name. */
export interface PhraseFile {
  phrases: unknown
  audio: Readonly<Record<string, string>>
}

/** By module id. */
export type PhraseLoaders = Readonly<Record<string, () => Promise<PhraseFile>>>

export function parsePhrases(file: PhraseFile | undefined): ReadonlyMap<string, PlayablePhrase> {
  const address = ({ voice, audio, slow }: { voice?: string | undefined; audio: string; slow?: string | undefined }): Voice => ({
    voice,
    audioUrl: file?.audio[audio] ?? '',
    slowUrl: slow === undefined ? null : (file?.audio[slow] ?? null),
  })
  const phrases = z.array(phraseSchema).parse(file?.phrases ?? [])
  return new Map(
    phrases.map((phrase) => [
      phrase.id,
      {
        ...phrase,
        ...address(phrase),
        otherVoices: (phrase.voices ?? []).map(address),
      },
    ]),
  )
}
