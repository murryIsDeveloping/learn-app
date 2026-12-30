/** A train ride. Every unit ends at a station, and every station has a stamp. */
import type { Scene, ScreenProps } from '../types.ts'
import { dayAndMonth } from '../../lib/day-and-month.ts'
import { isResting } from '../rest.ts'
import { stationOf, stationOrder } from './journey.ts'
import { JourneyStage } from './JourneyStage.tsx'
import { LINE_LEANS } from './line.ts'
import { LunchDial } from './LunchDial.tsx'
import { PeraPera } from './PeraPera.tsx'
import { Pon } from './Pon.tsx'
import { RailLine } from './RailLine.tsx'
import { NewStamp, StampBook } from './StampBook.tsx'
import { StationSign } from './StationSign.tsx'
import { StopNode } from './StopNode.tsx'
import { JOURNEY_LINES, JOURNEY_WORDS } from './words.ts'

const HOME_MOODS = { lesson: undefined, boss: 'brave', nothing: 'cheer' } as const

function Book({ data }: ScreenProps) {
  const stations = stationOrder(data.units)
  const have = stations.filter((unit) => unit.doneAt !== null).length
  return (
    <>
      <p className="book-count">{have} of {stations.length} stations</p>
      <StampBook places={stations.map((unit) => ({ ...stationOf(unit), title: unit.title, collected: unit.doneAt === null ? null : dayAndMonth(unit.doneAt, data.timeZone) }))} />
    </>
  )
}

export const journey: Scene = {
  className: 'scene-journey palette-coast',
  bar: { light: '#d9e9f1', dark: '#0b1d2b' },
  Guide: Pon,
  Rival: PeraPera,
  LessonMark: ({ status }) => <StopNode status={status} />,
  PathLine: RailLine,
  leans: LINE_LEANS,
  hasStarsInTitle: true,
  UnitSign: ({ unit, previous, next, isLocked }) => (
    <StationSign place={stationOf(unit).place} local={unit.place?.local} previous={previous && stationOf(previous).place} next={next && stationOf(next).place} isLocked={isLocked} />
  ),
  DayMeter: LunchDial,
  HomePicture: ({ next, data }) => {
    const isWaiting = isResting(data.daysAway)
    return <JourneyStage use="home" level={data.level} isResting={isWaiting} mood={isWaiting ? undefined : HOME_MOODS[next]} />
  },
  CardPicture: ({ data }) => <JourneyStage use="card" level={data.level} isResting={isResting(data.daysAway)} />,
  FinishPicture: ({ kind, isSmall, isQuiet, data }) => <JourneyStage use={isSmall ? 'home' : 'finish'} mood={isQuiet ? 'idle' : 'cheer'} level={data.level} isStation={kind === 'boss' && !isQuiet} />,
  FinishNews: ({ kind, isFirst, data }) => {
    if (kind !== 'boss' || !isFirst) return null
    const stations = stationOrder(data.units)
    const have = stations.filter((unit) => unit.doneAt !== null).length
    const latest = stations[have - 1]
    const next = data.units.find((unit) => unit.doneAt === null)
    return latest ? <NewStamp place={{ ...stationOf(latest), number: have }} have={have} total={stations.length} next={next ? stationOf(next).place : null} /> : null
  },
  showcase: { title: 'Stamp book', Screen: Book },
  words: JOURNEY_WORDS,
  lines: JOURNEY_LINES,
}
