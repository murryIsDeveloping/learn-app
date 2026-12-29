import { describe, expect, it } from 'vitest'
import { fixtureLesson, fixtureModule, fixtureStep } from '../../tests/helpers/content.ts'
import {
  checkConceptRuns, checkStepCount, findForbiddenMarkup, isGraded, lessonSchema, moduleSchema, stepSchema, visualSchema,
  type StepType, type Visual,
} from './schema.ts'

const TYPES: StepType[] = ['concept', 'explore', 'choice', 'multi', 'swipe', 'blank', 'match', 'order', 'spot', 'scenario', 'simulate']
const accepts = (type: StepType, changes: object) => stepSchema.safeParse({ ...fixtureStep(type), ...changes }).success
const list = <T>(count: number, make: (index: number) => T) => Array.from({ length: count }, (_, i) => make(i))
/** Checks that exactly min to max entries are accepted. */
function expectRange(min: number, max: number, isAccepted: (count: number) => boolean) {
  expect([min - 1, min, max, max + 1].map(isAccepted)).toEqual([false, true, true, false])
}

describe('every step type', () => {
  it.each(TYPES)('%s accepts the fixture and rejects unknown fields', (type) => {
    expect(accepts(type, {})).toBe(true)
    expect(accepts(type, { surprise: 1 })).toBe(false)
    expect(accepts(type, { id: 'Not Kebab' })).toBe(false)
    expect(accepts(type, { visual: { kind: 'hologram' } })).toBe(false)
  })
  it('graded steps need a prompt and an explanation of at most 320 characters', () => {
    for (const type of TYPES.filter((type) => type !== 'concept' && type !== 'explore')) {
      expect(isGraded(fixtureStep(type))).toBe(true)
      expect(accepts(type, { prompt: undefined })).toBe(false)
      expect(accepts(type, { prompt: '  ' })).toBe(false)
      expect(accepts(type, { explanation: 'x'.repeat(320) })).toBe(true)
      expect(accepts(type, { explanation: 'x'.repeat(321) })).toBe(false)
    }
    expect(isGraded(fixtureStep('concept'))).toBe(false)
    expect(isGraded(fixtureStep('explore'))).toBe(false)
  })
  it('rejects an unknown type', () => {
    expect(accepts('choice', { type: 'quiz' })).toBe(false)
  })
})

describe('sizes', () => {
  it('concept body is at most 320 characters', () => {
    expect(accepts('concept', { body: 'x'.repeat(320) })).toBe(true)
    expect(accepts('concept', { body: 'x'.repeat(321) })).toBe(false)
  })
  it('match the spec', () => {
    const icon = '☕'
    expectRange(3, 6, (n) => accepts('explore', { hotspots: list(n, (i) => ({ id: `h${i}`, label: 'L', icon, detail: 'D' })) }))
    expectRange(2, 4, (n) => accepts('choice', { options: list(n, (i) => ({ id: `o${i}`, text: `T${i}`, correct: i === 0 })) }))
    expectRange(3, 6, (n) => accepts('multi', { options: list(n, (i) => ({ id: `o${i}`, text: `T${i}`, correct: i < 2 })) }))
    expectRange(4, 8, (n) => accepts('swipe', { cards: list(n, (i) => ({ id: `c${i}`, text: `T${i}`, side: i ? 'left' : 'right' })) }))
    expectRange(1, 4, (n) => accepts('blank', { distractors: list(n, (i) => `wrong${i}`) }))
    expectRange(3, 5, (n) => accepts('match', { pairs: list(n, (i) => ({ id: `p${i}`, left: `L${i}`, right: `R${i}` })) }))
    expectRange(3, 6, (n) => accepts('order', { items: list(n, (i) => ({ id: `i${i}`, text: `T${i}` })) }))
    expectRange(3, 24, (n) => accepts('spot', { targets: [1], code: list(n, () => 'code') }))
    expectRange(1, 3, (n) => accepts('spot', { targets: list(n, (i) => i + 1), code: list(5, () => 'code') }))
  })
  it('spot lines are at most 60 characters', () => {
    expect(accepts('spot', { code: ['a', 'x'.repeat(60), 'c'] })).toBe(true)
    expect(accepts('spot', { code: ['a', 'x'.repeat(61), 'c'] })).toBe(false)
  })
  it('simulate has 1-3 controls with 2-4 options', () => {
    const control = (id: string, count = 2) => ({ id, label: 'L', options: list(count, (i) => ({ id: `o${i}`, label: 'O' })) })
    const outcomes = [{ when: { c0: 'o0' }, output: 'out', success: true }]
    expectRange(1, 3, (n) => accepts('simulate', { outcomes, controls: list(n, (i) => control(`c${i}`)) }))
    expectRange(2, 4, (n) => accepts('simulate', { outcomes, controls: [control('c0', n)] }))
    expect(accepts('simulate', { outcomes: [{ ...outcomes[0], when: {} }], controls: [control('c0')] })).toBe(false)
  })
})

