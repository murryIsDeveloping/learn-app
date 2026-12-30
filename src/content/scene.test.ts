import { describe, expect, it } from 'vitest'
import { fixtureLesson, fixtureModule } from '../../tests/helpers/content.ts'
import { oggSeconds } from '../../scripts/lib/read-audio.ts'
import { gradeStep, stepForReview } from '../engine/index.ts'
import { isGraded, moduleSchema, stepSchema, type Lesson, type Module, type Phrase, type Step, type StepOf } from './schema.ts'
import { checkScene, phraseUses } from './speech-checks.ts'
import { checkSpeech } from './validate-speech.ts'
import { findUntaught } from './validate-taught.ts'
import { checkLengthTells, checkPositionReferences, checkTextLengths, checkVariety } from './validate.ts'

const scene: StepOf<'scene'> = {
  id: 'sc', type: 'scene' as const, setting: 'A corner', allowSlow: true,
  people: [{ id: 'a', name: 'Ana', icon: '👩' }, { id: 'b', name: 'Bo', icon: '👨' }],
  lines: [{ who: 'a', phrase: 'hi', voice: 'f1' }, { who: 'b', phrase: 'bye', voice: 'm1' }],
  questions: [{ id: 'q1', prompt: 'Who speaks first?', evidence: 1, explanation: 'E', options: [{ id: 'y', text: 'Ana', correct: true }, { id: 'n', text: 'Bo', correct: false }] }],
}
const [question] = scene.questions as [StepOf<'scene'>['questions'][number]]
const problems = (changes: Partial<StepOf<'scene'>>) => checkScene({ ...scene, ...changes }).map(({ path, problem }) => `${path.join('.')} ${problem}`)
const lessonWith = (...steps: Step[]) => ({ ...fixtureLesson('coffee', 'taste'), steps }) as Lesson

describe('the scene step', () => {
  const accepts = (changes: object) => stepSchema.safeParse({ ...scene, ...changes }).success
  it('is graded and has no prompt of its own', () => {
    expect(isGraded(stepSchema.parse(scene))).toBe(true)
    expect(accepts({ prompt: 'P' })).toBe(false)
  })
  it('refuses what it cannot play or ask', () => {
    expect(accepts({ lines: scene.lines.slice(0, 1) })).toBe(false)
    expect(accepts({ lines: scene.lines.map((line) => ({ ...line, pauseMs: 3001 })) })).toBe(false)
    expect(accepts({ questions: [] })).toBe(false)
    expect(accepts({ questions: [question, question] })).toBe(false)
    expect(accepts({ questions: [{ ...question, options: question.options.map((option) => ({ ...option, correct: true })) }] })).toBe(false)
    expect(accepts({ people: [scene.people[0], scene.people[0]] })).toBe(false)
  })
  it('has people who speak, each with one voice of their own', () => {
    expect(problems({})).toEqual([])
    const line = (who: string, voice: string) => ({ who, voice, phrase: 'hi' })
    expect(problems({ lines: [line('a', 'f1'), line('c', 'm1'), line('b', 'm1')] })).toEqual(['lines.1.who there is no "c" in "people"'])
    expect(problems({ lines: [line('a', 'f1'), line('a', 'f1')] })).toEqual(['people.1 "b" never speaks'])
    expect(problems({ lines: [line('a', 'f1'), line('b', 'f1')] })).toEqual(['lines.1.voice "f1" is already the voice of "a"'])
    expect(problems({ lines: [line('a', 'f1'), line('b', 'm1'), line('a', 'f2')] })).toEqual(['lines.2.voice "a" spoke with the voice "f1" before'])
  })
  it('has the answer in one of its lines', () => {
    expect(problems({ questions: [{ ...question, evidence: 2 }] })).toEqual([])
    expect(problems({ questions: [{ ...question, evidence: 3 }] })).toEqual(['questions.0.evidence is 3, but there are 2 lines'])
  })
  it('uses the phrase of every line', () => {
    expect(phraseUses([scene]).map(({ field, phrase }) => [field, phrase])).toEqual([['lines[0].phrase', 'hi'], ['lines[1].phrase', 'bye']])
  })
})

