/** Phrases with the addresses of their recordings, ready to play. */
import { phraseSchema, type Phrase } from './schema.ts'
import { z } from './zod.ts'

export interface PlayablePhrase extends Phrase {
  audioUrl: string
  /** Null when the normal recording is played slower instead. */
  slowUrl: string | null
}

/** What a module's file exports: its phrases, and the address of each audio file by name. */
export interface PhraseFile {
  phrases: unknown
  audio: Readonly<Record<string, string>>
}

/** By module id. */
export type PhraseLoaders = Readonly<Record<string, () => Promise<PhraseFile>>>

export function parsePhrases(file: PhraseFile | undefined): ReadonlyMap<string, PlayablePhrase> {
  const phrases = z.array(phraseSchema).parse(file?.phrases ?? [])
  return new Map(
    phrases.map((phrase) => [
      phrase.id,
      {
        ...phrase,
        audioUrl: file?.audio[phrase.audio] ?? '',
        slowUrl: phrase.slow === undefined ? null : (file?.audio[phrase.slow] ?? null),
      },
    ]),
  )
}
