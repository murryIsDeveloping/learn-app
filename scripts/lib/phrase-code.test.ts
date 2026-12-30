import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { Phrase } from '../../src/content/schema.ts'
import { fixtureModule } from '../../tests/helpers/content.ts'
import { renderIndex } from './content-plugin.ts'
import { renderPhrases } from './phrase-code.ts'
import { looksLikeAudio } from './read-audio.ts'
import { readContent } from './read-content.ts'

const phrase = (id: string, slow?: string): Phrase => ({ id, lang: 'es-ES', text: 'T', say: 'S', meaning: 'M', use: 'say', audio: `${id}.ogg`, ...(slow && { slow }) })

it('keeps phrases out of the index and loads them with the lessons', () => {
  const speaking = { ...fixtureModule('tea'), phrases: [phrase('hi')], audioCredit: 'Me' }
  const code = renderIndex({ entries: [{ module: { ...fixtureModule('coffee'), audioCredit: 'No phrases yet' }, lessons: {} }, { module: speaking, lessons: {} }], files: new Map(), worlds: [] })
  expect(code).not.toContain('hi.ogg')
  expect(code).toContain('"audioCredit":"Me"')
  expect(code).toMatch(/export const phraseLoaders = \{\n {2}"tea": \(\) => import\("virtual:lessons\/tea"\),\n\}$/)
  expect(speaking.phrases).toHaveLength(1)
})

it('gives each recording an address, and shared ones only once', () => {
  expect(renderPhrases(undefined, '/c')).toBe('')
  const code = renderPhrases([{ ...phrase('hi', 'slow.ogg'), voices: [{ audio: 'hi-2.ogg' }] }, { ...phrase('bye'), audio: 'hi.ogg' }], 'C:\\c\\audio')
  expect(code.split('\n').filter((line) => !line.startsWith('export const phrases'))).toEqual([
    'import audio0 from "C:/c/audio/hi.ogg?url"', 'import audio1 from "C:/c/audio/slow.ogg?url"', 'import audio2 from "C:/c/audio/hi-2.ogg?url"',
    'export const audio = {', '  "hi.ogg": audio0,', '  "slow.ogg": audio1,', '  "hi-2.ogg": audio2,', '}',
  ])
})

it('knows audio by its first bytes', () => {
  const bytes = (text: string) => Buffer.from(text, 'latin1')
  expect(looksLikeAudio('a.ogg', bytes('OggS\0'))).toBe(true)
  expect(looksLikeAudio('a.ogg', bytes('RIFF'))).toBe(false)
  expect(looksLikeAudio('a.ogg', bytes('ID3\x04'))).toBe(false)
  expect(looksLikeAudio('a.mp3', bytes('ID3\x04'))).toBe(true)
  expect(looksLikeAudio('a.mp3', bytes('\xff\xfb'))).toBe(true)
  expect(looksLikeAudio('a.mp3', bytes('\xff\x1b'))).toBe(false)
  expect(looksLikeAudio('a.mp3', bytes('\xff\xd8'))).toBe(false)
  expect(looksLikeAudio('a.mp3', bytes('OggS'))).toBe(false)
  expect(looksLikeAudio('a.mp3', bytes(''))).toBe(false)
})

it('reads the audio folder of a module', () => {
  const root = mkdtempSync(join(tmpdir(), 'audio-'))
  try {
    const audio = join(root, 'talk', 'audio')
    mkdirSync(audio, { recursive: true })
    for (const [name, text] of [['b.ogg', 'OggS1'], ['a.mp3', 'nope'], ['notes.docx', 'x'], ['.hidden', 'x'], ['LICENSE.txt', ' \n']]) writeFileSync(join(audio, name as string), text as string)
    const read = () => readContent(root)[0]
    expect(read()?.audio?.files).toEqual([{ name: 'a.mp3', bytes: 4, isAudio: false }, { name: 'b.ogg', bytes: 5, isAudio: true }])
    expect(read()?.audio?.hasLicence).toBe(false)
    expect(read()?.unexpected).toEqual([expect.stringMatching(/talk\/audio\/notes\.docx$/)])
    writeFileSync(join(audio, 'LICENSE.txt'), 'Mine')
    expect(read()?.audio?.hasLicence).toBe(true)
  } finally {
    rmSync(root, { recursive: true })
  }
})
