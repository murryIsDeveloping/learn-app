/**
 * Gives every file in the offline copy a sha256 hash. GitHub's servers may still send an old index.html
 * next to a new sw.js. Browsers refuse a file that does not match, so the old version keeps working
 * and the update is tried again later.
 *
 * A wrong hash would block every update for good. So this looks at the finished files, and the build
 * fails when the finished sw.js does not match them.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'
import type { VitePluginPWAAPI } from 'vite-plugin-pwa'

type ReadFile = (url: string) => Uint8Array

export const integrityOf = (content: Uint8Array): string => `sha256-${createHash('sha256').update(content).digest('base64')}`

export const addIntegrity = <T extends { url: string }>(entries: readonly T[], read: ReadFile) =>
  entries.map((entry) => ({ ...entry, integrity: integrityOf(read(entry.url)) }))

/** What is wrong with the list of files in a finished service worker. */
export function findWrongHashes(worker: string, read: ReadFile): string[] {
  const lists = worker.match(/\[\{"[^\]]*\}\]/g) ?? []
  if (lists.length !== 1) return [`sw.js has ${lists.length} lists of files instead of 1`]
  const entries = JSON.parse(lists[0] as string) as { url: string; integrity?: string }[]
  return entries.flatMap(({ url, integrity }) => {
    if (!integrity) return [`${url} has no hash`]
    return integrity === integrityOf(read(url)) ? [] : [`${url} is not the file that was hashed`]
  })
}

export function integrityPlugin() {
  let config: ResolvedConfig
  const read: ReadFile = (url) => readFileSync(resolve(config.root, config.build.outDir, url))
  return {
    /** For `injectManifest.manifestTransforms`, which runs when all files are written. */
    transform: async <T extends { url: string }>(entries: T[]) => ({ manifest: addIntegrity(entries, read) }),
    plugins: [
      {
        name: 'learn-app:integrity',
        apply: 'build',
        configResolved(resolved) {
          config = resolved
        },
        closeBundle: {
          order: 'pre',
          sequential: true,
          handler() {
            // These are added after our transform. The file patterns already cover them.
            const pwa = config.plugins.find(({ name }) => name === 'vite-plugin-pwa')?.api as VitePluginPWAAPI | undefined
            pwa?.extendManifestEntries(() => [])
          },
        },
      },
      {
        name: 'learn-app:integrity-check',
        apply: 'build',
        closeBundle: {
          order: 'post',
          sequential: true,
          handler() {
            const wrong = findWrongHashes(readFileSync(resolve(config.root, config.build.outDir, 'sw.js'), 'utf8'), read)
            if (wrong.length > 0) throw new Error(`No phone could install this version:\n${wrong.join('\n')}`)
          },
        },
      },
    ] satisfies Plugin[],
  }
}
