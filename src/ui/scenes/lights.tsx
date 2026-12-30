/** Lamps in the dark. Bobbin lights them, the Snuffer puts them out. */
import type { CSSProperties } from 'react'
import { Lamp, Mascot, Moon, Snuffer } from '../components/Mascot.tsx'
import { count } from '../lib/count.ts'
import { silent } from './GuideFace.tsx'
import { lampString } from './lights-card.ts'
import type { Scene } from './types.ts'

const HOME_MOODS = { lesson: 'idle', boss: 'brave', nothing: 'cheer' } as const

export const lights: Scene = {
  className: 'scene-lights',
  bar: { light: '#e4e6f2', dark: '#14122b' },
  Guide: ({ mood = 'idle', ...props }) => <Mascot mood={silent(mood)} {...props} />,
  Rival: Snuffer,
  LessonMark: ({ status, size }) => <Lamp lit={status === 'completed'} size={size} />,
  PathLine: ({ points }) =>
    points.slice(1).map((to, index) => {
      const from = points[index]
      return from && <path key={index} className={from.isDone ? 'is-walked' : ''} d={`M${from.x} ${from.y}C${from.x} ${from.y + 66} ${to.x} ${to.y - 66} ${to.x} ${to.y}`} />
    }),
  leans: [-62, 44, 84, 6, -72, -28, 60],
  hasStarsInTitle: false,
  DayMeter: Moon,
  HomePicture: ({ next }) => (
    <div className="hero-scene">
      <span className="hero-lamp"><Lamp lit={next === 'nothing'} size={74} /></span>
      <span className="hero-bobbin"><Mascot mood={HOME_MOODS[next]} size={122} /></span>
    </div>
  ),
  CardPicture: ({ data }) => (
    <div className="lights-card">
      <svg viewBox="0 0 380 172" preserveAspectRatio="none"><path d="M0 16Q190 86 380 16" /></svg>
      {lampString(data.units).map((isLit, index, lamps) => {
        const at = 0.07 + (index / lamps.length) * 0.76
        return <span key={index} style={{ left: `${at * 100}%`, top: 16 + Math.sin(at * Math.PI) * 26 }}><Lamp lit={isLit} size={44} /></span>
      })}
      <Mascot size={100} />
    </div>
  ),
  FinishPicture: ({ kind, isSmall, isQuiet }) => (
    <>
      {kind === 'boss' && !isQuiet ? (
        <>
          <span className="relit" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((n) => <span key={n} style={{ '--i': n } as CSSProperties}><Lamp lit size={34} /></span>)}
          </span>
          <Snuffer mood="beaten" size={112} />
        </>
      ) : (
        <Lamp lit size={78} />
      )}
      <Mascot mood={isQuiet ? 'idle' : 'cheer'} size={isSmall ? 122 : 150} />
    </>
  ),
  words: {
    progress: ({ units }) => {
      const lit = units.reduce((sum, unit) => sum + unit.lessons.length, 0)
      return `${count(lit, 'lamp', 'lamps')} lit`
    },
    dueTag: (due) => `${due} to review`,
    finished: 'lit',
    toDo: 'lamps to light',
    allFinished: 'All lit',
    finishedStat: 'Lamps lit',
    lessonDone: 'Lamp lit',
    bossDone: 'Boss beaten',
    goalReached: 'Full moon',
    goalIcon: '🌕',
    allDone: { title: 'Every lamp is lit', text: 'Go back for missing stars, or keep them bright with a review.' },
    due: (due) => (due === 1 ? 'A lamp is flickering' : 'Lamps are flickering'),
    dueCount: (due) => `${count(due, 'lamp is', 'lamps are')} flickering`,
    dueText: 'Answer them again now and they burn for longer next time. Ones you missed come first.',
    nothingDue: 'Nothing is flickering',
    reviewDone: 'Still burning bright',
    locked: 'Light the lamps before it to open this one.',
    lockedTitle: 'Still in the dark',
    lockedText: 'Finish the lessons before this one to light the way.',
    bossIntro: (shields) => `The Snuffer is back, and it wants every light in this unit. You have ${shields} shields, and each mistake breaks one.`,
    bossLost: 'Lights out',
    bossRetry: 'Relight and retry',
  },
  lines: {
    right: ['Lit!', 'Nailed it.', 'Bright, that.', 'Yes. That one.', 'Spot on.', 'Oh, lovely.'],
    rightAgain: ['Got it this time.', 'Second look, clean hit.', 'That one stays lit now.'],
    onFire: ['You are glowing.', 'I need sunglasses.', 'Someone stop this person.', 'Too bright. Keep going.'],
    wrong: ['Not quite.', 'Close, but no.', 'I flew into that one too.', 'Bonk. Happens to moths daily.', 'Nope, but good to know.'],
    taunts: {
      start: ['Such a lot of light. For now.', 'I can put that out.', 'One pinch and it is dark.'],
      gloat: ['Ha! Darker already.', 'Pinch. Gone.', 'I do love a mistake.'],
      hit: ['Ow! My rim!', 'Hey! That was hot!', 'Lucky spark.'],
      desperate: ['No, no, too bright!', 'We can share the dark!', 'I never liked this room.'],
      beaten: ['It is so... bright...'],
    },
  },
}
