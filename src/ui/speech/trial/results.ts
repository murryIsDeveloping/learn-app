/** Turns what happened on the "Try speaking" screen into a few lines for a screenshot. */
import type { Consent } from '../consent.ts'
import type { SpeechEvent } from '../context.ts'
import { PROBLEM_TEXT } from '../problems.ts'

export interface TrialAnswers {
  /** Whether each graded exercise was right, by step type. */
  graded: Readonly<Record<string, boolean>>
  /** What the learner says about the voice of the app. */
  model: string | null
  consent: Consent
}

type EventOf<K extends SpeechEvent['kind']> = Extract<SpeechEvent, { kind: K }>

const times = (count: number) => (count === 1 ? 'once' : `${count} times`)
/** The box must fit in one screenshot. */
const MAX_TRIES = 12

/** One try with the speech service: what we need to set the limits of the judge. In the script of the service. */
function describeTry(event: EventOf<'checked' | 'problem'>): string {
  if (event.kind === 'problem') return `${event.say}: no answer, ${event.detail}`
  const { say, verdict, missed, guess, guesses, seconds } = event
  const parts = [verdict, missed.length > 0 && verdict === 'partly' ? `missed ${missed.join(' and ')}` : null, `guess ${guess} of ${guesses.length}`, `${seconds.toFixed(1)} s`]
  return `${say}: ${parts.filter((part) => part !== null).join(', ')}: ${guesses.slice(0, 3).join(' / ')}`
}

export function summariseTrial(events: readonly SpeechEvent[], answers: TrialAnswers): [label: string, value: string][] {
  const all = <K extends SpeechEvent['kind']>(kind: K) => events.filter((event): event is EventOf<K> => event.kind === kind)
  const problems = (isMine: (problem: string) => boolean) =>
    [...new Set(all('problem').filter(({ problem }) => isMine(problem)).map(({ problem, detail }) => `${PROBLEM_TEXT[problem].title}${detail === 'unknown' ? '' : ` (${detail})`}`))]
  const line = (good: string | null, bad: readonly string[], none: string) => [good, ...bad].filter((text) => text !== null).join('. ') || none

  const played = all('played').length
  const recorded = all('recorded')
  const last = recorded.at(-1)
  const tries = events.filter((event): event is EventOf<'checked' | 'problem'> => event.kind === 'checked' || (event.kind === 'problem' && event.problem.startsWith('check-')))
  const graded = (type: string) => (answers.graded[type] === undefined ? 'not tried' : answers.graded[type] ? 'right' : 'wrong')
  return [
    ['App voice', line(played > 0 ? `played ${times(played)}` : null, problems((problem) => problem === 'no-sound'), 'not played')],
    ['It sounded', answers.model ?? 'not answered'],
    ['Check me', answers.consent ?? 'not asked'],
    ...tries.slice(-MAX_TRIES).map((event, index): [string, string] => [`Try ${Math.max(0, tries.length - MAX_TRIES) + index + 1}`, describeTry(event)]),
    [
      'By ear',
      line(
        last ? `recorded ${times(recorded.length)}, last ${last.seconds.toFixed(1)} s, ${Math.round(last.bytes / 1000)} KB, ${last.type}, played back ${times(all('replayed').length)}` : null,
        problems((problem) => problem !== 'no-sound' && !problem.startsWith('check-')),
        'not tried',
      ),
    ],
    ['Questions', `pick ${graded('choice')}, build ${graded('build')}`],
  ]
}

export function describeDevice(device: { userAgent: string; isInstalled: boolean; isOnline: boolean }): string {
  const chrome = /Chrome\/(\d+)/.exec(device.userAgent)?.[1]
  return [
    chrome ? `Chrome ${chrome}` : 'not Chrome',
    /Android/.test(device.userAgent) ? 'Android' : 'not Android',
    device.isInstalled ? 'installed app' : 'browser tab',
    device.isOnline ? 'online' : 'offline',
  ].join(', ')
}
