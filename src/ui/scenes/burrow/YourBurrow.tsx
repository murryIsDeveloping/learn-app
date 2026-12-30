import { useRef } from 'react'
import { Icon } from '../../components/Icon.tsx'
import { capital } from '../../lib/count.ts'
import { prefersReducedMotion } from '../../lib/motion.ts'
import { isResting } from '../rest.ts'
import type { ScreenProps } from '../types.ts'
import { BurrowScene } from './BurrowScene.tsx'
import { describeBurrow, listThings } from './describe.ts'
import { roomLook } from './furnish.ts'
import { wholeView } from './plan.ts'
import { countThings, digBurrow } from './rooms.ts'
import { Tuck } from './Tuck.tsx'

/** From here on the end of the burrow is far below the top of the screen. */
const DEEP = 10

/** All of the burrow, and what is in every room. */
export function YourBurrow({ data }: ScreenProps) {
  const { rooms } = digBurrow(data.units)
  const isAsleep = isResting(data.daysAway)
  const list = useRef<HTMLHeadingElement>(null)
  const goDown = () => {
    list.current?.focus({ preventScroll: true })
    list.current?.scrollIntoView({ block: 'end', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
  return (
    <>
      <dl className="stats burrow-facts">
        <div><dt>Things</dt><dd>{countThings(rooms)}</dd></div>
        <div><dt>Rooms</dt><dd>{rooms.length}</dd></div>
        <div><dt>Finished</dt><dd>{rooms.filter((room) => room.isDone).length}</dd></div>
      </dl>
      {rooms.length >= DEEP && <button type="button" className="button is-quiet burrow-down" onClick={goDown}>To the newest room<Icon name="down" size={18} /></button>}
      <div className="burrow-whole">
        <BurrowScene rooms={rooms} view={wholeView(rooms.length)} due={data.due} isResting={isAsleep} label={describeBurrow(rooms, isAsleep)} />
        <Tuck size={74} mood={isAsleep ? 'sleep' : 'idle'} />
      </div>
      {rooms.length > 0 && (
        <>
          <h2 ref={list} tabIndex={-1} className="section-title">In every room</h2>
          <ul className="room-list">
            {rooms.map((room, index) => ({ room, index })).toReversed().map(({ room, index }) => (
              <li key={index}>
                <strong>{index + 1}. {capital(roomLook(index).kind.name)}</strong>
                <small>{room.title}{room.part > 0 && `, room ${room.part + 1}`}{!room.isDone && ', not finished yet'}</small>
                {room.things > 0 && <p>{capital(listThings(index, room.things))}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
