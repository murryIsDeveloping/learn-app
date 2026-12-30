import { expect, it } from 'vitest'
import type { ContentReport } from '../src/content/validate.ts'
import type { Module, World } from '../src/content/schema.ts'
import { nameWithWorld } from './validate-content.ts'

const report = (worlds: Partial<World>[]) => ({
  modules: new Map([['tea', { module: { world: 'garden' } as Module, lessons: [] }], ['coffee', { module: {} as Module, lessons: [] }]]),
  worlds: worlds as World[],
}) as unknown as Pick<ContentReport, 'modules' | 'worlds'>

it('tells the world of a module, and when nobody chose it', () => {
  const both = report([{ id: 'garden' }, { id: 'main', default: true }])
  expect(nameWithWorld('tea', both)).toBe('tea [garden]')
  expect(nameWithWorld('coffee', both)).toBe('coffee [main, by default]')
})
it('still names a module when it or the worlds are broken', () => {
  expect(nameWithWorld('gone', report([]))).toBe('gone')
  expect(nameWithWorld('coffee', report([]))).toBe('coffee [no world, by default]')
})
