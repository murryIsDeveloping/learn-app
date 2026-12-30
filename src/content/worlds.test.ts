import { describe, expect, it } from 'vitest'
import { fixtureFiles, fixtureModule } from '../../tests/helpers/content.ts'
import { readWorlds } from '../../scripts/lib/read-content.ts'
import type { World } from './schema.ts'
import { validateContent, type ContentFile } from './validate.ts'
import { groupByWorld } from './worlds.ts'

const world = (id: string, order: number, more: Partial<World> = {}): World => ({ schemaVersion: 1, id, title: `World ${id}`, order, scene: 'lights', ...more })
const file = (name: string, content: object): ContentFile => ({ path: `content/worlds/${name}.json`, name, text: JSON.stringify(content) })
const MAIN = file('main', world('main', 1, { default: true }))
const GARDEN = file('garden', world('garden', 2))

/** Findings for the fixtures after changing module.json files. */
function check(worlds: readonly ContentFile[], changes: Record<string, object> = {}) {
  const files = fixtureFiles()
  for (const [folder, change] of Object.entries(changes)) {
    const module = files.find((entry) => entry.folder === folder)!.module!
    module.text = JSON.stringify({ ...JSON.parse(module.text), ...change })
  }
  return validateContent(files, worlds).findings.map((finding) => `${finding.severity} ${finding.file.split('/').slice(-2).join('/')} ${finding.field}: ${finding.problem} | ${finding.fix}`)
}

it('groups modules by world, in order', () => {
  const [coffee, tea, espresso] = [fixtureModule('coffee'), { ...fixtureModule('tea'), world: 'garden' }, { ...fixtureModule('espresso'), world: 'main' }]
  const worlds = [world('garden', 5), world('empty', 5), world('main', 1, { default: true })]
  expect(groupByWorld(worlds, [coffee, tea, espresso]).map((entry) => [entry.world.id, entry.modules.map(({ id }) => id)])).toEqual([
    ['main', ['coffee', 'espresso']], ['empty', []], ['garden', ['tea']],
  ])
})

it('the real worlds are valid, and the first one stays', () => {
  const real = readWorlds()
  expect(check(real)).toEqual([])
  // Progress from before there were worlds is saved under this id.
  expect(validateContent([], real).worlds.find((entry) => entry.default)?.id).toBe('security')
})

describe('validation', () => {
  it('accepts modules in several worlds', () => {
    expect(check([MAIN, GARDEN], { tea: { world: 'garden', prerequisites: [] } })).toEqual([])
    expect(validateContent(fixtureFiles(), [MAIN, GARDEN]).worlds.map(({ id }) => id)).toEqual(['main', 'garden'])
  })
  it('wants exactly one default', () => {
    expect(check([GARDEN])).toEqual(['error worlds/garden.json default: no world is the default | set "default": true in one world. Modules without a "world" belong to it'])
    expect(check([])).toEqual([expect.stringContaining('no world is the default')])
    expect(check([MAIN, file('garden', world('garden', 2, { default: true }))])).toEqual([expect.stringContaining('error worlds/garden.json default: is true, but world "main" is the default already')])
  })
  it('names what is wrong in a world file, without follow-up errors', () => {
    expect(check([file('main', { ...world('main', 1), default: true, scene: 'disco' })])[0]).toContain('worlds/main.json scene:')
    expect(check([file('main', { ...world('main', 1), scene: 'disco' })])).toHaveLength(1)
    expect(check([file('constructor', world('constructor', 1, { default: true }))])).toEqual([expect.stringContaining('has a meaning in JavaScript')])
    expect(check([file('other', world('main', 1, { default: true }))])).toEqual([expect.stringContaining('id: is "main", but the filename is "other"')])
  })
  it('refuses a world that does not exist', () => {
    expect(check([MAIN, GARDEN], { tea: { world: 'gardn' } })).toEqual(['error tea/module.json world: there is no world "gardn" | use one of these: main, garden'])
  })
  it('keeps what builds on each other in one world', () => {
    const sideQuest = { from: { module: 'coffee', lesson: 'taste' }, question: 'Q' }
    expect(check([MAIN, GARDEN], { tea: { world: 'garden', prerequisites: ['coffee', 'gone'], sideQuest } }).filter((text) => text.includes('in the world'))).toEqual([
      'error tea/module.json prerequisites[0]: module "coffee" is in the world "main", but this one is in "garden" | remove it. A world has to work on its own',
      'error tea/module.json sideQuest.from.module: module "coffee" is in the world "main", but this one is in "garden" | set "world": "main". A side quest belongs where it grew',
    ])
  })
  it('checks nothing about worlds for a tool that gives none', () => {
    const files = fixtureFiles()
    files[2]!.module!.text = files[2]!.module!.text.replace('{', '{"world":"gone",')
    expect(validateContent(files).findings).toEqual([])
  })
})
