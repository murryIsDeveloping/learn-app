import type { Progress } from '../../src/engine/progress.ts'
import { continueSession, createSession, submitAnswer, type Session, type SessionKind } from '../../src/engine/session.ts'

/**
 * A learner in the middle of things. Every number is different and nothing is empty or zero, so a
 * value that is dropped, reset, swapped or doubled shows up. Prefer this to EMPTY_PROGRESS.
 */
export const SEASONED: Progress = {
  xp: 120,
  lessons: {
    'coffee/taste': { stars: 2, completions: 3, losses: 0, firstCompletedAt: 1000 },
    'coffee/basics-boss': { stars: 2, completions: 1, losses: 4, firstCompletedAt: 1500 },
    'tea/steeping': { stars: 1, completions: 2, losses: 0, firstCompletedAt: 1700 },
  },
  streak: { current: 4, best: 9, freezes: 1, lastDay: '2026-05-09', lastTimeZone: 'Europe/London' },
  days: {
    '2026-05-08': { xp: 31, lessons: 2, reviews: 1, correct: 12, perfects: 1, goodRuns: 2, bestCombo: 7 },
    '2026-05-10': { xp: 5, lessons: 2, reviews: 3, correct: 4, perfects: 1, goodRuns: 1, bestCombo: 2 },
  },
  badges: { 'first-steps': 1000, 'streak-3': 1100, 'module/juice': 2000 },
  review: {
    'coffee/taste/s2': { box: 3, dueDay: '2026-05-10', lastDay: '2026-05-03', misses: 2 },
    'coffee/taste/s4': { box: 2, dueDay: '2026-05-12', lastDay: '2026-05-09', misses: 1 },
    'tea/steeping/s2': { box: 4, dueDay: '2026-05-20', lastDay: '2026-05-06', misses: 5 },
  },
  totals: { correct: 50, perfects: 3, bestCombo: 8, reviews: 11, questDays: 2, comebacks: 6 },
  settings: { dailyGoal: 40, sound: true, haptics: false },
  missions: { 'coffee/taste': { doneAt: 1200 }, 'tea/steeping': { doneAt: null } },
  bookmarks: {
    k7m2q: { module: 'coffee', lesson: 'taste', step: 's2', question: 'What if the water is hotter?', createdAt: 1300 },
    abc23: { module: 'tea', lesson: 'steeping', step: null, question: '', createdAt: 1400 },
  },
  countedRuns: ['run-a', 'run-b'],
}

/**
 * Plays a session to its end. Steps are written as "c" (card) or "q" (question) and get the keys
 * prefix/s1, prefix/s2... Answers are "y" or "n" in the order given, and right once they run out.
 */
export function playSession(kind: SessionKind, steps: string, answers = '', prefix = 'coffee/taste'): Session {
  let session = createSession(
    kind,
    [...steps].map((step, index) => ({ key: `${prefix}/s${index + 1}`, graded: step === 'q' })),
  )
  const queue = [...answers]
  // A session that gets stuck should fail the test at once, not hang it.
  for (let moves = 0; session.phase !== 'won' && session.phase !== 'lost'; moves++) {
    if (moves > 200) throw new Error('The session never ends')
    const isQuestion = session.phase === 'showing' && session.queue[0]?.graded
    session = isQuestion ? submitAnswer(session, queue.shift() !== 'n') : continueSession(session)
  }
  return session
}
