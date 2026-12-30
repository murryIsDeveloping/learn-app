import { describe, expect, it } from 'vitest'
import { fixtureLesson, fixtureModule } from '../../tests/helpers/content.ts'
import { checkMadeOf, uncovered } from './made-of.ts'
import { stepSchema, type Lesson, type Module, type Phrase, type Step } from './schema.ts'
import { checkTaught, findUntaught, modulesBefore } from './validate-taught.ts'

const teach = (phrase: string): Step => ({ id: `teach-${phrase}`, type: 'concept', title: 'T', body: 'B', phrase })
const say = (phrase: string, replyTo?: string): Step => ({ id: `say-${phrase}`, type: 'say', phrase, mode: 'recall', ...(replyTo && { replyTo }) })
const graded = { prompt: 'P', explanation: 'E' }
const pick = (phrase: string) => stepSchema.parse({ id: 'pick', type: 'choice', ...graded, phrase, options: [{ id: 'a', text: 'A', correct: true }, { id: 'b', text: 'B', correct: false }] })
const build = (phrase: string) => stepSchema.parse({ id: 'build', type: 'build', ...graded, phrase, answers: [['a', 'b']], distractors: ['c'] })
const blank = (phrase: string) => stepSchema.parse({ id: 'gap', type: 'blank', ...graded, phrase, template: '{{1}}', answers: ['a'], distractors: ['b'], code: false })
const phrase = (id: string, text = id, changes: Partial<Phrase> = {}): Phrase => ({ id, lang: 'ja-JP', text, say: id, meaning: id, use: 'say', audio: `${id}.ogg`, ...changes })

describe('one lesson after the other', () => {
  const madeOf: Record<string, string[]> = { joined: ['hi', 'line'], twice: ['joined', 'more'], loop: ['pool'], pool: ['loop'], empty: [] }
  const missing = (...lessons: Step[][]) =>
    findUntaught(lessons.map((steps, index) => ({ name: `l${index}`, steps })), undefined, (id) => madeOf[id]).map(({ lesson, step, field, phrase }) => `${lesson}/${step.id} ${field} ${phrase}`)
  it('wants each phrase introduced before any use of it', () => {
    for (const use of [say, pick, build, blank]) {
      expect(missing([teach('hi'), use('hi')])).toEqual([])
      expect(missing([teach('hi')], [use('hi')])).toEqual([])
      expect(missing([use('hi')])).toEqual([`l0/${use('hi').id} phrase hi`])
      expect(missing([use('hi'), teach('hi')])).toHaveLength(1)
      expect(missing([teach('bye'), use('hi')])).toHaveLength(1)
    }
  })
  it('wants the line to answer introduced too', () => {
    expect(missing([teach('hi'), say('hi', 'line')])).toEqual(['l0/say-hi replyTo line'])
    expect(missing([teach('hi'), teach('line'), say('hi', 'line')])).toEqual([])
  })
  it('names every use, not only the first', () => {
    expect(missing([say('hi'), build('hi')], [blank('hi')])).toEqual(['l0/say-hi phrase hi', 'l0/build phrase hi', 'l1/gap phrase hi'])
  })
  it('does not take a concept without a phrase for an introduction', () => {
    expect(missing([{ id: 'c', type: 'concept', title: 'hi', body: 'hi' }, say('hi')])).toHaveLength(1)
  })
  it('knows a sentence once all that it is made of was taught', () => {
    expect(missing([teach('hi'), teach('line'), build('joined')])).toEqual([])
    expect(missing([teach('hi'), build('joined'), teach('line')])).toEqual(['l0/build phrase joined'])
    expect(missing([teach('hi'), teach('line'), teach('more'), build('twice')])).toEqual([])
    expect(missing([teach('hi'), teach('line'), build('twice')])).toHaveLength(1)
    expect(missing([teach('joined'), teach('more'), build('twice')])).toEqual([])
    // A sentence does not teach its words.
    expect(missing([teach('joined'), build('hi')])).toHaveLength(1)
    expect(missing([build('loop')])).toHaveLength(1)
    expect(missing([build('empty')])).toHaveLength(1)
  })
})

