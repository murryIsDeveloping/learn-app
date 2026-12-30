import { describe, expect, it } from 'vitest'
import { fixtureFiles, fixtureLesson } from '../../tests/helpers/content.ts'
import type { Lesson } from './schema.ts'
import {
  checkCanFail, checkLengthTells, checkMission, checkPositionReferences, checkTextLengths, checkVariety, countVisuals,
  findAnswerPlace, findPositionReference, lengthTell, validateContent, type ModuleFiles,
} from './validate.ts'

type Json = Record<string, any>
const COFFEE = 'tests/fixtures/content/coffee'

/** Validates the fixtures after changing one file. */
function withFile(name: string, change: (json: Json) => void) {
  const files = fixtureFiles()
  const coffee = files[0]!
  const file = name === 'module' ? coffee.module! : coffee.lessons.find((lesson) => lesson.name === name)!
  const json = JSON.parse(file.text) as Json
  change(json)
  file.text = JSON.stringify(json)
  return validateContent(files).findings
}
function withFiles(change: (coffee: ModuleFiles) => void) {
  const files = fixtureFiles()
  change(files[0]!)
  return validateContent(files).findings
}

it('accepts the fixtures without any finding', () => {
  const report = validateContent(fixtureFiles())
  expect(report.findings).toEqual([])
  expect([...report.modules.keys()]).toEqual(['coffee', 'espresso', 'tea'])
  expect(report.modules.get('coffee')?.lessons.size).toBe(5)
})

describe('messages say where, what and how to fix it', () => {
  it('for a problem inside a step', () => {
    expect(withFile('taste', (lesson) => { lesson['steps'][1].explanation = 'x'.repeat(330) })).toEqual([{
      severity: 'error', module: 'coffee', file: `${COFFEE}/lessons/taste.json`, step: 'step "s2" (choice)', field: 'explanation',
      problem: 'is 330 characters long, must be at most 320', fix: 'cut at least 10 characters',
    }])
  })
  it('for the common mistakes', () => {
    const first = (change: (lesson: Json) => void) => {
      const { step, field, problem, fix } = withFile('taste', change)[0]!
      return `${step ?? ''}|${field ?? ''}|${problem}|${fix}`
    }
    expect(first((l) => { l['steps'][1].opts = [] })).toBe('step "s2" (choice)||unknown field "opts"|remove it, or check the spelling against docs/PRODUCT_SPEC.md section 4')
    expect(first((l) => { delete l['steps'][1].prompt })).toBe('step "s2" (choice)|prompt|is missing|add it, it must be of type string')
    expect(first((l) => { l['steps'][1].options[0].correct = 'yes' })).toBe('step "s2" (choice)|options[0].correct|must be of type boolean, found a string|change it to type boolean')
    expect(first((l) => { l['steps'][1].type = 'quiz' })).toContain('step "s2" (quiz)|type|"quiz" is not a known type|')
    expect(first((l) => { delete l['steps'][1].id })).toContain('step number 2 (choice)|id|is missing')
    expect(first((l) => { l['kind'] = 'exam' })).toBe('|kind|has the value "exam"|use "lesson" or "boss"')
    expect(first((l) => { l['steps'][1].options.pop(); l['steps'][1].options.pop() })).toBe('step "s2" (choice)|options|has 1 entry, must have at least 2|add 1 more')
    expect(first((l) => { l['steps'][5].template = 'no gaps' })).toContain('step "s6" (blank)|template|the template has markers [] but 2 answer(s) need [1, 2]|use {{1}}')
    expect(first((l) => { l['steps'].pop() })).toBe('|steps|a lesson needs 6 to 10 steps, found 5|add 1 or more')
  })
  it('for broken JSON', () => {
    const [finding] = withFiles((coffee) => { coffee.lessons[0]!.text = '{ "a": 1, }' })
    expect(finding?.problem).toContain('is not valid JSON')
    expect(finding?.fix).toContain('trailing commas')
  })
})

