import { useId, type ReactNode } from 'react'
import { DRAWING_WIDTH, layoutDrawing, leafWidth, PIN_RADIUS, pinnedIds, type AxisPoint, type Layout, type PlacedMark } from '../../content/drawing.ts'
import type { Step, VisualOf } from '../../content/index.ts'
import { RichText } from '../components/RichText.tsx'
import type { Mark } from '../steps/Verdict.tsx'
import { arrowPath, boxPath, bushPath, coilPath, cutLine, grains, leafPath, leafSpots, leafVeins, ovalPath, stemPath, stemShade, toothedLeafPath } from './drawing-paths.ts'
import { ToneBadge } from './tone.tsx'

type Drawing = VisualOf<'drawing'>
type Part = Drawing['parts'][number]
type PartOf<S extends Part['shape']> = Extract<Part, { shape: S }>

/** A mark that belongs to a hotspot or an option. */
export interface Pin {
  sign: string
  /** The sign is an emoji. */
  isIcon?: boolean
  state?: 'picked' | 'found' | 'right' | 'wrong' | 'missed' | undefined
}

/** The drawing of a step when its hotspots or options can be tapped in it. Otherwise null. */
export function pinnedDrawing(step: Step): Drawing | null {
  return step.visual?.kind === 'drawing' && pinnedIds(step).length > 0 ? step.visual : null
}

const LETTERS = 'ABCDEFGH'
export const letterFor = (index: number): string => LETTERS[index] ?? ''

/** The pin of an option. The result is a sign as well as a colour. */
export function pinFor(index: number, isPicked: boolean, mark: Mark): Pin {
  if (mark) return { sign: mark === 'wrong' ? '✕' : '✓', state: mark }
  return { sign: letterFor(index), state: isPicked ? 'picked' : undefined }
}

/**
 * A schematic drawing with marks. Labels are listed under it and not written into it, so that they grow
 * with the size of the text. Tapping a pin is a shortcut: the same choice is in the list of the step,
 * which is what keyboards and screen readers use.
 */
export function DrawingVisual({ visual, pins, onTap }: { visual: Drawing; pins?: ReadonlyMap<string, Pin>; onTap?: ((id: string) => void) | undefined }) {
  const layout = layoutDrawing(visual)
  const marks = visual.marks ?? []
  const labelled = marks.filter((mark) => mark.label !== undefined)
  return (
    <figure className="drawing">
      <svg viewBox={`0 0 ${DRAWING_WIDTH} ${layout.height}`} role="img" aria-label={visual.alt}>
        {inGroups(visual.parts).map((group, index) => <PartGroup key={index} parts={group} layout={layout} />)}
        {marks.map((mark, index) => {
          const placed = layout.marks[index]
          if (!placed) return null
          const pin = pins?.get(mark.id)
          return (
            <MarkSign
              key={mark.id}
              placed={placed}
              isCut={mark.cut ?? false}
              slant={mark.slant ?? 0}
              className={pin ? `is-pin ${pin.isIcon ? 'is-icon' : ''} ${pin.state ? `is-${pin.state}` : ''}` : `tone-${mark.tone ?? 'neutral'}`}
              sign={pin ? pin.sign : String(labelled.indexOf(mark) + 1)}
              onTap={pin && onTap ? () => onTap(mark.id) : undefined}
            />
          )
        })}
      </svg>
      {labelled.length > 0 && (
        <ol className="drawing-legend">
          {labelled.map((mark, index) => (
            <li key={mark.id} className={`tone-${mark.tone ?? 'neutral'}`}>
              <span className="drawing-number" aria-hidden="true">{index + 1}</span>
              <span>{mark.label}</span>
              <ToneBadge tone={mark.tone ?? 'neutral'} />
            </li>
          ))}
        </ol>
      )}
      {visual.caption && <figcaption><RichText text={visual.caption} /></figcaption>}
    </figure>
  )
}

/** Stems that follow each other are drawn as one, so that no line runs across a fork. */
function inGroups(parts: readonly Part[]): Part[][] {
  const groups: Part[][] = []
  for (const part of parts) {
    const last = groups.at(-1)
    if (part.shape === 'stem' && part.look !== 'ghost' && last?.[0]?.shape === 'stem' && last[0].look !== 'ghost') last.push(part)
    else groups.push([part])
  }
  return groups
}

function PartGroup({ parts, layout }: { parts: readonly Part[]; layout: Layout }) {
  const [first] = parts
  if (!first) return null
  switch (first.shape) {
    case 'stem': {
      const stems = parts.map((part) => ({ part, axis: layout.axes.get(part.id) ?? [] }))
      if ('look' in first && first.look === 'ghost') return <path className="part-ghost" d={stemPath(stems[0]?.axis ?? [])} />
      return (
        <>
          {stems.map(({ part, axis }) => <path key={part.id} className="part-outline" d={stemPath(axis)} />)}
          {stems.map(({ part, axis }) => (
            <g key={part.id} className={`look-${part.look ?? 'plain'}`}>
              <path className="part-fill" d={stemPath(axis)} />
              {(axis[0]?.width ?? 0) > 3 && <path className="part-shade" d={stemShade(axis)} />}
            </g>
          ))}
        </>
      )
    }
    case 'leaf':
      return <Leaf part={first} axis={layout.axes.get(first.id) ?? []} />
    case 'coil': {
      const path = coilPath(layout.axes.get(first.on) ?? [], first.from, first.to, first.angle)
      const width = first.width ?? 1.6
      return (
        <g className={`look-${first.look ?? 'metal'}`}>
          <path className="coil-outline" d={path} style={{ strokeWidth: width + 1.3 }} />
          <path className="coil" d={path} style={{ strokeWidth: width }} />
        </g>
      )
    }
    case 'arrow': {
      const spot = layout.spots.get(first.id)
      if (!spot) return null
      return (
        <g className={`look-${first.look}`} transform={`translate(${spot.x.toFixed(1)} ${spot.y.toFixed(1)}) rotate(${first.angle - 90})`}>
          <path className="arrow-outline" d={arrowPath(first.length)} />
          <path className="arrow" d={arrowPath(first.length)} />
        </g>
      )
    }
    default:
      return <Area part={first} spot={layout.spots.get(first.id)} />
  }
}

