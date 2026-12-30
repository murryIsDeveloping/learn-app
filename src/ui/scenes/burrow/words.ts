/** What this scene calls things, and what its characters say. Nothing here depends on the topic. */
import { count } from '../../lib/count.ts'
import type { Lines, Words } from '../types.ts'
import { isResting } from '../rest.ts'
import { countThings, digBurrow } from './rooms.ts'

export const BURROW_WORDS: Words = {
  progress: ({ units }) => {
    const { rooms } = digBurrow(units)
    return rooms.length === 0 ? 'a hill to dig in' : `${count(countThings(rooms), 'thing', 'things')} in ${count(rooms.length, 'room', 'rooms')}`
  },
  dueTag: (due) => `${due} to check`,
  homeNote: ({ daysAway }) => (isResting(daysAway) ? 'Your burrow is asleep. Everything stayed safe and dry.' : null),
  finished: 'done',
  toDo: 'lessons to do',
  allFinished: 'All done',
  finishedStat: 'Lessons done',
  lessonDone: 'Lesson done',
  finishTag: () => '+1 for your burrow',
  bossDone: 'Boss beaten, room finished',
  unitDone: 'Room finished',
  goalReached: 'The barrel is full',
  goalIcon: '💧',
  allDone: { title: 'Every room is ready', text: 'Go back for missing stars, or check your shelves with a review.' },
  due: () => 'Time to check your shelves',
  dueCount: (due) => count(due, 'thing to check', 'things to check'),
  dueText: 'Answer them again now and they keep for longer. Ones you missed come first.',
  nothingDue: 'Everything is fresh',
  reviewDone: 'All checked and fresh',
  locked: 'There is earth in the way. Finish the lessons before it first.',
  lockedTitle: 'Not dug yet',
  lockedText: 'Finish the lessons before this one and the tunnel gets here.',
  bossIntro: (shields) => `The Kerfuffle is here, and everyone is panicking at once. Keep calm and answer one thing at a time. You have ${shields} shields, and each mistake breaks one.`,
  bossLost: 'What a kerfuffle',
  bossRetry: 'Breathe and retry',
}

export const BURROW_LINES: Lines = {
  right: ['Into the burrow!', 'Snug.', 'That goes on the shelf.', 'Yes. Good to know.', 'Solid as a saucepan.', 'Packed and ready.'],
  rightAgain: ['Second try, still counts.', 'Now it sticks.', 'Found it at the back of the shelf.'],
  onFire: ['My saucepan is rattling!', 'We need more shelves.', 'Calm and quick. I like it.', 'Nothing can surprise you.'],
  wrong: ['Not quite.', 'Close, but no.', 'I bumped my helmet on that one too.', 'Dust off, dig on.', 'No, but good to know.'],
  taunts: {
    start: ['Everybody run! In circles!', 'Did you hear that? DID YOU?', 'No plan! No plan! No plan!'],
    gloat: ['See? Chaos!', 'Panic, everyone!', 'Louder! Run faster!'],
    hit: ['Hey! That was... sensible.', 'Who said that so calmly?', 'My bell!'],
    desperate: ['Why is nobody shouting?', 'It is getting so quiet...', 'Maybe one small scream?'],
    beaten: ['Oh. That is... quite nice.'],
  },
}
