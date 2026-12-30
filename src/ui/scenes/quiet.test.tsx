// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createSession, submitAnswer } from '../../engine/index.ts'
import { applyTheme, holdQuiet } from '../lib/theme.ts'
import { bossWords, QuietContext, useQuietPage } from '../lib/tone.tsx'
import { BossBanner } from '../player/BossBanner.tsx'
import { all, renderWithStore, render } from '../test-tools.tsx'
import { quietSceneOf, sceneOf } from './index.ts'
import { SCENES } from '../../content/schema.ts'
import { calmMood } from './quiet.tsx'

const stage = { units: [], due: 0, daysAway: 0, day: '2026-07-10', timeZone: 'UTC', level: 1, look: {} } as const

afterEach(() => {
  document.body.innerHTML = ''
})

describe.each(SCENES)('%s in a serious lesson', (id) => {
  const scene = sceneOf({ scene: id })
  const quiet = quietSceneOf(scene)
  it('has no rival, no taunts and nobody who cheers', () => {
    const { Rival, Guide, FinishPicture } = quiet
    render(<><Rival mood="gloat" /><Guide mood="cheer" /><Guide mood="oops" /><FinishPicture kind="boss" isFirst isSmall={false} isQuiet data={stage} /></>)
    expect(all('.rival, .is-beaten, .guide.is-cheer, .guide.is-oops, .is-lifting')).toEqual([])
    expect(Object.values(quiet.lines.taunts).flat().join('')).toBe('')
    expect(quiet.words.bossDone.toLowerCase()).not.toContain('boss')
    expect(quiet.words.bossIntro(3)).toContain('3 shields')
  })
  it('is the same every time, or React would start its guide anew', () => {
    expect(quietSceneOf(scene)).toBe(quiet)
    expect(quiet.words.due(3)).toBe(scene.words.due(3))
    expect(quiet.HomePicture).toBe(scene.HomePicture)
  })
})

it('keeps the moods that are calm anyway', () => {
  expect((['think', 'sleep', 'cheer', 'sad', undefined] as const).map(calmMood)).toEqual(['think', 'sleep', 'idle', 'idle', 'idle'])
})
it('does not call the end of a serious unit a boss', () => {
  expect(Object.values(bossWords(true)).join(' ')).not.toMatch(/boss|beat/i)
  expect(bossWords(false).open).toBe('Face the boss')
})
it('shows shields, and nobody who taunts', () => {
  const session = submitAnswer(createSession('boss', [{ key: 'a', graded: true }, { key: 'b', graded: true }]), false)
  renderWithStore(<QuietContext value><BossBanner name="Water check" session={session} correct={false} seed={1} /></QuietContext>)
  expect(all('.check-banner')[0]?.textContent).toBe('Water check')
  expect(all('[role="img"]')[0]?.getAttribute('aria-label')).toBe('2 of 3 shields left')
  expect(all('.rival, .boss-banner')).toHaveLength(0)
})
it('has calm colours around a serious lesson, and only there', () => {
  const Page = ({ isQuiet }: { isQuiet: boolean }) => {
    useQuietPage(isQuiet)
    return null
  }
  const tone = () => document.documentElement.dataset['tone']
  const page = render(<Page isQuiet={false} />)
  expect(tone()).toBeUndefined()
  page.rerender(<Page isQuiet />)
  expect(tone()).toBe('quiet')
  page.rerender(<Page isQuiet={false} />)
  expect(tone()).toBeUndefined()
  page.rerender(<Page isQuiet />)
  page.unmount()
  expect(tone()).toBeUndefined()
})
it('keeps calm colours until everyone who asked for them is gone, also when the theme changes', () => {
  document.head.innerHTML = '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="">'
  // happy-dom does not know this one.
  Object.assign(document.querySelector('meta')!, { media: '(prefers-color-scheme: dark)' })
  const color = () => document.querySelector<HTMLMetaElement>('meta')!.content
  const { bar } = sceneOf({ scene: 'burrow' })
  const letGo = holdQuiet()
  const letGoToo = holdQuiet()
  applyTheme('light', { className: 'x', bar })
  expect([document.documentElement.dataset['tone'], color()]).toEqual(['quiet', '#e7eaeb'])
  letGo()
  expect(document.documentElement.dataset['tone']).toBe('quiet')
  letGoToo()
  expect([document.documentElement.dataset['tone'], color()]).toEqual([undefined, bar.light])
})