describe('a phrase made of others', () => {
  const problems = (...phrases: Phrase[]) => checkMadeOf(phrases).map(({ field, problem }) => `${field} ${problem}`)
  const sorry = phrase('sorry', 'すみません。')
  const okay = phrase('okay', '大丈夫です。', { parts: [{ say: 'daijōbu', accept: ['大丈夫', 'だいじょうぶ'] }, { say: 'desu', accept: ['です'] }] })
  const kore = phrase('this', 'これ')
  it('may use their texts, their parts and other spellings of those', () => {
    expect(problems(sorry, okay, phrase('both', 'すみません、大丈夫です。', { madeOf: ['sorry', 'okay'] }))).toEqual([])
    expect(problems(kore, okay, phrase('new', 'これです', { madeOf: ['this', 'okay'] }))).toEqual([])
    expect(problems(okay, phrase('new', 'だいじょうぶ', { madeOf: ['okay'] }))).toEqual([])
  })
  it('may use the whole text of a phrase whose parts leave some of it out', () => {
    const cat = phrase('cat', 'これ猫', { parts: [{ say: 'kore', accept: ['これ'] }] })
    expect(problems(cat, okay, phrase('new', 'これ猫です', { madeOf: ['cat', 'okay'] }))).toEqual([])
  })
  it('cannot hide a new word', () => {
    expect(problems(sorry, kore, phrase('both', 'すみません、これですか', { madeOf: ['sorry', 'this'] }))).toEqual([expect.stringMatching(/^phrases\[2\]\.madeOf does not cover "ですか"/)])
    expect(problems(kore, phrase('new', 'これ猫', { madeOf: ['this'] }))).toEqual([expect.stringContaining('"猫"')])
    expect(problems(kore, phrase('new', 'これ2', { madeOf: ['this'] }))).toEqual([expect.stringContaining('"2"')])
    expect(problems(kore, phrase('new', '猫これ犬', { madeOf: ['this'] }))).toEqual([expect.stringContaining('"猫", "犬"')])
  })
  it('may have a small word of one letter', () => {
    expect(problems(kore, okay, phrase('new', 'これは大丈夫です', { madeOf: ['this', 'okay'] }))).toEqual([])
    expect(problems(phrase('a', 'pan'), phrase('b', 'agua'), phrase('c', 'Pan y agua', { madeOf: ['a', 'b'] }))).toEqual([])
    expect(problems(phrase('a', 'pan'), phrase('b', 'agua'), phrase('c', 'Pan con agua', { madeOf: ['a', 'b'] }))).toEqual([expect.stringContaining('"con"')])
  })
  it('names ids that do not exist, and circles', () => {
    expect(problems(phrase('a', 'a', { madeOf: ['x'] }))).toEqual(['phrases[0].madeOf there is no phrase "x"'])
    expect(problems(phrase('a', 'a', { madeOf: ['x', 'y'] }))).toEqual(['phrases[0].madeOf there is no phrase "x", "y"'])
    expect(problems(phrase('z'), phrase('a', 'aa', { madeOf: ['b'] }), phrase('b', 'aa', { madeOf: ['a'] }))).toEqual(['phrases[1].madeOf phrases are made of each other in a circle: a -> b -> a'])
    expect(problems(phrase('a', 'aa', { madeOf: ['a'] }))).toEqual([expect.stringContaining('circle: a -> a')])
  })
  it('is covered as far as possible', () => {
    expect(uncovered('abcd', ['abc', 'ab', 'cd'])).toEqual([])
    expect(uncovered('xabyz', ['ab', ''])).toEqual(['x', 'yz'])
    expect(uncovered('', ['a'])).toEqual([])
  })
})

