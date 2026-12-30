import { disc } from '../../lib/shapes.ts'
import { FLOOR, needsShelf, placeOf, roomLook, SHELF, thingAt, type Wallpaper } from './furnish.ts'
import { roomAt, ROOM_HEIGHT as HEIGHT, ROOM_WIDTH as WIDTH } from './plan.ts'
import type { BurrowRoom } from './rooms.ts'

const FINISHED = `M9 0h${WIDTH - 18}q9 0 9 9v${HEIGHT - 12}q0 3-3 3H3q-3 0-3-3V9q0-9 9-9z`
/** Dug by hand. */
const ROUGH = 'M7 5l16-5 18 3 20-3 22 4 17-1 7 9-2 22 3 20-3 26H1l2-26-3-21 2-20z'

const across = (step: number, draw: (x: number) => string) =>
  Array.from({ length: Math.floor((WIDTH - 8) / step) }, (_, index) => draw(4 + step / 2 + index * step)).join('')
const PAPERS: Record<Wallpaper, string> = {
  stripes: across(18, (x) => `M${x + 5} 3v74`),
  dots: [12, 28, 44, 60].map((y, row) => across(16, (x) => `M${x - 2 + (row % 2) * 8} ${y}h.1`)).join(''),
  planks: 'M3 14h102M3 28h102M3 42h102M3 56h102M3 70h102',
  waves: [12, 30, 48, 66].map((y) => `M6 ${y}q6-7 12 0t12 0 12 0 12 0 12 0 12 0 12 0 12 0`).join(''),
}
const RAYS = Array.from({ length: 10 }, (_, index) => {
  const angle = (index * Math.PI) / 5
  const at = (radius: number) => `${(Math.cos(angle) * radius).toFixed(1)} ${(Math.sin(angle) * radius - 14).toFixed(1)}`
  return `M${at(28)}L${at(34)}`
}).join('')

export interface RoomProps {
  index: number
  room: BurrowRoom
  /** The place of a thing that just came. */
  fresh?: number | null
  /** The boss of the unit was beaten just now. */
  isFinishing?: boolean
  /** A note to check it, or the tick after that. */
  check?: 'due' | 'done' | null
  isResting?: boolean
}

export function Room({ index, room, fresh = null, isFinishing = false, check = null, isResting = false }: RoomProps) {
  const { x, y } = roomAt(index)
  const { wall, wallpaper } = roomLook(index)
  const shape = room.isDone ? FINISHED : ROUGH
  return (
    <g className={`room ${room.isDone ? 'is-done' : ''} ${isFinishing ? 'is-finishing' : ''}`} transform={`translate(${x} ${y})`}>
      <path className="room-earth" d={shape} />
      {room.isDone ? (
        <>
          <g className="room-walls">
            <path d={FINISHED} fill={wall} />
            <path className={`wallpaper is-${wallpaper}`} d={PAPERS[wallpaper]} />
          </g>
          <path className="room-floor" d={`M2 ${FLOOR}h${WIDTH - 4}`} />
          <path className="room-frame" d="M47 45h15v11H47z" /><path className="room-picture" d="M49.5 53.5l3.5-4 2 2 2-3 2.500 5z" />
        </>
      ) : (
        <path className="room-cracks" d="M12 52l7-6M92 50l6 7M48 58l8-5M66 14l7 4" />
      )}
      <path className="room-edge" d={shape} />
      {(room.isDone || needsShelf(room.things)) && <><path className="room-shelf is-outline" d={`M7 ${SHELF + 2}h${WIDTH - 14}`} /><path className="room-shelf" d={`M7 ${SHELF + 2}h${WIDTH - 14}`} /></>}
      {Array.from({ length: room.things }, (_, place) => {
        const at = placeOf(index, place)
        return (
          <g key={place} transform={`translate(${at.x} ${at.y}) scale(${at.y === SHELF ? 0.88 : 0.98})`}>
            <g className={place === fresh ? 'thing is-fresh' : 'thing'}>
              {place === fresh && <><path className="thing-glow" d={disc(0, -14, 23)} /><path className="thing-rays" d={RAYS} /></>}
              {thingAt(index, place).shapes.map((part, order) => <path key={order} d={part.d} fill={part.fill ?? 'none'} stroke={part.line} strokeWidth={part.width} />)}
            </g>
          </g>
        )
      })}
      {room.isDone && <g className="room-lamp"><path className="room-light" d="M49 10L30 34h48L59 10z" /><path className="room-cord" d="M54 1v5" /><path className="room-shade" d="M48 11a6 6 0 0 1 12 0z" /></g>}
      {isResting && <path className="room-dark" d={shape} />}
      {check === 'due' && <g className="room-note"><path className="room-cord" d="M99 38v6" /><path className="room-paper" d="M92 44h14v16H92z" /><path className="room-writing" d="M95 49h8M95 54h5" /></g>}
      {check === 'done' && <g transform="translate(97 52)"><g className="room-tick"><circle r="9" /><path d="M-4 0l3 3 5-6" /></g></g>}
    </g>
  )
}