describe('files and ids', () => {
  it('must match', () => {
    expect(withFile('module', (m) => { m['id'] = 'cocoa' })).toMatchObject([{ field: 'id', problem: 'is "cocoa", but the folder is "coffee"' }])
    expect(withFile('taste', (l) => { l['id'] = 'tasty' })).toMatchObject([{ file: `${COFFEE}/lessons/taste.json`, problem: 'is "tasty", but the filename is "taste"' }])
  })
  it('reports missing and unused lessons', () => {
    expect(withFiles((coffee) => { coffee.lessons = coffee.lessons.filter((file) => file.name !== 'tools') })).toMatchObject([
      { severity: 'error', field: 'units[0].lessons[1]', problem: 'lists "tools", but there is no lessons/tools.json' },
    ])
    expect(withFiles((coffee) => { coffee.lessons = coffee.lessons.filter((file) => file.name !== 'brewing-boss') })).toMatchObject([{ field: 'units[1].boss' }])
    expect(withFile('module', (m) => { m['units'][0].lessons = ['taste'] })).toMatchObject([
      { severity: 'error', file: `${COFFEE}/lessons/tools.json`, problem: 'is not used by any unit' },
    ])
  })
  it('does not call a listed lesson missing because it is invalid', () => {
    const findings = withFile('taste', (l) => { l['title'] = '' })
    expect(findings).toHaveLength(1)
    expect(findings[0]?.field).toBe('title')
  })
  it('needs the kind that the unit gives a lesson', () => {
    expect(withFile('basics-boss', (l) => { l['kind'] = 'lesson' })).toMatchObject([{ field: 'kind', problem: 'is "lesson", but module.json uses this lesson as a boss' }])
    expect(withFile('module', (m) => { m['units'][1] = { ...m['units'][1], lessons: ['brewing-boss'], boss: 'recipes' } }).map((f) => f.field)).toEqual(['kind', 'kind'])
  })
  it('reports a missing module.json and stray files', () => {
    expect(withFiles((coffee) => { coffee.module = null })).toContainEqual(expect.objectContaining({ file: `${COFFEE}/module.json`, problem: 'does not exist' }))
    expect(withFiles((coffee) => { coffee.unexpected = ['x/notes.md'] })).toMatchObject([{ severity: 'error', file: 'x/notes.md' }])
  })
})

describe('across modules', () => {
  it('needs existing prerequisites', () => {
    expect(withFile('module', (m) => { m['prerequisites'] = ['cocoa'] })).toMatchObject([{ severity: 'error', field: 'prerequisites[0]', problem: 'there is no module "cocoa"' }])
    expect(withFile('module', (m) => { m['prerequisites'] = ['coffee'] })).toMatchObject([{ problem: 'the module lists itself' }])
  })
  it('accepts a prerequisite that has errors of its own', () => {
    const findings = withFiles((coffee) => { coffee.module = null })
    expect(findings.filter((finding) => finding.module === 'tea')).toEqual([])
  })
  it('rejects circles', () => {
    expect(withFile('module', (m) => { m['prerequisites'] = ['tea'] })).toMatchObject([{ severity: 'error', problem: 'modules recommend each other in a circle: coffee -> tea -> coffee' }])
  })
  describe('for side quests', () => {
    const grow = (changes: Record<string, object>, omit: string[] = []) => {
      const files = fixtureFiles().filter((entry) => !omit.includes(entry.folder))
      for (const [folder, sideQuest] of Object.entries(changes)) {
        const file = files.find((entry) => entry.folder === folder)!.module!
        file.text = JSON.stringify({ ...JSON.parse(file.text), prerequisites: [], sideQuest })
      }
      return validateContent(files).findings
    }
    const from = (module: string, lesson: string, more = {}) => ({ from: { module, lesson }, question: 'Q', ...more })
    it('accept lessons, bosses and other side quests', () => {
      expect(grow({ espresso: from('coffee', 'basics-boss'), tea: from('espresso', 'grind') })).toEqual([])
    })
    it('need a lesson that exists', () => {
      expect(grow({ espresso: from('cocoa', 'a') })).toMatchObject([{ severity: 'error', module: 'espresso', field: 'sideQuest.from.module', problem: 'there is no module "cocoa"' }])
      expect(grow({ espresso: from('coffee', 'nope') })).toMatchObject([{ severity: 'error', field: 'sideQuest.from.lesson', fix: expect.stringContaining('taste') }])
    })
    it('do not blame a side quest for errors in the lesson it grows from', () => {
      const files = fixtureFiles()
      const coffee = files.find((entry) => entry.folder === 'coffee')!
      coffee.module!.text = '{'
      coffee.lessons.find((lesson) => lesson.name === 'taste')!.text = '{'
      expect(validateContent(files).findings.filter((finding) => finding.module === 'espresso')).toEqual([])
    })
    it('may not grow in a circle, and only the circle is blamed', () => {
      expect(grow({ espresso: from('espresso', 'grind') })).toMatchObject([{ problem: 'side quests grow from each other in a circle: espresso -> espresso' }])
      const circle = grow({ espresso: from('tea', 'steeping'), tea: from('espresso', 'grind'), coffee: from('tea', 'steeping') })
      expect(circle).toMatchObject([
        { module: 'espresso', field: 'sideQuest.from', problem: expect.stringContaining('espresso -> tea -> espresso') },
        { module: 'tea', problem: expect.stringContaining('tea -> espresso -> tea') },
      ])
    })
  })
  it('finds a circle of three side quests', () => {
    const files = fixtureFiles()
    const next: Record<string, [string, string]> = { coffee: ['espresso', 'grind'], espresso: ['tea', 'steeping'], tea: ['coffee', 'taste'] }
    for (const file of files) {
      const [module, lesson] = next[file.folder]!
      file.module!.text = JSON.stringify({ ...JSON.parse(file.module!.text), prerequisites: [], sideQuest: { from: { module, lesson }, question: 'Q' } })
    }
    expect(validateContent(files).findings.map(({ module, problem }) => [module, problem.split(': ')[1]])).toEqual([
      ['coffee', 'coffee -> espresso -> tea -> coffee'], ['espresso', 'espresso -> tea -> coffee -> espresso'], ['tea', 'tea -> coffee -> espresso -> tea'],
    ])
  })
  it('warns about one category in two spellings', () => {
    const category = (name: string) => withFile('module', (m) => { m['category'] = name })
    expect(category('Something else')).toEqual([])
    // The first spelling counts, and here the changed module comes first.
    expect(category('KITCHEN!')).toMatchObject(['espresso', 'tea'].map((module) => ({
      severity: 'warning', module, field: 'category', problem: 'is "Kitchen", but module "coffee" has "KITCHEN!", so they are shown on two shelves',
    })))
  })
  it('warns about the same order', () => {
    expect(withFile('module', (m) => { m['order'] = 2 })).toMatchObject([{ severity: 'warning', module: 'tea', field: 'order' }])
  })
})