describe('modules', () => {
  const entry = (id: string, lessons: Record<string, Step[]>, changes: Partial<Module> = {}) => {
    const names = Object.keys(lessons)
    const module: Module = {
      ...fixtureModule('coffee'), id, prerequisites: [], phrases: [phrase('hi'), phrase('line')],
      units: [{ id: 'u', title: 'U', description: 'D', icon: 'x', lessons: names.slice(0, -1), boss: names.at(-1)! }], ...changes,
    }
    const base = fixtureLesson('coffee', 'taste')
    return [id, { module, lessons: new Map<string, Lesson>(names.map((name) => [name, { ...base, id: name, steps: lessons[name]! }])) }] as const
  }
  const check = (...entries: ReturnType<typeof entry>[]) => checkTaught(new Map(entries), (folder) => `modules/${folder}`).map(({ severity, file, step, field }) => `${severity} ${file} ${step} ${field}`)
  const nothing: Step[] = []

  it('follow the order of the units, and the boss comes after its lessons', () => {
    expect(check(entry('a', { one: [teach('hi')], two: [say('hi')], boss: [build('hi')] }))).toEqual([])
    expect(check(entry('a', { one: [say('hi')], two: [teach('hi')], boss: nothing }))).toEqual(['error modules/a/lessons/one.json step "say-hi" (say) phrase'])
    expect(check(entry('a', { one: nothing, boss: [build('hi')] }))).toEqual(['error modules/a/lessons/boss.json step "build" (build) phrase'])
    const unit = { title: 'U', description: 'D', icon: 'x', boss: 'boss' }
    expect(check(entry('a', { one: [teach('hi')], two: [say('hi')], boss: nothing }, { units: [{ ...unit, id: 'u2', lessons: ['two'] }, { ...unit, id: 'u1', lessons: ['one'] }] }))).toHaveLength(1)
  })
  it('may build on a module they require, also through another one, when it says the same', () => {
    const first = (text = 'hi', lang = 'ja-JP') => entry('first', { one: [teach('greeting')], boss: nothing }, { phrases: [phrase('greeting', text, { lang })] })
    const second = entry('second', { one: nothing, boss: nothing }, { prerequisites: ['first'] })
    const use = (prerequisites: string[]) => entry('third', { one: [say('hi')], boss: nothing }, { prerequisites })
    expect(check(first(), use(['first']))).toEqual([])
    expect(check(first('ｈｉ。'), use(['first']))).toEqual([])
    expect(check(first(), second, use(['second']))).toEqual([])
    expect(check(first('hi', 'ja-jp'), use(['first']))).toEqual([])
    expect(check(first(), use([]))).toHaveLength(1)
    expect(check(first('other'), use(['first']))).toHaveLength(1)
    expect(check(first('hi', 'es-ES'), use(['first']))).toHaveLength(1)
  })
  it('do not take the same id in another module for the same phrase', () => {
    const other = entry('first', { one: [teach('hi')], boss: nothing }, { phrases: [phrase('hi', 'bye')] })
    expect(check(other, entry('second', { one: [say('hi')], boss: nothing }, { prerequisites: ['first'] }))).toHaveLength(1)
  })
  it('only build on what the other module teaches, not on what it merely lists', () => {
    const first = entry('first', { one: nothing, boss: nothing })
    expect(check(first, entry('second', { one: [say('hi')], boss: nothing }, { prerequisites: ['first'] }))).toHaveLength(1)
  })
  it('know a sentence made of phrases from here and from there', () => {
    const phrases = [phrase('hi'), phrase('line'), phrase('both', 'hi line', { madeOf: ['hi', 'line'] })]
    const first = entry('first', { one: [teach('hi')], boss: nothing })
    expect(check(first, entry('second', { one: [teach('line'), build('both')], boss: nothing }, { phrases, prerequisites: ['first'] }))).toEqual([])
    expect(check(first, entry('second', { one: [teach('line'), build('both')], boss: nothing }, { phrases }))).toHaveLength(1)
  })
  it('a side quest may build on the module it grew from', () => {
    const first = entry('first', { one: [teach('hi')], boss: nothing })
    expect(check(first, entry('quest', { one: [say('hi')], boss: nothing }, { sideQuest: { from: { module: 'first', lesson: 'one' }, question: 'Q' } }))).toEqual([])
    // And on what that module requires.
    const parent = entry('parent', { one: nothing, boss: nothing }, { prerequisites: ['first'] })
    expect(check(first, parent, entry('quest', { one: [say('hi')], boss: nothing }, { sideQuest: { from: { module: 'parent', lesson: 'one' }, question: 'Q' } }))).toEqual([])
  })
  it('wait until files with other errors are repaired', () => {
    const [id, broken] = entry('a', { one: [say('hi')], two: nothing, boss: nothing })
    const lessons = new Map(broken.lessons)
    lessons.delete('two')
    expect(check([id, { ...broken, lessons }])).toEqual([])
    expect(check(entry('b', { one: [say('hi')], boss: nothing }, { prerequisites: ['gone'] }))).toEqual([])
    expect(check(entry('c', { one: [say('unknown')], boss: nothing }))).toEqual([])
  })
  it('survive a circle of prerequisites', () => {
    const a = entry('a', { one: [say('hi')], boss: nothing }, { prerequisites: ['b'] })
    const b = entry('b', { one: nothing, boss: nothing }, { prerequisites: ['a'] })
    expect(modulesBefore('a', new Map([a, b]))).toEqual(['b'])
    expect(check(a, b)).toHaveLength(1)
  })
})