function Area({ part, spot }: { part: PartOf<'mass'> | PartOf<'box'>; spot: AxisPoint | undefined }): ReactNode {
  if (!spot) return null
  const [width, height] = part.size
  const path =
    part.shape === 'box' ? boxPath(spot.x, spot.y, width, height, part.foot ?? 1)
    : part.look === 'green' ? bushPath(spot.x, spot.y, width, height)
    : ovalPath(spot.x, spot.y, width, height)
  if (part.look === 'ghost') return <path className="part-ghost" d={path} />
  return (
    <g className={`look-${part.look}`}>
      <path className="part-outline" d={path} />
      <path className="part-fill" d={path} />
      {part.look === 'soil' && <path className="part-grains" d={part.shape === 'box' ? grains(spot.x, spot.y, width * Math.min(1, part.foot ?? 1), height) : grains(spot.x, spot.y - height / 2, width * 0.7, height)} />}
      {part.shape === 'mass' && part.look === 'green' && <path className="part-shine" d={bushPath(spot.x - width * 0.06, spot.y - height * 0.14, width * 0.62, height * 0.46)} />}
    </g>
  )
}

/** From here on a leaf shows its veins. Shorter, it is a bud. */
const LEAF_WITH_VEINS = 13

function Leaf({ part, axis }: { part: PartOf<'leaf'>; axis: readonly AxisPoint[] }) {
  const id = useId()
  const [start] = axis
  if (!start) return null
  const { length, damage } = part
  const width = leafWidth(part)
  const path = part.teeth ? toothedLeafPath(length, width, part.teeth === 'upper' ? 0.5 : 0) : leafPath(length, width)
  const place = `translate(${start.x.toFixed(1)} ${start.y.toFixed(1)}) rotate(${part.angle - 90})`
  if (part.look === 'ghost') return <path className="part-ghost" transform={place} d={path} />
  // The veins stay as they are where only the parts between them change.
  const isBetween = damage === 'between-veins'
  return (
    <g className={`look-${part.look}`} transform={place}>
      <path className="part-outline" d={path} />
      <path className={`part-fill ${isBetween ? 'is-pale' : ''}`} d={path} />
      {isBetween && <path className="leaf-green-veins" d={leafVeins(length, width)} style={{ strokeWidth: width * 0.07 }} />}
      {damage && !isBetween && (
        <>
          <defs><clipPath id={id}><path d={path} /></clipPath></defs>
          <g clipPath={`url(#${id})`}>
            {damage === 'tip' && <path className="leaf-damage" d={`M${length * 0.7}-${width}Q${length * 0.78} 0 ${length * 0.7} ${width}H${length * 1.1}V-${width}Z`} />}
            {damage === 'one-side' && <path className="leaf-damage" d={`M-1 0H${length + 1}V-${width}H-1Z`} />}
            {damage === 'edge' && <path className="leaf-damage is-edge" d={path} style={{ strokeWidth: width * 0.3 }} />}
            {damage === 'spots' && <path className="leaf-damage" d={leafSpots(length, width)} />}
          </g>
        </>
      )}
      {length >= LEAF_WITH_VEINS && !isBetween && <path className="leaf-veins" d={leafVeins(length, width)} />}
    </g>
  )
}

function MarkSign({ placed: { target, pin }, isCut, slant, className, sign, onTap }: {
  placed: PlacedMark
  isCut: boolean
  slant: number
  className: string
  sign: string
  onTap: (() => void) | undefined
}) {
  const line = isCut ? cutLine(target, slant) : null
  // From the sign to the nearer end of the cut, or to the spot itself.
  const goal = !line ? target
    : Math.hypot(line.from.x - pin.x, line.from.y - pin.y) < Math.hypot(line.to.x - pin.x, line.to.y - pin.y) ? line.from : line.to
  const leader = `M${pin.x} ${pin.y}L${goal.x} ${goal.y}`
  const cut = line && `M${line.from.x} ${line.from.y}L${line.to.x} ${line.to.y}`
  return (
    <g className={`mark ${className} ${onTap ? 'can-tap' : ''}`} onClick={onTap}>
      <path className="mark-halo" d={leader} />
      <path className="mark-line" d={leader} />
      {cut ? <><path className="mark-halo is-cut" d={cut} /><path className="mark-line is-cut" d={cut} /></> : <circle className="mark-dot" cx={target.x} cy={target.y} r="1.5" />}
      <circle className="mark-sign" cx={pin.x} cy={pin.y} r={PIN_RADIUS} />
      <text x={pin.x} y={pin.y}>{sign}</text>
      {/* Larger than it looks, for fingers. */}
      {onTap && <circle className="mark-touch" cx={pin.x} cy={pin.y} r="6.7" />}
    </g>
  )
}