describe('rules inside a step are part of the schema', () => {
  it.each<[StepType, object, string]>([
    ['choice', { options: [{ id: 'a', text: 'A', correct: false }, { id: 'b', text: 'B', correct: false }] }, 'exactly one'],
    ['choice', { options: [{ id: 'a', text: 'A', correct: true }, { id: 'a', text: 'B', correct: false }] }, 'more than once'],
    ['choice', { options: [{ id: 'a', text: 'A', correct: true }, { id: 'b', text: 'A', correct: false }] }, 'appears more than once'],
    ['blank', { template: 'no gaps' }, 'markers'],
    ['spot', { targets: [99] }, 'does not exist'],
    ['scenario', { start: 'nowhere' }, 'not a node'],
    ['simulate', { outcomes: [{ when: { grind: 'fine' }, output: 'x', success: false }] }, 'cannot be finished'],
    ['simulate', { defaultOutput: undefined }, 'match no outcome'],
    ['match', { pairs: list(3, (i) => ({ id: `p${i}`, left: 'same', right: `R${i}` })) }, 'more than once'],
  ])('%s %#', (type, changes, message) => {
    const result = stepSchema.safeParse({ ...fixtureStep(type), ...changes })
    expect(result.error?.issues.map((issue) => issue.message).join()).toContain(message)
  })
})

describe('visuals', () => {
  const visuals: Visual[] = fixtureLesson('coffee', 'basics-boss').steps
    .concat(fixtureLesson('coffee', 'taste').steps)
    .flatMap((step) => [step.visual, ...(step.type === 'simulate' ? step.outcomes.map((o) => o.visual) : [])])
    .filter((visual) => visual !== undefined)
  it('cover every kind in the fixtures', () => {
    expect(new Set(visuals.map((visual) => visual.kind))).toEqual(new Set(['flow', 'layers', 'compare', 'code', 'terminal', 'bars', 'timeline']))
    for (const visual of visuals) {
      expect(visualSchema.safeParse(visual).success).toBe(true)
      expect(visualSchema.safeParse({ ...visual, extra: 1 }).success).toBe(false)
    }
  })
  it('match the sizes in the spec', () => {
    const ok = (visual: object) => visualSchema.safeParse(visual).success
    const nodes = (n: number) => list(n, (i) => ({ id: `n${i}`, label: 'N', icon: '☕' }))
    expectRange(2, 5, (n) => ok({ kind: 'flow', nodes: nodes(n), edges: [{ from: 'n0', to: n > 1 ? 'n1' : 'n0' }] }))
    expectRange(2, 6, (n) => ok({ kind: 'layers', layers: list(n, () => ({ label: 'L' })) }))
    expectRange(2, 6, (n) => ok({ kind: 'bars', items: list(n, () => ({ label: 'L', value: 1 })) }))
    expectRange(2, 6, (n) => ok({ kind: 'timeline', events: list(n, () => ({ label: 'L', detail: 'D' })) }))
    expect(ok({ kind: 'layers', layers: [{ label: 'A', tone: 'pink' }, { label: 'B' }] })).toBe(false)
    expect(ok({ kind: 'bars', items: [{ label: 'A', value: -1 }, { label: 'B', value: 1 }] })).toBe(false)
    expect(ok({ kind: 'code', language: 'js', lines: ['a'], highlight: [2] })).toBe(false)
    expect(ok({ kind: 'flow', nodes: nodes(2), edges: [{ from: 'n0', to: 'zz' }] })).toBe(false)
  })
})

describe('formatted text', () => {
  it('allows bold, italic, code and comparison signs', () => {
    for (const text of ['**a** *b* `<script>alert(1)</script>`', '1 < 2 and 3 > 2', 'a\nb', 'list[0] (first)']) {
      expect(findForbiddenMarkup(text)).toBeNull()
    }
  })
  it('rejects HTML, links and open code spans', () => {
    expect(findForbiddenMarkup('a <b>b</b>')).toContain('HTML')
    expect(findForbiddenMarkup('<!-- x -->')).toContain('HTML')
    expect(findForbiddenMarkup('[a](https://example.com)')).toContain('link')
    expect(findForbiddenMarkup('a `b')).toContain('never closed')
    expect(accepts('concept', { body: '<img src=x>' })).toBe(false)
  })
  it('is not enforced on program output and code', () => {
    expect(accepts('spot', { code: ['<b>', 'x', 'y'], targets: [1] })).toBe(true)
    expect(accepts('simulate', { defaultOutput: '<b>`bold' })).toBe(true)
  })
})

