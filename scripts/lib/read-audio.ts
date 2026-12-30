import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { AudioFolder } from '../../src/content/validate-speech.ts'

/** Looks at the first bytes, because browsers do too, whatever the name says. */
export function looksLikeAudio(name: string, content: Uint8Array): boolean {
  const start = String.fromCharCode(...content.slice(0, 4))
  if (name.endsWith('.ogg')) return start === 'OggS'
  // A tag, or the 11 bits that start an MPEG frame.
  return start.startsWith('ID3') || (content[0] === 0xff && ((content[1] ?? 0) & 0xe0) === 0xe0)
}

export function readAudioFolder(directory: string, shownAs: string): { folder: AudioFolder; unexpected: string[] } {
  const folder: AudioFolder = { path: shownAs, files: [], hasLicence: false }
  const unexpected: string[] = []
  for (const name of readdirSync(directory).toSorted()) {
    if (name.startsWith('.')) continue
    const path = join(directory, name)
    if (name === 'LICENSE.txt') {
      folder.hasLicence = readFileSync(path, 'utf8').trim() !== ''
    } else if (/\.(?:ogg|mp3)$/.test(name) && statSync(path).isFile()) {
      const content = readFileSync(path)
      folder.files.push({ name, bytes: content.length, isAudio: looksLikeAudio(name, content) })
    } else {
      unexpected.push(`${shownAs}/${name}`)
    }
  }
  return { folder, unexpected }
}
