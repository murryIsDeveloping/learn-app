import { describe, expect, it } from 'vitest'
import {
  checkBlank, checkChoice, checkFlow, checkLineNumbers, checkMatch, checkMulti, checkScenario, checkSimulate, checkSwipe,
  checkUniqueIds, checkUniqueTexts, findCycle, findDuplicates, matchOutcome, reachableIds, settingCombinations, templateMarkers,
  type Problem, type ScenarioShape, type SimulateShape,
} from './step-checks.ts'

const paths = (problems: Problem[]) => problems.map((problem) => problem.path.join('.'))
const options = (...correct: boolean[]) => ({ options: correct.map((value) => ({ correct: value })) })

describe('duplicates', () => {
  it('reports every repeat after the first', () => {
    expect(findDuplicates(['a', 'b', 'a', 'a'])).toEqual([{ value: 'a', index: 2 }, { value: 'a', index: 3 }])
    expect(paths(checkUniqueIds([{ id: 'x' }, { id: 'x' }], 'cards'))).toEqual(['cards.1.id'])
  })
  it('ignores case and spacing in texts', () => {
    expect(paths(checkUniqueTexts([{ text: 'Hot  water' }, { text: ' hot water' }], 'items'))).toEqual(['items.1.text'])
    expect(checkUniqueTexts([{ text: 'hot' }, { text: 'cold' }], 'items')).toEqual([])
  })
})

it('choice needs exactly one correct option', () => {
  expect(checkChoice(options(true, false))).toEqual([])
  expect(checkChoice(options(false, false))[0]?.problem).toContain('found 0')
  expect(checkChoice(options(true, true))[0]?.problem).toContain('found 2')
})

it('multi needs two correct and one wrong', () => {
  expect(checkMulti(options(true, true, false))).toEqual([])
  expect(checkMulti(options(true, false, false))).toHaveLength(1)
  expect(checkMulti(options(true, true, true))).toHaveLength(1)
})

it('swipe needs both sides', () => {
  expect(checkSwipe({ cards: [{ side: 'left' }, { side: 'right' }] })).toEqual([])
  expect(checkSwipe({ cards: [{ side: 'left' }, { side: 'left' }] })).toHaveLength(1)
})

describe('blank', () => {
  const blank = (template: string, answers: string[], distractors = ['z']) => checkBlank({ template, answers, distractors })
  it('reads markers', () => {
    expect(templateMarkers('a {{2}} b {{1}} {{x}} {{ 3 }}')).toEqual([2, 1])
  })
  it('accepts each marker once in any position', () => {
    expect(blank('{{1}} {{2}}', ['a', 'b'])).toEqual([])
    expect(blank('{{2}} {{1}}', ['a', 'b'])).toEqual([])
    expect(blank('{{1}} {{2}}', ['a', 'a'])).toEqual([])
  })
  it.each(['none', '{{1}}', '{{1}} {{1}}', '{{1}} {{3}}', '{{0}} {{1}}', '{{1}} {{2}} {{3}}'])('rejects %j for two answers', (template) => {
    expect(paths(blank(template, ['a', 'b']))).toEqual(['template'])
  })
  it('sorts more than nine markers as numbers', () => {
    const answers = Array.from({ length: 11 }, (_, i) => `w${i}`)
    expect(blank(answers.map((_, i) => `{{${i + 1}}}`).join(' '), answers)).toEqual([])
  })
  it('rejects distractors that are answers or repeats', () => {
    expect(paths(blank('{{1}}', ['Salt'], ['salt ']))).toEqual(['distractors.0'])
    expect(paths(blank('{{1}}', ['a'], ['x', 'X']))).toEqual(['distractors.1'])
    expect(paths(blank('{{1}} {{2}}', ['a', 'b'], ['x', 'b', 'y', 'a']))).toEqual(['distractors.1', 'distractors.3'])
  })
})

it('match needs distinct values on both sides', () => {
  expect(checkMatch({ pairs: [{ left: 'a', right: 'b' }, { left: 'c', right: 'd' }] })).toEqual([])
  expect(paths(checkMatch({ pairs: [{ left: 'a', right: 'b' }, { left: 'c', right: 'B' }] }))).toEqual(['pairs.1.right'])
  expect(paths(checkMatch({ pairs: [{ left: 'a', right: 'b' }, { left: 'b', right: 'd' }] }))).toEqual(['pairs.1.left'])
  expect(paths(checkMatch({ pairs: [{ left: 'a', right: 'b' }, { left: 'c', right: 'd' }, { left: 'd', right: 'a' }] }))).toEqual(['pairs.2.left', 'pairs.2.right'])
  expect(paths(checkMatch({ pairs: [{ left: 'a', right: 'a' }] }))).toEqual(['pairs.0.right'])
})