describe('one lesson', () => {
  const lesson = () => fixtureLesson('coffee', 'taste')
  const boss = () => fixtureLesson('coffee', 'basics-boss')
  const strip = (l: Lesson): Lesson => ({ ...l, steps: l.steps.filter((s) => s.type !== 'simulate').map(({ visual: _, ...step }) => step as Lesson['steps'][number]) })

  it('needs a visual, a boss is only warned', () => {
    expect(countVisuals(boss().steps)).toBe(7)
    expect(checkVariety(strip(lesson()))).toMatchObject([{ severity: 'error', problem: 'has no visual' }])
    expect(checkVariety(strip(boss()))).toMatchObject([{ severity: 'warning', problem: 'has no visual' }])
  })
  it('counts visuals in simulator outcomes', () => {
    expect(countVisuals(boss().steps.filter((step) => step.type === 'simulate'))).toBe(2)
  })
  it('needs three graded types', () => {
    const l = lesson()
    l.steps = l.steps.filter((step) => step.type !== 'swipe' && step.type !== 'blank')
    expect(checkVariety(l)).toMatchObject([{ severity: 'error', problem: 'uses 2 graded step type(s) (choice, multi), needs at least 3' }])
  })
  it('warns about explore in a boss', () => {
    const b = boss()
    b.steps.push(lesson().steps.find((step) => step.type === 'explore')!)
    expect(checkVariety(b)).toMatchObject([{ severity: 'warning', problem: expect.stringContaining('explore') }])
  })
  it('warns about long texts', () => {
    const l = lesson()
    const choice = l.steps.find((step) => step.type === 'choice')!
    choice.options[0]!.text = 'x'.repeat(120)
    expect(checkTextLengths(l)).toEqual([])
    choice.options[0]!.text = 'x'.repeat(121)
    expect(checkTextLengths(l)).toMatchObject([{ severity: 'warning', step: 'step "s2" (choice)', field: 'options[0].text', fix: 'aim for 120 or fewer' }])
  })
  it('warns about a mission that takes over an hour', () => {
    const mission = lesson().mission!
    expect(checkMission({ mission: undefined })).toEqual([])
    expect(checkMission({ mission: { ...mission, minutes: 60 } })).toEqual([])
    expect(checkMission({ mission: { ...mission, minutes: 61 } })).toMatchObject([{ severity: 'warning', field: 'mission.minutes' }])
    expect(withFile('taste', (l) => (l['mission'].minutes = 90))).toMatchObject([{ severity: 'warning', field: 'mission.minutes' }])
  })
  it('says where a mission is wrong', () => {
    expect(withFile('taste', (l) => (l['mission'].steps[1] = 'x'.repeat(205)))).toMatchObject([
      { severity: 'error', field: 'mission.steps[1]', fix: 'cut at least 5 characters' },
    ])
    expect(withFile('taste', (l) => (l['mission'].notes = 'x'))).toMatchObject([{ severity: 'error', problem: 'unknown field "notes"' }])
  })
  it('warns about wording that depends on position', () => {
    for (const text of ['Option A is right', 'pick option 2', 'The first option wins', 'the last answer', 'All of the above', 'None of the above']) {
      expect(findPositionReference(text)).not.toBeNull()
    }
    for (const text of ['The first step is to breathe', 'An option about tea', 'That answer fails']) expect(findPositionReference(text)).toBeNull()
    const l = lesson()
    const choice = l.steps.find((step) => step.type === 'choice')!
    choice.options[1]!.feedback = 'No, option A.'
    expect(checkPositionReferences(l)).toMatchObject([{ severity: 'warning', field: 'options[1].feedback' }])
  })
  // Both lists are sentences from real lessons.
  it.each<[string, string]>([
    ['The first two get mixed up. Deception is repeatable.', 'The first two'],
    ['The **first two** always fail.', 'The first two'],
    ['Good. The last three are real risks, elsewhere.', 'The last three'],
    ['The brief rules out the last two: hospitals see no names.', 'the last two'],
    ['A bounty can come later, once the first three run smoothly.', 'the first three'],
    ['Only the last one is an accident. The others are attacks on *trust*.', 'Only the last one'],
    ['Ask who switched it off. Only the last one means there was nothing to fix.', 'Only the last one'],
    ['The last one tempts people to say spoofing.', 'The last one'],
    ['The *first* is believed input, the second is a cheap extra identity.', 'The first is'],
    ['The first and the last are easily confused.', 'The first and the last'],
    ['The first and second both end with the wrong person reading.', 'The first and second'],
    ['It has a guess ready. The last card is where it earns its keep.', 'The last card'],
    ['As the second answer shows, it depends.', 'the second answer'],
    ['The last two options only limit.', 'The last two options'],
    ['Unlike card 3, this one is safe.', 'card 3'],
    ['Answer B would work as well.', 'Answer B'],
    ['Card E and card F say the same.', 'Card E'],
    ['As option F shows, it depends.', 'option F'],
    ['Option 6 is the odd one out.', 'Option 6'],
  ])('finds the place in "%s"', (text, found) => {
    expect(findAnswerPlace(text, 'match')).toBe(found)
  })
  it.each([
    'The other three all assume you hold card data.',
    'The other cards are real agent risks.',
    'People often stop at the danger. The last two lines make it useful.',
    'The first two people to try it got in.',
    'The first and third requests are identical.',
    'The first version was honest. Version 9 was not.',
    'The first argument is fixed, but the second hands a stranger everything.',
    'A signature catches the first and waves the second through.',
    'Takeovers live on the last one. Ask about the end of its life.',
    'What can it reach, and did anyone use it? The last one is the most forgotten.',
    'Add a third one of a different kind.',
    'Now last week’s reports do not match.',
    'Kill the key first. Everything else is tidying up.',
    'A parser that answers 400 is fine.',
    'You learn that one function gives the same answer 40 times.',
    'Never answer a question about a card a stranger found.',
    'Read `the last two` as code.',
  ])('leaves "%s" alone', (text) => {
    expect(findAnswerPlace(text, 'match')).toBeNull()
  })
  it('knows what keeps its order', () => {
    const find = (text: string) =>
      (['choice', 'multi', 'match', 'swipe', 'scenario', 'blank', 'order', 'spot', 'simulate'] as const).filter((type) => findAnswerPlace(text, type))
    // Events in a story and gaps in a text can be first or last. Their answers cannot.
    expect(find('The last five were false alarms, so this feels reasonable.')).toEqual(['choice', 'multi', 'match', 'swipe'])
    expect(find('The last answer was tempting.')).toEqual(['choice', 'multi', 'match', 'swipe', 'scenario', 'blank'])
  })
  it('looks for options by letter or number in every text of a question', () => {
    const l = lesson()
    const multi = l.steps.find((step) => step.type === 'multi')!
    multi.prompt = 'Is option A right?'
    multi.hint = 'Not option B.'
    multi.explanation = 'Because of option C.'
    multi.options[1]!.text = 'All of the above'
    expect(checkPositionReferences(l).map(({ step, field }) => [step, field])).toEqual(
      ['prompt', 'explanation', 'hint', 'options[1].text'].map((field) => [expect.stringContaining(multi.id), field]),
    )
  })
  it('looks for places only in what is shown after the answer', () => {
    const l = lesson()
    const choice = l.steps.find((step) => step.type === 'choice')!
    choice.prompt = 'The last two are down. What now?'
    choice.options[0]!.text = 'The last two'
    choice.options[0]!.feedback = 'The last two are real.'
    choice.explanation = 'The first two only limit.'
    expect(checkPositionReferences(l).map((finding) => finding.field)).toEqual(['explanation', 'options[0].feedback'])
    const b = boss()
    const story = b.steps.find((step) => step.type === 'scenario')!
    story.nodes[0]!.choices[1]!.feedback = 'The first choice was better.'
    expect(checkPositionReferences(b).map((finding) => finding.field)).toEqual(['nodes[0].choices[1].feedback'])
  })
  it('accepts a simulator in which only one combination fails', () => {
    const b = boss()
    const lab = b.steps.find((step) => step.type === 'simulate')!
    lab.outcomes = [
      { when: { grind: 'fine', time: 'short' }, output: 'x', success: false },
      { when: { grind: 'fine' }, output: 'x', success: true }, { when: { grind: 'coarse' }, output: 'x', success: true },
    ]
    expect(checkCanFail(b)).toEqual([])
  })
  it('warns when nothing can go wrong', () => {
    const b = boss()
    expect(checkCanFail(b)).toEqual([])
    b.steps.forEach((step) => {
      if (step.type === 'scenario') step.endings.forEach((ending) => { ending.success = true })
      if (step.type === 'simulate') step.outcomes = [
        { when: { grind: 'fine' }, output: 'x', success: true }, { when: { grind: 'coarse' }, output: 'x', success: true },
      ]
    })
    expect(checkCanFail(b).map((finding) => finding.field)).toEqual(['endings', 'outcomes'])
  })
})

