/** What this scene calls things, and what its characters say. Nothing here depends on the topic. */
import { count } from '../../lib/count.ts'
import type { Lines, Words } from '../types.ts'
import { carsFor, nextStation } from './journey.ts'
import { isResting } from '../rest.ts'

export const JOURNEY_WORDS: Words = {
  progress: ({ units }) => {
    const next = nextStation(units)
    return next === null ? 'end of the line' : `next stop ${next}`
  },
  dueTag: (due) => `${due} to say again`,
  homeNote: ({ daysAway }) => (isResting(daysAway) ? 'The train is waiting for you. You kept your seat.' : null),
  finished: 'stops',
  toDo: 'stops ahead',
  allFinished: 'End of the line',
  finishedStat: 'Stops',
  lessonDone: 'One stop further',
  bossDone: 'Boss beaten, station reached',
  unitDone: 'Stamp collected',
  levelNews: (before, after) => (carsFor(after) > carsFor(before) ? 'Your train has a new car' : null),
  goalReached: 'Lunch is packed',
  goalIcon: '🍱',
  allDone: { title: 'End of the line', text: 'Go back for missing stars, or check your tickets with a review.' },
  due: () => 'Tickets to check',
  dueCount: (due) => count(due, 'ticket to check', 'tickets to check'),
  dueText: 'Answer them again now and they stay valid for longer. Ones you missed come first.',
  nothingDue: 'All tickets are valid',
  reviewDone: 'All tickets checked',
  locked: 'The train has not come this far. Finish the stops before it first.',
  lockedTitle: 'Further down the line',
  lockedText: 'Finish the stops before this one and the train gets here.',
  bossIntro: (shields) => `Pera-Pera is on the platform and talks at full speed. Hold the conversation until it slows down. You have ${shields} shields, and each mistake breaks one.`,
  bossLost: 'Lost the thread',
  bossRetry: 'Take the next train',
}

export const JOURNEY_LINES: Lines = {
  right: ['All aboard!', 'Right on time.', 'Green light.', 'Yes. Doors closing.', 'Smooth ride.', 'Ticket punched.'],
  rightAgain: ['Caught the second train.', 'Back on track.', 'That one stays on schedule now.'],
  onFire: ['We are skipping stops!', 'This is an express now.', 'Hold on to your hat. I am.', 'Ahead of schedule!'],
  wrong: ['Not quite.', 'Wrong platform.', 'I got off there once too.', 'Small delay. Happens daily.', 'No, but good to know.'],
  taunts: {
    start: ['Blahblahblah, got that?', 'Oh, I can go faster.', 'I only breathe on Sundays.'],
    gloat: ['Ha! Too quick for you!', 'And I was just warming up!', 'Shall I say it faster?'],
    hit: ['Wait, you understood that?', 'Hey! I was talking!', 'Lucky guess.'],
    desperate: ['I... need... a pause...', 'Where was I?', 'Could you say that slower?'],
    beaten: ['Oh. A real chat. How nice.'],
  },
}
