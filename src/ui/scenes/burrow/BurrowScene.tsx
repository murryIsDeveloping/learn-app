import { noise } from '../../lib/noise.ts'
import { disc } from '../../lib/shapes.ts'
import { roomAt, ROOM_HEIGHT, roomsIn, rowOf, ROW_HEIGHT, TOP, WIDTH, type View } from './plan.ts'
import { Room } from './Room.tsx'
import { firstToCheck, type BurrowRoom, type NewestSpot } from './rooms.ts'

const STONES_PER_ROW = 14
const stonesIn = (row: number) =>
  Array.from({ length: STONES_PER_ROW }, (_, index) => disc(WIDTH * noise('x', row, index), TOP + ROW_HEIGHT * (row + noise('y', row, index)), 2 + 4 * noise('r', row, index))).join('')

/** The hill, the hatch and what sticks out of the ground. */
function Hill({ isResting }: { isResting: boolean }) {
  return (
    <g>
      <rect className="hill-sky" y="-200" width={WIDTH} height={TOP + 200} />
      <circle className="hill-sun" cx="322" cy="2" r="14" />
      <path className="hill-cloud" d="M40-8c4-10 20-10 23 0 10-2 16 9 7 14H33c-9-3-4-15 7-14Z" />
      <path className="hill" d={`M-4 ${TOP - 8}C50 ${TOP - 40} 90 ${TOP - 34} 130 ${TOP - 22}s120-30 254 8v18H-4z`} />
      <path className="hatch-handle" d="M123 34q7-10 14 0" /><path className="hatch is-low" d="M116 43h28v12h-28z" /><rect className="hatch" x="112" y="34" width="36" height="9" rx="4" />
      <path className="periscope is-outline" d="M196 50V22h12" /><path className="periscope" d="M196 50V22h12" /><circle className="periscope-eye" cx="210" cy="22" r="6" />
      <path className="hill-trunk" d="M246 46h5V32h-5z" /><circle className="hill-tree" cx="248" cy="22" r="13" />
      <path className="windsock-pole" d="M292 48V24" />
      <path className="windsock" d={isResting ? 'M292 24l7 3-4 18z' : 'M292 24l20 4-20 6z'} />
    </g>
  )
}

/** A part of the burrow, or all of it. Only what is in view is drawn. */
export function BurrowScene({ rooms, view, due = 0, isChecked = false, fresh = null, isResting = false, label }: {
  rooms: readonly BurrowRoom[]
  view: View
  /** Questions to review. Each puts a note in a room. */
  due?: number
  /** Right after a review: ticks instead of notes. */
  isChecked?: boolean
  /** What just came, to light it up. */
  fresh?: NewestSpot | null
  isResting?: boolean
  /** Without one it is decoration. */
  label?: string
}) {
  const next = roomAt(rooms.length)
  const bottom = view.y + view.height
  const toCheck = firstToCheck(rooms.length, due)
  const ladderEnd = next.y + ROOM_HEIGHT - 2
  const rows = Array.from({ length: rowOf(rooms.length) + 3 }, (_, row) => row).filter((row) => TOP + row * ROW_HEIGHT < bottom && TOP + (row + 1) * ROW_HEIGHT > view.y)
  const rungs = Array.from({ length: Math.floor((ladderEnd - TOP + 12) / 11) }, (_, index) => TOP - 12 + index * 11).filter((y) => y > view.y - 11 && y < bottom)
  return (
    <svg
      className={`scene-view burrow ${isResting ? 'is-resting' : ''}`}
      viewBox={`0 ${view.y} ${WIDTH} ${view.height}`}
      preserveAspectRatio="xMidYMax slice"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <rect className="earth" y={TOP - 16} width={WIDTH} height={bottom} />
      <path className="earth-stones" d={rows.map(stonesIn).join('')} />
      {view.y < TOP && <Hill isResting={isResting} />}
      <path className="next-room" d={`M${next.x + 8} ${next.y + 6}h92v68h-92z`} />
      <path className="shaft" d={`M121 ${TOP - 20}h18V${ladderEnd}h-18z`} />
      <path className="ladder" d={rungs.map((y) => `M123 ${y}h14`).join('')} />
      {roomsIn(view, rooms.length).map((index) => {
        const room = rooms[index]
        const isHere = fresh?.room === index
        return room && (
          <Room
            key={index}
            index={index}
            room={room}
            fresh={isHere ? fresh.thing : null}
            isFinishing={isHere && fresh.thing === null}
            check={isChecked ? 'done' : index >= toCheck ? 'due' : null}
            isResting={isResting}
          />
        )
      })}
    </svg>
  )
}
