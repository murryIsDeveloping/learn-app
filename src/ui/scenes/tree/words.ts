/** What this scene calls things, and what its characters say. Nothing here depends on the topic. */
import { count } from '../../lib/count.ts'
import type { Lines, Words } from '../types.ts'
import { newOnShelf } from './shelf.ts'
import { isResting } from '../rest.ts'

export const TREE_WORDS: Words = {
  progress: ({ units }) => count(units.reduce((sum, unit) => sum + unit.lessons.length, 0), 'sprig', 'sprigs'),
  dueTag: (due) => `${due} to water`,
  homeNote: ({ daysAway }) => (isResting(daysAway) ? 'Your tree is resting. It lost nothing.' : null),
  finished: 'sprigs',
  toDo: 'sprigs to grow',
  allFinished: 'Every bud is open',
  finishedStat: 'Sprigs',
  lessonDone: 'Sprig grown',
  finishTag: (stars) => (stars === 3 ? '+1 sprig, a full one' : '+1 sprig'),
  bossDone: 'Boss beaten, branch shaped',
  unitDone: 'Branch shaped',
  levelNews: (before, after) => {
    const names = newOnShelf(before, after).map((item) => item.name)
    return names.length > 0 ? `New on your shelf: ${names.join(', ')}` : null
  },
  goalReached: 'Full sun',
  goalIcon: '☀️',
  allDone: { title: 'Every bud is open', text: 'Go back for missing stars, or water the tree with a review.' },
  due: (due) => (due > 3 ? 'The soil is getting dry' : 'Time for a little water'),
  dueCount: (due) => `${count(due, 'root is', 'roots are')} thirsty`,
  dueText: 'Answer them again now and the tree stays green for longer. Ones you missed come first.',
  nothingDue: 'The soil is moist',
  reviewDone: 'Well watered',
  locked: 'Open the buds before it first.',
  lockedTitle: 'Still a closed bud',
  lockedText: 'Finish the lessons before this one and it opens.',
  bossIntro: (shields) => `The Tangle grew wild again. Find out what is wrong and cut with care. You have ${shields} shields, and each mistake breaks one.`,
  bossLost: 'Overgrown',
  bossRetry: 'Cut back and retry',
}

export const TREE_LINES: Lines = {
  right: ['Good cut.', 'That grew.', 'Rooted.', 'Yes. Slowly but surely.', 'Clean and calm.', 'Oh, a new leaf.'],
  rightAgain: ['It took root this time.', 'Second look, clean cut.', 'That one holds now.'],
  onFire: ['Look at it grow.', 'You have green fingers.', 'I had to stretch my neck for that.', 'Even I am hurrying now.'],
  wrong: ['Not quite.', 'Close, but no.', 'I made that cut once. In 1893.', 'It grows back. It always does.', 'No, but good to know.'],
  taunts: {
    start: ['More shoots. More!', 'Nobody has cut me in years.', 'Good luck finding my trunk.'],
    gloat: ['Ha! I grew another one.', 'Wrong branch!', 'I do love a hasty cut.'],
    hit: ['Hey! I was growing that!', 'Ow! My favourite twig!', 'Lucky snip.'],
    desperate: ['Not the crown!', 'I can feel a breeze!', 'We could leave it messy?'],
    beaten: ['Oh. That is... lighter.'],
  },
}
