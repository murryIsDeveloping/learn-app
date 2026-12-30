/** A home under a hill. Every lesson puts one thing in a room, and every boss finishes the room. */
import { count } from '../../lib/count.ts'
import { isResting } from '../rest.ts'
import type { FinishProps, Scene } from '../types.ts'
import { BurrowStage } from './BurrowStage.tsx'
import { roomLook, thingAt } from './furnish.ts'
import { JarNode } from './JarNode.tsx'
import { Kerfuffle } from './Kerfuffle.tsx'
import { digBurrow } from './rooms.ts'
import { Tuck } from './Tuck.tsx'
import { TUNNEL_LEANS, TunnelLine } from './TunnelLine.tsx'
import { WaterDial } from './WaterDial.tsx'
import { BURROW_LINES, BURROW_WORDS } from './words.ts'
import { YourBurrow } from './YourBurrow.tsx'

const HOME_MOODS = { lesson: undefined, boss: 'brave', nothing: 'cheer' } as const

/** Says what the picture shows. */
function News({ isFirst, data }: FinishProps) {
  const { rooms, newest } = digBurrow(data.units)
  if (!isFirst || !newest) return null
  const { name } = roomLook(newest.room).kind
  return (
    <p className="burrow-news">
      {newest.thing === null
        ? `The ${name} is finished. ${count(rooms.filter((room) => room.isDone).length, 'room is', 'rooms are')} ready now.`
        : `New in the ${name}: ${thingAt(newest.room, newest.thing).name}.`}
    </p>
  )
}

export const burrow: Scene = {
  className: 'scene-burrow palette-clay',
  bar: { light: '#f2e4cf', dark: '#20160f' },
  Guide: Tuck,
  QuietGuide: (props) => <Tuck isQuiet {...props} />,
  Rival: Kerfuffle,
  LessonMark: ({ status, size }) => <JarNode status={status} size={size} />,
  PathLine: TunnelLine,
  leans: TUNNEL_LEANS,
  hasStarsInTitle: true,
  DayMeter: WaterDial,
  HomePicture: ({ next, data }) => <BurrowStage use="home" data={data} mood={isResting(data.daysAway) ? undefined : HOME_MOODS[next]} />,
  CardPicture: ({ data }) => <BurrowStage use="card" data={data} />,
  FinishPicture: ({ kind, isFirst, isSmall, isQuiet = false, data }) => (
    <BurrowStage use={isSmall ? 'home' : 'finish'} data={data} mood="cheer" isNew={isFirst} isReview={kind === 'review'} isQuiet={isQuiet} />
  ),
  FinishNews: News,
  showcase: { title: 'Your burrow', Screen: YourBurrow },
  words: BURROW_WORDS,
  lines: BURROW_LINES,
}
