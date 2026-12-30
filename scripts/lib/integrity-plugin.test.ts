import { expect, it } from 'vitest'
import { addIntegrity, findWrongHashes, integrityOf } from './integrity-plugin.ts'

const files: Record<string, string> = { 'index.html': '<p>', 'assets/a.js': 'a()' }
const read = (url: string) => {
  if (!(url in files)) throw new Error(`no ${url}`)
  return Buffer.from(files[url] as string)
}
const entries = [{ url: 'index.html', revision: '1' }, { url: 'assets/a.js', revision: null }]
const worker = (list: unknown) => `const x=[{"y":1}.y,[]],m=${JSON.stringify(list)};go(m)`

it('hashes like browsers do', () => {
  // echo -n abc | openssl dgst -sha256 -binary | base64
  expect(integrityOf(Buffer.from('abc'))).toBe('sha256-ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=')
})

it('accepts a worker with the right hash for every file', () => {
  const list = addIntegrity(entries, read)
  expect(list).toEqual(entries.map((entry) => ({ ...entry, integrity: integrityOf(read(entry.url)) })))
  expect(findWrongHashes(worker(list), read)).toEqual([])
})

it('names every file that no phone would accept', () => {
  const [page, script] = addIntegrity(entries, read)
  expect(findWrongHashes(worker([{ ...page, integrity: script!.integrity }, { url: 'assets/a.js', revision: null }]), read)).toEqual([
    'index.html is not the file that was hashed', 'assets/a.js has no hash',
  ])
  expect(() => findWrongHashes(worker([{ url: 'gone.js', integrity: 'sha256-x' }]), read)).toThrow('no gone.js')
})

it('does not accept a worker without a list it can read', () => {
  expect(findWrongHashes('go([])', read)).toEqual(['sw.js has 0 lists of files instead of 1'])
  const list = JSON.stringify(addIntegrity(entries, read))
  expect(findWrongHashes(list + list, read)).toEqual(['sw.js has 2 lists of files instead of 1'])
})
