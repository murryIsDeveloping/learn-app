import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { downloadMissing, isIntact, PARALLEL, type OfflineFile, type OfflineStore } from './download.ts'

const RIGHT = 'x'
const HASH = `sha256-${createHash('sha256').update(RIGHT).digest('base64')}`
const file = (name: string, isFixedName = false): OfflineFile => ({ url: `/${name}`, cacheKey: `key-${name}`, isFixedName, integrity: HASH })

function fakeCache(...known: string[]) {
  const stored = new Map<string, string>(known.map((key) => [key, RIGHT]))
  const cache: OfflineStore = {
    match: async (key: string) => (stored.has(key) ? new Response(stored.get(key)) : undefined),
    put: async (key: string, response: Response) => void stored.set(key, await response.text()),
  }
  return { cache, stored }
}

it('stores what is missing under its key and fetches nothing twice', async () => {
  const { cache, stored } = fakeCache('key-b')
  const loaded: [string, string | undefined][] = []
  await downloadMissing([file('a'), file('b'), file('c', true)], cache, async (url, options) => {
    loaded.push([url, options.cache])
    return new Response(`text of ${url}`)
  })
  // Only a file with a fixed name can be out of date in the browser's own cache.
  expect(loaded).toEqual([['/a', 'default'], ['/c', 'reload']])
  expect(Object.fromEntries(stored)).toEqual({ 'key-a': 'text of /a', 'key-b': RIGHT, 'key-c': 'text of /c' })
})

it('goes on with a half-finished download, still several at a time', async () => {
  const saved = Array.from({ length: PARALLEL * 2 }, (_, n) => file(`saved-${n}`))
  const missing = Array.from({ length: PARALLEL * 2 }, (_, n) => file(`missing-${n}`))
  const { cache, stored } = fakeCache(...saved.map(({ cacheKey }) => cacheKey))
  let open = 0
  let most = 0
  await downloadMissing([...saved, ...missing], cache, async () => {
    most = Math.max(most, ++open)
    await new Promise((resolve) => setTimeout(resolve, 1))
    open--
    return new Response('x')
  })
  expect(missing.every(({ cacheKey }) => stored.has(cacheKey))).toBe(true)
  expect(most).toBe(PARALLEL)
})

it('leaves out what fails and goes on with the rest', async () => {
  const { cache, stored } = fakeCache()
  const asked: string[] = []
  const answers: Record<string, () => Response> = {
    '/lost': () => { throw new TypeError('offline') },
    '/gone': () => new Response('not found', { status: 404 }),
    '/part': () => new Response('half', { status: 206 }),
    '/moved': () => Object.defineProperty(new Response('login page'), 'redirected', { value: true }),
    '/fine': () => new Response('fine'),
  }
  await downloadMissing(['lost', 'gone', 'part', 'moved', 'fine'].map((name) => file(name)), cache, async (url, { cache: mode }) => {
    asked.push(`${url} ${mode}`)
    return answers[url]!()
  })
  expect([...stored.keys()]).toEqual(['key-fine'])
  // Asked once more, past the browser's own cache.
  for (const name of ['lost', 'gone', 'part', 'moved']) expect(asked.filter((entry) => entry.startsWith(`/${name}`))).toEqual([`/${name} default`, `/${name} reload`])
  expect(asked.filter((entry) => entry.startsWith('/fine'))).toEqual(['/fine default'])
})

it('takes a file that was there only the second time', async () => {
  const { cache, stored } = fakeCache()
  await downloadMissing([file('a')], cache, async (_, { cache: mode }) => new Response(RIGHT, { status: mode === 'reload' ? 200 : 404 }))
  expect([...stored.keys()]).toEqual(['key-a'])
})

it('has the browser refuse the wrong content', async () => {
  const seen: unknown[] = []
  await downloadMissing([file('a', true)], fakeCache().cache, async (_, options) => {
    seen.push(options)
    throw new TypeError('integrity')
  })
  expect(seen).toEqual([{ cache: 'reload', integrity: HASH, credentials: 'same-origin' }])
})

it('replaces wrong content from an earlier attempt', async () => {
  const { cache, stored } = fakeCache('key-a')
  stored.set('key-b', 'stale')
  const loaded: string[] = []
  await downloadMissing([file('a'), file('b')], cache, async (url) => {
    loaded.push(url)
    return new Response(RIGHT)
  })
  expect(loaded).toEqual(['/b'])
  expect(stored.get('key-b')).toBe(RIGHT)
})

it('fails when wrong content cannot be replaced, after it tried the rest', async () => {
  const { cache, stored } = fakeCache()
  stored.set('key-a', 'stale').set('key-b', 'stale')
  const full: OfflineStore = { ...cache, put: async (key, response) => (key === 'key-b' ? Promise.reject(new Error('full')) : cache.put(key, response)) }
  const load = async (url: string) => new Response(RIGHT, { status: url === '/a' ? 404 : 200 })
  await expect(downloadMissing([file('a'), file('b'), file('c')], full, load)).rejects.toThrow(/content: (\/a, \/b|\/b, \/a)$/)
  expect(stored.get('key-c')).toBe(RIGHT)
  // Only missing is not wrong: Workbox still tries that one.
  await downloadMissing([file('d')], full, async () => new Response('', { status: 404 }))
  stored.set('key-b', RIGHT)
  await expect(downloadMissing([file('a'), file('b')], full, load)).rejects.toThrow(/content: \/a$/)
})

it('compares content with its hash', async () => {
  expect(await isIntact(new Response(RIGHT), HASH)).toBe(true)
  expect(await isIntact(new Response('y'), HASH)).toBe(false)
  expect(await isIntact(new Response(''), HASH)).toBe(false)
})

it('works on several at a time, but not on all', async () => {
  const { cache, stored } = fakeCache()
  const files = Array.from({ length: 20 }, (_, n) => file(`${n}`))
  let open = 0
  let most = 0
  await downloadMissing(files, cache, async () => {
    most = Math.max(most, ++open)
    await new Promise((resolve) => setTimeout(resolve, 1))
    open--
    return new Response('x')
  })
  expect(most).toBe(PARALLEL)
  expect(stored.size).toBe(20)
})
