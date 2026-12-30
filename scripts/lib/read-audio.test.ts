import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { readAudioFolder } from './read-audio.ts'

let folder: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'audio-'))
})
afterEach(() => rmSync(folder, { recursive: true }))

it('takes only files that end like audio, and names the others', () => {
  for (const name of ['tea.ogg', 'tea.mp3', 'tea.mp3.bak', 'teaogg', '.hidden']) writeFileSync(join(folder, name), 'OggS')
  const { folder: found, unexpected } = readAudioFolder(folder, 'audio')
  expect(found.files.map(({ name }) => name)).toEqual(['tea.mp3', 'tea.ogg'])
  expect(unexpected).toEqual(['audio/tea.mp3.bak', 'audio/teaogg'])
})
