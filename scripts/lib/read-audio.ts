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

/** From the end of the last page. Opus always counts 48,000 samples a second. */
export function oggSeconds(content: Buffer): number | undefined {
  const page = content.lastIndexOf('OggS')
  if (page < 0 || page + 14 > content.length || !content.includes('OpusHead')) return undefined
  return Number(content.readBigUInt64LE(page + 6)) / 48_000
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
      const seconds = name.endsWith('.ogg') ? oggSeconds(content) : undefined
      folder.files.push({ name, bytes: content.length, isAudio: looksLikeAudio(name, content), ...(seconds !== undefined && { seconds }) })
    } else {
      unexpected.push(`${shownAs}/${name}`)
    }
  }
  return { folder, unexpected }
}