describe('guessing by length', () => {
  const step = (correct: number, ...wrong: number[]) => ({
    options: [{ id: 'a', text: 'x'.repeat(correct), correct: true }, ...wrong.map((n, i) => ({ id: `w${i}`, text: 'x'.repeat(n), correct: false }))],
  })
  it('compares the correct option with all others', () => {
    expect(lengthTell(step(11, 10, 5))).toBe('longest')
    expect(lengthTell(step(10, 10, 5))).toBeNull()
    expect(lengthTell(step(7, 10, 5))).toBeNull()
    expect(lengthTell(step(5, 10, 5))).toBeNull()
    expect(lengthTell(step(4, 10, 5))).toBe('shortest')
  })
  /** `tells` steps with a correct option of the given length, the rest in the middle. */
  const lesson = (tells: number, total: number, length = 60): Lesson => {
    const base = fixtureLesson('coffee', 'taste')
    const choice = base.steps.find((s) => s.type === 'choice')!
    base.steps = Array.from({ length: total }, (_, i) => ({ ...choice, id: `q${i}`, ...step(i < tells ? length : 20, 10, 30) }))
    return base
  }
  it('warns above 40%, in either direction', () => {
    expect(checkLengthTells([lesson(8, 20)])).toEqual([])
    expect(checkLengthTells([lesson(9, 20)])[0]?.problem).toContain('is the longest in 9 of 20 choice steps')
    expect(checkLengthTells([lesson(9, 20, 2)])[0]?.problem).toContain('is the shortest in 9 of 20 choice steps')
    expect(checkLengthTells([lesson(39, 83)])).toHaveLength(1)
  })
  it('needs 8 choice steps to say anything, over all lessons together', () => {
    expect(checkLengthTells([lesson(7, 7)])).toEqual([])
    expect(checkLengthTells([lesson(4, 4), lesson(4, 4)])).toHaveLength(1)
  })
  it('names the steps to rewrite, on the module', () => {
    const findings = withFile('taste', (l) => {
      const base = l['steps'][1]
      l['steps'] = [...l['steps'], ...['a', 'b', 'c', 'd'].map((id) => ({ ...base, id, visual: undefined }))]
      for (const s of l['steps']) if (s.type === 'choice') s.options[0].text = 'A much longer answer than the others'
    })
    // The four untouched choice steps of the fixture happen to have the shortest option correct.
    expect(findings).toMatchObject([
      { severity: 'warning', file: `${COFFEE}/module.json`, problem: expect.stringContaining('5 of 9 choice steps, so learners can guess by length: taste/s2, taste/a') },
      { severity: 'warning', problem: expect.stringContaining('the shortest in 4 of 9') },
    ])
  })
})
