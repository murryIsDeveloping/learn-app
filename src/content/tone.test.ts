import { describe, expect, it } from 'vitest'
import { moduleSchema, type Module } from './schema.ts'
import { fixtureFiles } from '../../tests/helpers/content.ts'
import { isQuietLesson, isQuietUnit } from './tone.ts'
import { checkTone, validateContent } from './validate.ts'

const coffee = JSON.parse(fixtureFiles()[0]!.module!.text) as Module
const withTone = (module: 'quiet' | undefined, ...units: ('quiet' | undefined)[]): Module =>
  ({ ...coffee, ...(module && { tone: module }), units: coffee.units.map((unit, index) => ({ ...unit, ...(units[index] && { tone: units[index] }) })) })

describe('quiet lessons', () => {
  it('are those of a quiet unit, its boss included', () => {
    const module = withTone(undefined, undefined, 'quiet')
    expect(['taste', 'basics-boss', 'recipes', 'brewing-boss'].map((id) => isQuietLesson(module, id))).toEqual([false, false, true, true])
    expect(module.units.map((unit) => isQuietUnit(module, unit))).toEqual([false, true])
  })
  it('are all of a quiet module', () => {
    const module = withTone('quiet')
    expect(['taste', 'basics-boss', 'brewing-boss'].every((id) => isQuietLesson(module, id))).toBe(true)
    expect(isQuietLesson(module, 'unknown')).toBe(false)
  })
  it('have one valid value, on a module or a unit', () => {
    expect(moduleSchema.safeParse(withTone('quiet')).success).toBe(true)
    expect(moduleSchema.safeParse(withTone(undefined, 'quiet')).success).toBe(true)
    const result = moduleSchema.safeParse({ ...coffee, tone: 'loud' })
    expect(result.error?.issues[0]?.message).toContain('must be "quiet"')
  })
  it('are not marked twice', () => {
    expect(checkTone(withTone('quiet', undefined, 'quiet'))).toMatchObject([{ severity: 'warning', field: 'units[1].tone' }])
    expect(checkTone(withTone(undefined, 'quiet', 'quiet'))).toEqual([])
    expect(checkTone(withTone('quiet'))).toEqual([])
    const files = fixtureFiles()
    files[0]!.module!.text = JSON.stringify(withTone('quiet', 'quiet'))
    expect(validateContent(files).findings).toMatchObject([{ module: 'coffee', file: 'tests/fixtures/content/coffee/module.json', field: 'units[0].tone' }])
  })
})