it('line numbers must point at a line with text', () => {
  const lines = ['one', '  ', 'three']
  expect(checkLineNumbers([1, 3], lines, 'targets')).toEqual([])
  expect(checkLineNumbers([4], lines, 'targets')[0]?.problem).toContain('line 4 does not exist')
  expect(checkLineNumbers([0], lines, 'targets')).toHaveLength(1)
  expect(checkLineNumbers([2], lines, 'targets')[0]?.problem).toContain('blank')
  expect(paths(checkLineNumbers([1, 1], lines, 'highlight'))).toEqual(['highlight.1'])
  expect(paths(checkLineNumbers([3, 2, 1, 9, 3], lines, 'targets'))).toEqual(['targets.1', 'targets.3', 'targets.4'])
})

describe('scenario', () => {
  const node = (id: string, ...next: string[]) => ({ id, choices: next.map((target) => ({ next: target })) })
  const story = (changes: Partial<ScenarioShape> = {}): ScenarioShape => ({
    start: 'a',
    nodes: [node('a', 'b', 'bad'), node('b', 'good', 'bad')],
    endings: [{ id: 'good', success: true }, { id: 'bad', success: false }],
    ...changes,
  })
  const problems = (changes: Partial<ScenarioShape>) => checkScenario(story(changes)).map((p) => p.problem)

  it('accepts a proper story, also when paths join again', () => {
    expect(checkScenario(story())).toEqual([])
    expect(checkScenario(story({ nodes: [node('a', 'b', 'c'), node('b', 'c', 'bad'), node('c', 'good')] }))).toEqual([])
  })
  it('rejects links to nowhere', () => {
    expect(problems({ start: 'x' })).toEqual(['start points to "x", which is not a node'])
    expect(problems({ start: 'good' })).toHaveLength(1)
    expect(problems({ nodes: [node('a', 'x', 'good', 'bad')] })).toEqual(['node "a" leads to "x", which does not exist'])
  })
  it('rejects an id used for a node and an ending', () => {
    expect(problems({ endings: [{ id: 'b', success: true }, { id: 'good', success: true }, { id: 'bad', success: false }] })[0]).toContain('both a node and an ending')
  })
  it('rejects loops and names them', () => {
    expect(problems({ nodes: [node('a', 'b', 'bad'), node('b', 'a', 'good')] })).toEqual(['the story loops: a -> b -> a'])
    expect(problems({ nodes: [node('a', 'a', 'good', 'bad')] })).toEqual(['the story loops: a -> a'])
  })
  it('rejects what cannot be reached', () => {
    expect(problems({ nodes: [node('a', 'good', 'bad'), node('b', 'good')] })).toEqual(['node "b" can never be reached'])
    expect(problems({ nodes: [node('a', 'good')] })).toEqual(['ending "bad" can never be reached'])
  })
  it('needs a success ending', () => {
    expect(problems({ endings: [{ id: 'good', success: false }, { id: 'bad', success: false }] })[0]).toContain('no ending has "success": true')
  })
  it('looks at every node and every choice', () => {
    const at = (changes: Partial<ScenarioShape>) => paths(checkScenario(story(changes)))
    expect(at({ nodes: [node('a', 'b', 'bad', 'x'), node('b', 'y', 'good')] })).toEqual(['nodes.0.choices.2.next', 'nodes.1.choices.0.next'])
    expect(problems({ nodes: [node('a', 'b', 'bad'), node('b', 'good', 'c'), node('c', 'bad', 'good', 'a')] })).toEqual(['the story loops: a -> b -> c -> a'])
    expect(at({ start: 'b', nodes: [node('a', 'good'), node('b', 'good', 'bad'), node('c', 'bad')] })).toEqual(['nodes.0', 'nodes.2'])
    expect(at({ nodes: [node('a', 'good', 'bad')], endings: [{ id: 'lost', success: true }, { id: 'good', success: true }, { id: 'bad', success: false }, { id: 'gone', success: false }] })).toEqual(['endings.0', 'endings.3'])
    expect(at({ endings: [{ id: 'good', success: true }, { id: 'bad', success: false }, { id: 'b', success: false }] })).toEqual(['endings.2.id'])
  })
  it('lists reachable ids', () => {
    expect([...reachableIds(story({ nodes: [node('a', 'good'), node('b', 'bad')] }))].toSorted()).toEqual(['a', 'good'])
  })
})

