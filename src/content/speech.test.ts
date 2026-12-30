import { describe, expect, it } from 'vitest'
import { createCatalog, type ModuleEntry } from './catalog.ts'
import { parsePhrases } from './phrases.ts'
import { isGraded, moduleSchema, stepSchema, type Phrase, type Step, type World } from './schema.ts'
import { checkBuild } from './speech-checks.ts'
import { checkSpeech, LARGE_AUDIO_BYTES, MAX_AUDIO_BYTES, MAX_CLIP_BYTES, type AudioFolder } from './validate-speech.ts'
import { fixtureFiles, fixtureLesson, fixtureModule } from '../../tests/helpers/content.ts'
import { checkTextLengths, checkVariety, validateContent } from './validate.ts'

const phrase = (id: string, changes: Partial<Phrase> = {}): Phrase => ({
  id, lang: 'es-ES', text: '¡Hola!', say: 'Hola', meaning: 'Hello', audio: `${id}.ogg`, ...changes,
})
const say = { id: 's1', type: 'say' as const, phrase: 'hi', mode: 'repeat' as const }
const build = { id: 's2', type: 'build', phrase: 'hi', prompt: 'P', explanation: 'E', answers: [['a', 'b'], ['b', 'a']], distractors: ['c'] }

describe('the steps', () => {
  it('say is not graded and build is', () => {
    expect(isGraded(stepSchema.parse(say))).toBe(false)
    expect(isGraded(stepSchema.parse(build))).toBe(true)
  })
  it('refuse what they cannot use', () => {
    const accepts = (step: object, changes: object) => stepSchema.safeParse({ ...step, ...changes }).success
    expect(accepts(say, { mode: 'shout' })).toBe(false)
    expect(accepts(say, { phrase: undefined })).toBe(false)
    expect(accepts(say, { listenFor: 'x'.repeat(161) })).toBe(false)
    expect(accepts(build, { distractors: [] })).toBe(false)
    expect(accepts(build, { answers: [[' a', 'b']] })).toBe(false)
    expect(accepts(build, { answers: [['a', 'b '], ['b ', 'a']] })).toBe(false)
    expect(accepts(build, { answers: [['with a friend', 'b']] })).toBe(true)
  })
  it('a blank may have a phrase', () => {
    const blank = { id: 'b', type: 'blank', prompt: 'P', explanation: 'E', template: '{{1}}', answers: ['a'], distractors: ['b'], code: false }
    expect(stepSchema.parse({ ...blank, phrase: 'hi' })).toMatchObject({ phrase: 'hi' })
  })
})

describe('the answers of build', () => {
  const problems = (answers: string[][], distractors = ['x']) => checkBuild({ answers, distractors }).map(({ path, problem }) => `${path.join('.')} ${problem}`)
  it('may be any order of the same tiles, also with one text twice', () => {
    expect(problems([['the', 'cat', 'saw', 'the', 'dog'], ['the', 'dog', 'the', 'saw', 'cat']])).toEqual([])
  })
  it('cannot use a tile that is not there, or one more often than it is', () => {
    expect(problems([['a', 'b'], ['a', 'z']])).toEqual([expect.stringMatching(/^answers\.1 cannot be built: "z" is not/)])
    expect(problems([['a', 'b'], ['a', 'A']])).toEqual([expect.stringContaining('cannot be built: "A"')])
    expect(problems([['a', 'b', 'c'], ['a', 'b', 'b']])).toEqual([expect.stringContaining('cannot be built: "b"')])
  })
  it('must use every tile, and be listed once', () => {
    expect(problems([['a', 'b', 'c'], ['a', 'b']])).toEqual([expect.stringMatching(/^answers\.1 leaves out "c"/)])
    expect(problems([['a', 'a', 'b'], ['a', 'b']])).toEqual([expect.stringContaining('leaves out "a"')])
    expect(problems([['a', 'b'], ['b', 'a'], ['a', 'b']])).toEqual(['answers.2 is the same as an earlier answer'])
  })
  it('are told apart from the distractors', () => {
    expect(problems([['Tea', 'b']], ['tea', 'milk', ' Milk'])).toEqual([
      'distractors.0 "tea" is already on another tile', 'distractors.2 " Milk" is already on another tile',
    ])
  })
})

describe('phrases', () => {
  const accepts = (changes: object) => moduleSchema.safeParse({ ...fixtureModule('coffee'), audioCredit: 'Me', phrases: [phrase('hi', changes)] }).success
  it('have kebab-case audio names and a language tag', () => {
    expect(accepts({})).toBe(true)
    expect(accepts({ audio: 'hi-1.mp3', slow: 'hi-slow.ogg', lang: 'zh-Hant-TW' })).toBe(true)
    for (const audio of ['../hi.ogg', 'a/hi.ogg', 'Hi.ogg', 'hi.wav', 'hi.ogg?url', 'hi']) expect(accepts({ audio }), audio).toBe(false)
    for (const lang of ['Spanish', 'es_ES', '']) expect(accepts({ lang }), lang).toBe(false)
  })
  it('have their own id', () => {
    const module = { ...fixtureModule('coffee'), phrases: [phrase('hi'), phrase('hi')] }
    expect(moduleSchema.safeParse(module).error?.issues).toMatchObject([{ path: ['phrases', 1, 'id'] }])
  })
})