describe('lessons', () => {
  const lesson = fixtureLesson('coffee', 'taste')
  const ok = (changes: object) => lessonSchema.safeParse({ ...lesson, ...changes }).success
  const question = (i: number) => ({ ...fixtureStep('choice'), id: `q${i}` })
  it('limit title, goal and takeaway', () => {
    expect([ok({ title: 'x'.repeat(40) }), ok({ title: 'x'.repeat(41) })]).toEqual([true, false])
    expect([ok({ goal: 'x'.repeat(120) }), ok({ goal: 'x'.repeat(121) })]).toEqual([true, false])
    expect([ok({ takeaway: 'x'.repeat(200) }), ok({ takeaway: 'x'.repeat(201) })]).toEqual([true, false])
    expect([ok({ minutes: 0 }), ok({ schemaVersion: 2 }), ok({ kind: 'quiz' }), ok({ extra: 1 })]).toEqual([false, false, false, false])
  })
  it('may have a mission', () => {
    const mission = lesson.mission!
    const okMission = (changes: object) => ok({ mission: { ...mission, ...changes } })
    const { caution: _, ...careless } = mission
    expect([ok({ mission: undefined }), ok({ kind: 'boss', steps: list(8, question), mission }), ok({ mission: careless }), ok({ mission: {} })]).toEqual([true, true, true, false])
    for (const [field, max] of Object.entries({ title: 60, brief: 240, done: 200, caution: 200 })) {
      expect([okMission({ [field]: 'x'.repeat(max) }), okMission({ [field]: 'x'.repeat(max + 1) }), okMission({ [field]: '' })], field).toEqual([true, false, false])
    }
    expectRange(2, 6, (n) => okMission({ steps: list(n, () => 'x'.repeat(200)) }))
    expect([okMission({ steps: ['a', 'x'.repeat(201)] }), okMission({ minutes: 0 }), okMission({ brief: '<b>hi</b>' })]).toEqual([false, false, false])
    // What the learner finds may be sensitive, so the app has no place for it.
    expect(okMission({ notes: 'x' })).toBe(false)
  })
  it('have 6-10 steps, bosses 8-12', () => {
    expectRange(6, 10, (n) => ok({ steps: list(n, question) }))
    expectRange(8, 12, (n) => ok({ kind: 'boss', steps: list(n, question) }))
    expect(checkStepCount({ kind: 'lesson', steps: [1, 2] })[0]?.fix).toBe('add 4 or more')
    expect(checkStepCount({ kind: 'boss', steps: list(14, Number) })[0]?.fix).toContain('remove 2 or more')
  })
  it('need unique step ids', () => {
    expect(ok({ steps: list(6, () => question(1)) })).toBe(false)
  })
  it('have no concept cards in a boss', () => {
    const concept = { ...fixtureStep('concept'), id: 'card' }
    expect(ok({ kind: 'boss', steps: [...list(8, question), concept] })).toBe(false)
  })
  it('have at most two concept cards in a row', () => {
    const run = (...types: string[]) => checkConceptRuns(types.map((type) => ({ type }))).map((problem) => problem.path[1])
    expect(run('concept', 'concept', 'choice', 'concept', 'concept')).toEqual([])
    expect(run('concept', 'concept', 'concept', 'concept')).toEqual([2])
    expect(run('choice', 'concept', 'concept', 'concept', 'choice', 'concept', 'concept', 'concept')).toEqual([3, 7])
  })
})

describe('modules', () => {
  const module = fixtureModule('coffee')
  const ok = (changes: object) => moduleSchema.safeParse({ ...module, ...changes }).success
  it('follow the contract', () => {
    expect(ok({})).toBe(true)
    expect([ok({ tagline: 'x'.repeat(60) }), ok({ tagline: 'x'.repeat(61) })]).toEqual([true, false])
    expect([ok({ description: 'x'.repeat(240) }), ok({ description: 'x'.repeat(241) })]).toEqual([true, false])
    expect([ok({ color: 'beige' }), ok({ icon: 'cup' }), ok({ icon: '🧑‍💻' }), ok({ extra: 1 }), ok({ units: [] })]).toEqual([false, false, true, false, false])
  })
  it('may be a side quest', () => {
    const sideQuest = { from: { module: 'a-b', lesson: 'c' }, question: 'What if?' }
    const okQuest = (changes: object) => ok({ sideQuest: { ...sideQuest, ...changes } })
    expect([okQuest({}), okQuest({ question: 'x'.repeat(200) }), okQuest({ question: 'x'.repeat(201) }), okQuest({ question: ' ' })]).toEqual([true, true, false, false])
    expect([okQuest({ from: { module: 'a' } }), okQuest({ from: { module: 'A', lesson: 'c' } }), okQuest({ bookmark: 'k7m2q' })]).toEqual([false, false, false])
    const codes = [[], ['k7m2q'], ['k7m2q', 'abc23'], ['k7m2q', 'k7m2q'], ['K7M2Q'], ['k7m2'], ['k7m2qq']]
    expect(codes.map((bookmarks) => okQuest({ bookmarks }))).toEqual([true, true, true, false, false, false, false])
  })
  it('have https sources', () => {
    const source = (url: string) => ok({ sources: [{ title: 'S', url }] })
    expect([source('https://example.com/a'), source('http://example.com'), source('javascript:alert(1)'), source('example.com')]).toEqual([true, false, false, false])
  })
  it('place each lesson once', () => {
    const unit = module.units[0]!
    expect(ok({ units: [{ ...unit, lessons: ['taste', 'taste'] }] })).toBe(false)
    expect(ok({ units: [{ ...unit, lessons: ['taste', unit.boss] }] })).toBe(false)
    expect(ok({ units: [unit, { ...unit, lessons: ['x'], boss: 'y' }] })).toBe(false)
  })
})