describe('the texts of its questions', () => {
  const withQuestion = (changes: Partial<typeof question>) => lessonWith({ ...scene, questions: [{ ...question, ...changes }] })
  it('are checked like those of other steps', () => {
    expect(checkTextLengths(withQuestion({ prompt: 'x'.repeat(230) })).map(({ field }) => field)).toEqual(['questions[0].prompt'])
    expect(checkPositionReferences(withQuestion({ explanation: 'The first option is right.' })).map(({ field }) => field)).toEqual(['questions[0].explanation'])
  })
  it('count for the length of the right answer', () => {
    const long = { ...question, options: [{ id: 'y', text: 'A long and careful answer with many words in it', correct: true }, { id: 'n', text: 'Bo', correct: false }, { id: 'm', text: 'Al', correct: false }] }
    const lessons = Array.from({ length: 12 }, (_, index) => ({ ...lessonWith({ ...scene, questions: [long] }), id: `l${index}` }))
    expect(checkLengthTells(lessons).length).toBeGreaterThan(0)
  })
  it('come with a picture of their own', () => {
    const plain = { ...fixtureLesson('coffee', 'taste'), steps: fixtureLesson('coffee', 'taste').steps.map(({ visual: _, ...step }) => step) } as Lesson
    const before = checkVariety(plain).length
    expect(checkVariety({ ...plain, steps: [...plain.steps, scene] }).length).toBeLessThanOrEqual(before)
  })
})

describe('the phrases of a scene', () => {
  const phrase = (id: string, voice: string, changes: Partial<Phrase> = {}): Phrase => ({ id, voice, lang: 'es-ES', text: id, say: id, meaning: id, use: 'say', audio: `${id}.ogg`, ...changes })
  const check = (phrases: Phrase[], steps: Step[] = [scene], seconds = 1) => {
    const module = { ...fixtureModule('coffee'), audioCredit: 'Me', phrases } as unknown as Module
    const names = [...new Set(phrases.flatMap(({ audio, voices }) => [audio, ...(voices ?? []).map((voice) => voice.audio)]))]
    return checkSpeech(
      { id: 'coffee', path: 'm', module: {}, lessons: [{ name: 'l1', path: 'l1.json', content: {} }], audio: { files: names.map((name) => ({ name, bytes: 9000, isAudio: true, seconds })), path: 'x', hasLicence: true } } as unknown as Parameters<typeof checkSpeech>[0],
      module,
      new Map([['l1', lessonWith(...steps)]]),
    ).map(({ severity, field, problem }) => `${severity} ${field} ${problem}`)
  }
  it('have a recording in the voice of the line', () => {
    expect(check([phrase('hi', 'f1'), phrase('bye', 'm1')])).toEqual([])
    expect(check([phrase('hi', 'f1'), phrase('bye', 'f1', { voices: [{ voice: 'm1', audio: 'bye-m1.ogg' }] })])).toEqual([])
    expect(check([phrase('hi', 'f1'), phrase('bye', 'f1')])).toEqual(['error lines[1].voice "bye" has no voice "m1"'])
  })
  it('are not too long together', () => {
    expect(check([phrase('hi', 'f1'), phrase('bye', 'm1')], [scene], 22)).toEqual([])
    expect(check([phrase('hi', 'f1'), phrase('bye', 'm1')], [scene], 23)).toEqual([expect.stringMatching(/^warning lines takes 47 seconds/)])
  })
  it('give every voice of a phrase its own name', () => {
    const accepts = (voices: Phrase['voices']) => moduleSchema.safeParse({ ...fixtureModule('coffee'), audioCredit: 'Me', phrases: [phrase('hi', 'f1', { voices })] }).success
    expect(accepts([{ voice: 'm1', audio: 'b.ogg' }, { audio: 'c.ogg' }, { audio: 'd.ogg' }])).toBe(true)
    expect(accepts([{ voice: 'f1', audio: 'b.ogg' }])).toBe(false)
  })
  it('say what to say instead only where it helps', () => {
    const using = (use: Phrase['use'], sayInstead: string, partner: Phrase['use'] = 'say') => check([phrase('hi', 'f1', { use, sayInstead }), phrase('bye', 'm1', { use: partner })])
    for (const use of ['hear', 'hear-rude', 'say-friends'] as const) expect(using(use, 'bye')).toEqual([])
    expect(using('say', 'bye')).toEqual([expect.stringContaining('phrases[0].sayInstead is on a phrase')])
    expect(using('hear', 'nobody')).toEqual([expect.stringContaining('there is no phrase "nobody"')])
    expect(using('hear', 'bye', 'say-friends')).toEqual([expect.stringContaining('"bye" has "use": "say-friends"')])
  })
  it('are said to friends only in a situation with one', () => {
    const say = { id: 's', type: 'say' as const, phrase: 'hi', mode: 'recall' as const }
    const phrases = [phrase('hi', 'f1', { use: 'say-friends' }), phrase('bye', 'm1')]
    expect(check(phrases, [scene, say])).toEqual([expect.stringContaining('error situation is missing')])
    expect(check(phrases, [scene, { ...say, situation: 'A friend waves.' }])).toEqual([])
    expect(check([phrase('hi', 'f1', { use: 'hear' }), phrases[1] as Phrase], [scene, say])).toHaveLength(1)
  })
  it('are taught before, and so is what to say instead', () => {
    const teach = (id: string): Step => ({ id: `t-${id}`, type: 'concept', title: 'T', body: 'B', phrase: id })
    const missing = (...steps: Step[]) => findUntaught([{ name: 'l', steps }], undefined, undefined, (id) => (id === 'bye' ? 'goodbye' : undefined)).map(({ field, phrase }) => `${field} ${phrase}`)
    expect(missing(teach('hi'), teach('bye'), teach('goodbye'), scene)).toEqual([])
    expect(missing(teach('hi'), teach('bye'), scene)).toEqual(['lines[1].phrase goodbye'])
    expect(missing(teach('goodbye'), scene, teach('hi'), teach('bye'))).toEqual(['lines[0].phrase hi', 'lines[1].phrase bye'])
    // Meeting the word itself does not show it.
    expect(missing(teach('bye'))).toEqual([])
  })
})