describe('checkSpeech', () => {
  const file = (name: string, bytes = 5000, isAudio = true) => ({ name, bytes, isAudio })
  const lesson = (...steps: object[]) => ({ steps: steps as Step[] })
  function check(changes: {
    phrases?: Phrase[]; audio?: AudioFolder['files']; hasLicence?: boolean; credit?: string | undefined
    lessons?: Map<string, { steps: Step[] }>; lessonFiles?: string[]
  } = {}) {
    const lessons = changes.lessons ?? new Map([['one', lesson(say)]])
    const names = changes.lessonFiles ?? [...lessons.keys()]
    const credit = 'credit' in changes ? changes.credit : 'Me'
    return checkSpeech(
      {
        folder: 'm', path: 'c/m', lessons: names.map((name) => ({ name, path: `c/m/lessons/${name}.json` })),
        audio: { path: 'c/m/audio', files: changes.audio ?? [file('hi.ogg')], hasLicence: changes.hasLicence ?? true },
      },
      { phrases: changes.phrases ?? [phrase('hi')], ...(credit !== undefined && { audioCredit: credit }) },
      lessons,
    ).map(({ severity, file, step, field, problem }) => [severity, file, step, field, problem].filter(Boolean).join(' | '))
  }
  it('has nothing to say about a complete module, or one without phrases', () => {
    expect(check()).toEqual([])
    expect(checkSpeech({ folder: 'm', path: 'c/m', lessons: [] }, {}, new Map())).toEqual([])
  })
  it('names missing files, normal and slow', () => {
    expect(check({ phrases: [phrase('hi', { slow: 'hi-slow.ogg' })], audio: [] })).toEqual([
      'error | c/m/module.json | phrases[0].audio | is "hi.ogg", but there is no audio/hi.ogg',
      'error | c/m/module.json | phrases[0].slow | is "hi-slow.ogg", but there is no audio/hi-slow.ogg',
    ])
  })
  it('names unused files and phrases', () => {
    expect(check({ audio: [file('hi.ogg'), file('old.ogg')] })).toEqual(['error | c/m/audio/old.ogg | is not used by any phrase'])
    expect(check({ phrases: [phrase('hi'), phrase('bye', { audio: 'hi.ogg' })] })).toEqual(['error | c/m/module.json | phrases[1] | "bye" is not used by any step'])
  })
  it('does not call a phrase unused while a lesson cannot be read', () => {
    expect(check({ lessons: new Map(), lessonFiles: ['one'] })).toEqual([])
  })
  it('names steps with an unknown phrase', () => {
    expect(check({ lessons: new Map([['one', lesson(say, { ...build, phrase: 'gone' })]]) })).toEqual([
      'error | c/m/lessons/one.json | step "s2" (build) | phrase | there is no phrase "gone"',
    ])
    expect(check({ phrases: [], audio: [] })).toEqual(['error | c/m/lessons/one.json | step "s1" (say) | phrase | there is no phrase "hi"'])
  })
  it('checks kind and size of each file', () => {
    expect(check({ audio: [file('hi.ogg', MAX_CLIP_BYTES)] })).toEqual([])
    expect(check({ audio: [file('hi.ogg', MAX_CLIP_BYTES + 1, false)] })).toEqual([
      'error | c/m/audio/hi.ogg | is not the kind of audio its name says',
      'error | c/m/audio/hi.ogg | is 61 KB, a recording may be at most 60 KB',
    ])
  })
  it('warns about a large module and refuses a huge one', () => {
    const many = (total: number) => {
      const count = Math.ceil(total / MAX_CLIP_BYTES)
      const phrases = Array.from({ length: count }, (_, n) => phrase(`p${n}`))
      const audio = phrases.map(({ audio }, n) => file(audio, n === 0 ? total - (count - 1) * MAX_CLIP_BYTES : MAX_CLIP_BYTES))
      return check({ phrases, audio, lessons: new Map([['one', lesson(...phrases.map(({ id }) => ({ ...say, phrase: id })))]]) })
    }
    expect(many(LARGE_AUDIO_BYTES)).toEqual([])
    expect(many(LARGE_AUDIO_BYTES + 1)).toEqual([expect.stringMatching(/^warning .* has 3001 KB of audio/)])
    expect(many(MAX_AUDIO_BYTES)).toEqual([expect.stringMatching(/^warning/)])
    expect(many(MAX_AUDIO_BYTES + 1)).toEqual([expect.stringMatching(/^error/)])
  })
  it('asks for the licence and the credit', () => {
    expect(check({ hasLicence: false })).toEqual(['error | c/m/audio/LICENSE.txt | does not exist'])
    expect(check({ credit: undefined })).toEqual(['error | c/m/module.json | audioCredit | is missing'])
  })
})

