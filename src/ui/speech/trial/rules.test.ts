import { join } from 'node:path'
import { expect, it } from 'vitest'
import { readAudioFolder } from '../../../../scripts/lib/read-audio.ts'
import { phraseSchema, stepSchema, type Lesson } from '../../../content/schema.ts'
import { z } from '../../../content/zod.ts'
import { checkCanFail, checkPositionReferences, checkTextLengths } from '../../../content/validate.ts'
import { checkSpeech } from '../../../content/validate-speech.ts'
import content from './trial.json' with { type: 'json' }

it('the test exercises follow the rules of a module, licence included', () => {
  const { folder, unexpected } = readAudioFolder(join(import.meta.dirname, 'audio'), 'audio')
  const lesson = { steps: content.steps.map((step) => stepSchema.parse(step)) } as unknown as Lesson
  const files = { folder: 'trial', path: '.', lessons: [{ name: 'trial', path: 'trial.json' }], audio: folder }
  const module = { phrases: z.array(phraseSchema).parse(content.phrases), audioCredit: content.audioCredit }
  expect(unexpected).toEqual([])
  expect(checkSpeech(files, module, new Map([['trial', lesson]]))).toEqual([])
  expect([checkTextLengths, checkPositionReferences, checkCanFail].flatMap((check) => check(lesson))).toEqual([])
})