it('findCycle returns the loop only', () => {
  expect(findCycle(new Map([['a', ['b']], ['b', ['c']], ['c', ['b']]]))).toEqual(['b', 'c', 'b'])
  expect(findCycle(new Map([['a', ['b', 'c']], ['b', ['c']]]))).toBeNull()
  // Not connected to the first entry, and reached through a second link.
  expect(findCycle(new Map([['a', []], ['b', ['a']], ['c', ['a', 'd']], ['d', ['a', 'c']]]))).toEqual(['c', 'd', 'c'])
  expect(findCycle(new Map())).toBeNull()
  // 40 forks that join again have a trillion routes. Each node must be visited once.
  const forks = Array.from({ length: 40 }, (_, i): [string, string[]] => [`n${i}`, [`n${i + 1}`, `n${i + 1}`]])
  expect(findCycle(new Map(forks))).toBeNull()
})

describe('simulate', () => {
  const controls = [
    { id: 'heat', options: [{ id: 'low' }, { id: 'high' }] },
    { id: 'time', options: [{ id: 'short' }, { id: 'long' }] },
  ]
  const when = (settings: Record<string, string>, success = false) => ({ when: settings, success })
  const check = (...outcomes: SimulateShape['outcomes']) => checkSimulate({ controls, outcomes, defaultOutput: 'nothing' })

  it('lists all combinations', () => {
    expect(settingCombinations(controls)).toEqual([
      { heat: 'low', time: 'short' }, { heat: 'low', time: 'long' }, { heat: 'high', time: 'short' }, { heat: 'high', time: 'long' },
    ])
  })
  it('matches the first outcome whose conditions all hold', () => {
    const outcomes = [when({ heat: 'high', time: 'long' }), when({ heat: 'high' })]
    expect(matchOutcome(outcomes, { heat: 'high', time: 'long' })).toBe(0)
    expect(matchOutcome(outcomes, { heat: 'high', time: 'short' })).toBe(1)
    expect(matchOutcome(outcomes, { heat: 'low', time: 'long' })).toBe(-1)
  })
  it('accepts a reachable success', () => {
    expect(check(when({ heat: 'high', time: 'long' }, true), when({ heat: 'high' }))).toEqual([])
  })
  it('needs a default output only when something matches no outcome', () => {
    const complete = [when({ heat: 'high' }, true), when({ heat: 'low' })]
    expect(checkSimulate({ controls, outcomes: complete })).toEqual([])
    expect(paths(checkSimulate({ controls, outcomes: complete.slice(0, 1) }))).toEqual(['defaultOutput'])
    // Empty is a different mistake, which the schema reports.
    expect(checkSimulate({ controls, outcomes: complete.slice(0, 1), defaultOutput: '' })).toEqual([])
  })
  it('rejects unknown controls and options', () => {
    expect(paths(check(when({ wind: 'high' }, true)))).toEqual(['outcomes.0.when.wind'])
    expect(paths(check(when({ heat: 'medium' }, true)))).toEqual(['outcomes.0.when.heat'])
  })
  it('looks at every outcome and every condition', () => {
    const good = when({ heat: 'high' }, true)
    expect(paths(check(good, when({ heat: 'low', wind: 'high' }), when({ time: 'long', heat: 'medium' })))).toEqual(['outcomes.1.when.wind', 'outcomes.2.when.heat'])
    expect(check(when({ heat: 'low' }), good)).toEqual([])
  })
  it('rejects a success hidden behind an earlier outcome', () => {
    expect(paths(check(when({ heat: 'high' }), when({ heat: 'high', time: 'long' }, true)))).toEqual(['outcomes.1', 'outcomes'])
  })
  it('sees when two partial outcomes together hide a third', () => {
    expect(paths(check(when({ heat: 'low' }, true), when({ heat: 'high' }), when({ time: 'long' })))).toEqual(['outcomes.2'])
  })
  it('needs a success', () => {
    expect(paths(check(when({ heat: 'high' })))).toEqual(['outcomes'])
  })
})

it('flow edges connect two existing nodes', () => {
  const nodes = [{ id: 'a' }, { id: 'b' }]
  expect(checkFlow({ nodes, edges: [{ from: 'a', to: 'b' }] })).toEqual([])
  expect(paths(checkFlow({ nodes, edges: [{ from: 'x', to: 'y' }] }))).toEqual(['edges.0.from', 'edges.0.to'])
  expect(paths(checkFlow({ nodes, edges: [{ from: 'a', to: 'a' }] }))).toEqual(['edges.0'])
  expect(paths(checkFlow({ nodes, edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'z' }, { from: 'b', to: 'b' }] }))).toEqual(['edges.1.to', 'edges.2'])
  expect(paths(checkFlow({ nodes: [{ id: 'a' }, { id: 'a' }], edges: [] }))).toEqual(['nodes.1.id'])
})