it('a whole module with phrases is validated', () => {
  const files = fixtureFiles()
  const tea = files.find(({ folder }) => folder === 'tea')!
  const lesson = tea.lessons.find(({ name }) => name === 'steeping')!
  tea.module!.text = JSON.stringify({ ...JSON.parse(tea.module!.text), phrases: [phrase('hi')], audioCredit: 'Me' })
  const json = JSON.parse(lesson.text)
  json.steps.push({ ...say, id: 'aloud' })
  lesson.text = JSON.stringify(json)
  const problems = () => validateContent(files).findings.map(({ problem }) => problem)
  expect(problems()).toEqual(['is "hi.ogg", but there is no audio/hi.ogg'])
  tea.audio = { path: 'x', files: [{ name: 'hi.ogg', bytes: 9, isAudio: true }], hasLicence: true }
  expect(problems()).toEqual([])
})

it('a boss is warned about practice, and long tiles about small screens', () => {
  const boss = { ...fixtureLesson('coffee', 'basics-boss'), steps: [...fixtureLesson('coffee', 'basics-boss').steps, stepSchema.parse(say)] }
  expect(checkVariety(boss)).toMatchObject([{ severity: 'warning', problem: expect.stringContaining('explore or say') }])
  const long = 'x'.repeat(23)
  const lesson = { ...boss, steps: [stepSchema.parse({ ...build, answers: [['a', long]], distractors: [`y${long}`] })] }
  expect(checkTextLengths(lesson).map(({ field }) => field)).toEqual(['answers[0][1]', 'distractors[0]'])
})

describe('the catalog', () => {
  const WORLDS: World[] = [{ schemaVersion: 1, id: 'main', title: 'Main', order: 1, default: true, scene: 'lights' }]
  const loaded: string[] = []
  const entry: ModuleEntry = { module: fixtureModule('coffee'), lessons: {} }
  const base = fixtureLesson('coffee', 'taste')
  const withPhrase = { ...base, steps: [...base.steps.slice(0, 5), { ...build, id: 'b1' }] }
  const catalog = (audio: Record<string, string>) =>
    createCatalog(
      [entry],
      { 'coffee/taste': async () => ({ default: base }), 'coffee/talk': async () => ({ default: withPhrase }) },
      WORLDS,
      { coffee: async () => (loaded.push('phrases'), { phrases: [phrase('hi', { slow: 'hi-slow.ogg' }), phrase('bye')], audio }) },
    )
  it('loads phrases with the first lesson that needs them, once', async () => {
    const { loadLesson, getPhrase } = catalog({ 'hi.ogg': '/hi-1.ogg', 'hi-slow.ogg': '/slow-1.ogg', 'bye.ogg': '/bye-1.ogg' })
    await loadLesson('coffee', 'taste')
    expect(loaded).toEqual([])
    expect(getPhrase('coffee', 'hi')).toBeUndefined()
    await loadLesson('coffee', 'talk')
    expect(getPhrase('coffee', 'hi')).toMatchObject({ say: 'Hola', audioUrl: '/hi-1.ogg', slowUrl: '/slow-1.ogg' })
    expect(getPhrase('coffee', 'bye')).toMatchObject({ slowUrl: null })
    expect(getPhrase('tea', 'hi')).toBeUndefined()
    expect(loaded).toEqual(['phrases'])
  })
  it('fails the lesson when the phrases cannot be loaded, and tries again', async () => {
    let isBroken = true
    let loads = 0
    const { loadLesson, getPhrase } = createCatalog([entry], { 'coffee/talk': async () => ({ default: withPhrase }), 'coffee/more': async () => ({ default: withPhrase }) }, WORLDS, {
      coffee: async () => {
        if (isBroken) throw new Error('no connection')
        loads++
        return { phrases: [phrase('hi')], audio: {} }
      },
    })
    await expect(loadLesson('coffee', 'talk')).rejects.toThrow('no connection')
    isBroken = false
    await loadLesson('coffee', 'talk')
    expect(getPhrase('coffee', 'hi')).toBeDefined()
    await loadLesson('coffee', 'more')
    expect(loads).toBe(1)
  })
  it('refuses damaged phrases', () => {
    expect(() => parsePhrases({ phrases: [{ id: 'x' }], audio: {} })).toThrow()
    expect(parsePhrases(undefined).size).toBe(0)
  })
})
