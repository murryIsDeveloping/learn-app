/** One file to keep for use without a connection. */
export interface OfflineFile {
  url: string
  /** What it is stored under. Another one than before means that the file changed. */
  cacheKey: string
  /** The address stays the same when the file changes, so the browser's own cache may be out of date. */
  isFixedName: boolean
  /** The hash of the right content, as in `fetch`. */
  integrity: string
}

/** What is needed of a browser cache. */
export interface OfflineStore {
  match(key: string): Promise<Response | undefined>
  put(key: string, response: Response): Promise<void>
}

/** As many as browsers open to one server without HTTP/2. */
export const PARALLEL = 6

type Load = (url: string, options: RequestInit) => Promise<Response>

export async function isIntact(stored: Response, integrity: string): Promise<boolean> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await stored.arrayBuffer()))
  return integrity === `sha256-${btoa(String.fromCharCode(...hash))}`
}

/** Null when the right file did not arrive. The browser refuses one that does not match the hash. */
async function fetchFile({ url, isFixedName, integrity }: OfflineFile, load: Load): Promise<Response | null> {
  // The browser may remember for minutes that a new file did not exist yet. So the second time it has to ask.
  for (const cache of isFixedName ? (['reload'] as const) : (['default', 'reload'] as const)) {
    try {
      const response = await load(url, { cache, integrity, credentials: 'same-origin' })
      if (response.status === 200 && !response.redirected) return response
    } catch {
      // No connection, or the wrong content.
    }
  }
  return null
}

/**
 * Fetches everything the cache does not have yet, several at a time. What fails is left out: Workbox
 * checks afterwards, tries those again and only then calls the copy complete.
 *
 * Workbox takes any stored file for the right one. So wrong content from an earlier attempt is replaced
 * here, and if that does not work this fails, which keeps the old version running.
 */
export async function downloadMissing(files: readonly OfflineFile[], cache: OfflineStore, load: Load): Promise<void> {
  const queue = [...files]
  const wrong: string[] = []
  const work = async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      const stored = await cache.match(file.cacheKey)
      if (stored && (await isIntact(stored, file.integrity))) continue
      const response = await fetchFile(file, load)
      const isSaved = response !== null && (await cache.put(file.cacheKey, response).then(() => true, () => false))
      if (stored && !isSaved) wrong.push(file.url)
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, work))
  if (wrong.length > 0) throw new Error(`Stored with the wrong content: ${wrong.join(', ')}`)
}
