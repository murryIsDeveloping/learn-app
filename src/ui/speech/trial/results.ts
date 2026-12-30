/** Turns what happened on the "Try speaking" screen into a few lines for a screenshot. */
import type { SpeechEvent } from '../context.ts'
import { PROBLEM_TEXT } from '../problems.ts'

export interface TrialAnswers {
  /** Whether each graded exercise was right, by step type. */
  graded: Readonly<Record<string, boolean>>
  /** What the learner says about the sound. */
  model: string | null
  mine: string | null
  isCheckOn: boolean
}

type EventOf<K extends SpeechEvent['kind']> = Extract<SpeechEvent, { kind: K }>

const times = (count: number) => (count === 1 ? 'once' : `${count} times`)

export function summariseTrial(events: readonly SpeechEvent[], answers: TrialAnswers): [label: string, value: string][] {
  const all = <K extends SpeechEvent['kind']>(kind: K) => events.filter((event): event is EventOf<K> => event.kind === kind)
  const problems = (isMine: (problem: string) => boolean) =>
    [...new Set(all('problem').filter(({ problem }) => isMine(problem)).map(({ problem, detail }) => `${PROBLEM_TEXT[problem].title}${detail === 'unknown' ? '' : ` (${detail})`}`))]
  const line = (good: string | null, bad: readonly string[], none: string) => [good, ...bad].filter((text) => text !== null).join('. ') || none

  const played = all('played').length
  const recorded = all('recorded')
  const last = recorded.at(-1)
  const checks = all('checked').map(({ say, heard, of, missed }) => `${say}: ${heard} of ${of}${missed.length > 0 ? `, missed ${missed.join(' and ')}` : ''}`)
  const graded = (type: string) => (answers.graded[type] === undefined ? 'not tried' : answers.graded[type] ? 'right' : 'wrong')
  return [
    ['App voice', line(played > 0 ? `played ${times(played)}` : null, problems((problem) => problem === 'no-sound'), 'not played')],
    ['It sounded', answers.model ?? 'not answered'],
    [
      'Recording',
      line(
        last ? `worked ${times(recorded.length)}, last ${last.seconds.toFixed(1)} s, ${Math.round(last.bytes / 1000)} KB, ${last.type}` : null,
        problems((problem) => problem !== 'no-sound' && !problem.startsWith('check-')),
        'not tried',
      ),
    ],
    ['Heard myself', all('replayed').length > 0 ? times(all('replayed').length) : 'no'],
    ['I sounded', answers.mine ?? 'not answered'],
    ['Understood', line(checks.join('. ') || null, problems((problem) => problem.startsWith('check-')), answers.isCheckOn ? 'on, not tried' : 'off')],
    ['Fill the gap', graded('blank')],
    ['Build it', graded('build')],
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