describe('the answer', () => {
  const two = { ...scene, questions: [question, { ...question, id: 'q2' }, { ...question, id: 'q3' }] }
  it('is right when every question was', () => {
    expect(gradeStep(two, { type: 'scene', picks: { q1: 'y', q2: 'y', q3: 'y' } }).correct).toBe(true)
    expect(gradeStep(two, { type: 'scene', picks: { q1: 'y', q2: 'n' } })).toMatchObject({ correct: false, wrong: ['q2', 'q3'] })
  })
  it('is about one question in a review, the same one for the same seed', () => {
    const asked = (seed: number) => (stepForReview(two, seed) as typeof two).questions.map(({ id }) => id)
    const all = Array.from({ length: 40 }, (_, seed) => asked(seed))
    expect(all.every((ids) => ids.length === 1)).toBe(true)
    expect(new Set(all.flat())).toEqual(new Set(['q1', 'q2', 'q3']))
    expect(asked(7)).toEqual(asked(7))
    expect(stepForReview(two, 1)).toMatchObject({ id: 'sc', lines: two.lines })
    const choice = stepSchema.parse({ id: 'c', type: 'choice', prompt: 'P', explanation: 'E', options: question.options }) as StepOf<'choice'>
    expect(stepForReview(choice, 1)).toBe(choice)
  })
})

describe('the length of a recording', () => {
  const page = (samples: number) => {
    const bytes = Buffer.alloc(27)
    bytes.write('OggS')
    bytes.writeBigUInt64LE(BigInt(samples), 6)
    return bytes
  }
  it('is read from the last page', () => {
    expect(oggSeconds(Buffer.concat([page(0), Buffer.from('OpusHead'), page(48_000), page(72_000)]))).toBe(1.5)
    expect(oggSeconds(page(48_000))).toBeUndefined()
    expect(oggSeconds(Buffer.from('OpusHead'))).toBeUndefined()
  })
})
