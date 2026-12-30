import { useId, type CSSProperties, type ReactNode } from 'react'
import { growTree, settleAngle, type Limb, type Pad, type Sprig, type Tree, type TreeUnit } from './grow.ts'
import { noise } from '../../lib/noise.ts'
import { Pot, potDepth, Stand, standDepth } from './Pot.tsx'
import { isThirsty, type SprigSpot } from './progress.ts'
import type { Season } from './season.ts'
import { disc, leaf, mix, onCurve, round, SPRIG_VARIANTS, sprigPath, sprigShine, taper } from '../../lib/shapes.ts'
import { defaultDisplay, type Display } from './shelf.ts'

/** Always the same frame, so that the tree is seen to grow. */
const FRAME = { x: -155, y: -222, width: 310, height: 306 }
/** Below this width the finest parts would only be noise. */
const SMALL = 200
/** Share of the sprigs that keep their leaves in winter. */
const WINTER_LEAVES = 0.15

export interface BonsaiTreeProps {
  units: readonly TreeUnit[]
  season: Season
  /** 0 to 1. See thirstFor(). */
  thirst?: number
  isResting?: boolean
  display?: Display
  /** A sprig to light up. */
  fresh?: SprigSpot | null
  /** A unit that was finished just now: its branch sinks into place, once. */
  settled?: number | null
  /** The first lesson after a dry time: water falls, once. Pass the thirst of now, which is 0. */
  isWatered?: boolean
  size?: number
  /** What a screen reader says, see describeTree(). Without it the tree is decoration. */
  label?: string
}

export function BonsaiTree({ units, season, thirst = 0, isResting = false, display = defaultDisplay(1), fresh = null, settled = null, isWatered = false, size = 300, label }: BonsaiTreeProps) {
  const id = useId()
  const tree = growTree(units)
  const { pads, limbs, potWidth } = tree
  const isDry = isThirsty(thirst)
  const depth = potDepth(display.pot, potWidth)
  const standWidth = potWidth + 34
  const shapes = sprigShapes(tree, season, fresh, id)
  const settle = settled === null || !units[settled]?.isDone ? null : settleAngle(units, settled)
  /** Turns a part of the settling branch around the place where it leaves the trunk. */
  const settling = (unit: number, part: ReactNode) => {
    const limb = limbs.find((entry) => entry.unit === unit)
    if (settle === null || unit !== settled || !limb) return part
    const style = { transformOrigin: `${round(limb.from.x)}px ${round(limb.from.y)}px`, '--from': `${round(settle)}deg` } as CSSProperties
    return <g key={unit} className="is-settling" style={style}>{part}</g>
  }
  const draw = (pad: Pad) => settling(pad.unit, <PadLayer key={pad.unit} pad={pad} season={season} fresh={fresh} shapes={shapes} isSmall={size < SMALL} />)
  const drawLimb = (limb: Limb) => settling(limb.unit, <LimbShape key={limb.unit} limb={limb} />)
  // The crown lies in front of the branches. A new sprig is never hidden.
  const isNew = (pad: Pad) => pad.unit === fresh?.unit
  const front = pads.filter((pad) => !pad.isBehind || isNew(pad)).toReversed().toSorted((a, b) => Number(isNew(a)) - Number(isNew(b)))
  return (
    <svg
      className={`bonsai in-${season} ${tree.total < 3 ? 'is-young' : ''} ${isResting ? 'is-resting' : isDry ? 'is-dry' : ''} ${isWatered ? 'is-watered' : ''}`}
      viewBox={`${FRAME.x} ${FRAME.y} ${FRAME.width} ${FRAME.height}`}
      width={size}
      height={round((size * FRAME.height) / FRAME.width)}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <defs>
        {[...shapes.used.values()].map(({ key, radius, stars, variant }) => (
          <g key={key} id={`${id}${key}`}>
            <path id={`${id}${key}o`} d={sprigPath(radius, stars, variant)} />
            <path className="sprig-shine" d={sprigShine(radius, variant)} />
          </g>
        ))}
      </defs>
      <ellipse className="bonsai-shadow" cy={round(depth + standDepth(display.stand))} rx={round(standWidth * 0.56)} ry="5" />
      {display.stand && <g transform={`translate(0 ${round(depth - 1)})`}><Stand stand={display.stand} width={standWidth} /></g>}
      <g className="bonsai-plant">
        {limbs.filter((limb) => limb.isBehind).map(drawLimb)}
        {pads.filter((pad) => pad.isBehind && !isNew(pad)).map(draw)}
        {limbs.filter((limb) => !limb.isBehind).map(drawLimb)}
        <Trunk tree={tree} />
        {front.map(draw)}
      </g>
      <Pot pot={display.pot} width={potWidth} moss={display.moss} stone={display.stone} isDry={isDry} isSnowy={season === 'winter'} />
      {isWatered && <Rain width={potWidth} />}
    </svg>
  )
}

const DROPS = 9
/** Water from above. Nothing of it stays, so without motion there is nothing to see. */
function Rain({ width }: { width: number }) {
  return (
    <g className="rain">
      {Array.from({ length: DROPS }, (_, index) => (
        <path
          key={index}
          d={`M${round((index / (DROPS - 1) - 0.5) * width * 0.86)} -12c-3 5-4 7-4 9a4 4 0 0 0 8 0c0-2-1-4-4-9Z`}
          style={{ animationDelay: `${round(noise('drop', index) * 0.9)}s` }}
        />
      ))}
    </g>
  )
}

const isSame = (sprig: Sprig, spot: SprigSpot | null) => sprig.unit === spot?.unit && sprig.index === spot.index
const hasLeaves = (sprig: Sprig, season: Season, fresh: SprigSpot | null) =>
  season !== 'winter' || isSame(sprig, fresh) || noise('keep', sprig.unit, sprig.index) < WINTER_LEAVES

interface SprigShapes {
  used: Map<string, { key: string; radius: number; stars: number; variant: number }>
  /** The address of the shape of a sprig, with its light leaves or only the outline. */
  hrefOf: (sprig: Sprig, isOutline?: boolean) => string
  radiusOf: (sprig: Sprig) => number
}

/** A sprig is a long path that is needed twice, and many sprigs look alike. So each shape is written once. */
function sprigShapes(tree: Tree, season: Season, fresh: SprigSpot | null, id: string): SprigShapes {
  const used: SprigShapes['used'] = new Map()
  const radiusOf = (sprig: Sprig) => round(season === 'winter' && !isSame(sprig, fresh) ? sprig.radius * 0.78 : sprig.radius)
  const shapeOf = (sprig: Sprig) => {
    const radius = radiusOf(sprig)
    const variant = Math.floor(noise('shape', sprig.unit, sprig.index) * SPRIG_VARIANTS)
    return { key: `s${variant}-${sprig.stars}-${radius * 10}`, radius, stars: sprig.stars, variant }
  }
  for (const sprig of tree.pads.flatMap((pad) => pad.sprigs)) {
    if (!hasLeaves(sprig, season, fresh)) continue
    const shape = shapeOf(sprig)
    used.set(shape.key, shape)
  }
  return { used, radiusOf, hrefOf: (sprig, isOutline = false) => `#${id}${shapeOf(sprig).key}${isOutline ? 'o' : ''}` }
}

function PadLayer({ pad, season, fresh, shapes, isSmall }: { pad: Pad; season: Season; fresh: SprigSpot | null; shapes: SprigShapes; isSmall: boolean }) {
  if (pad.sprigs.length === 0) return null
  const isWinter = season === 'winter'
  const leafy = pad.sprigs.filter((sprig) => hasLeaves(sprig, season, fresh))
  const heights = pad.sprigs.map((sprig) => sprig.y)
  const [top, low] = [Math.min(...heights), Math.max(...heights)]
  /** The higher in its branch, the lighter. */
  const toneOf = (sprig: Sprig) => {
    if (pad.isBehind) return 0
    const share = low - top < 4 ? 0.7 : (low - sprig.y) / (low - top)
    return Math.min(2, Math.floor(share * 1.9 + noise('tone', sprig.unit, sprig.index) * 0.9))
  }
  /** A new sprig grows from its own middle, together with its outline. */
  const originOf = (sprig: Sprig) => (isSame(sprig, fresh) ? { transformOrigin: `${round(sprig.x)}px ${round(sprig.y)}px` } : undefined)
  const { twigs, buds } = twigsOf(pad, isWinter, isSmall)
  return (
    <g>
      <path className="twigs" d={twigs} />
      {buds && <path className="buds" d={buds} />}
      {/* All outlines first, so that the sprigs of a branch join into one shape. */}
      <g className="sprig-outlines">
        {leafy.map((sprig) => <use key={sprig.index} className={isSame(sprig, fresh) ? 'is-fresh' : undefined} href={shapes.hrefOf(sprig, true)} x={round(sprig.x)} y={round(sprig.y)} style={originOf(sprig)} />)}
      </g>
      {/* Low ones first, so that the light ones lie on top. A new one is never covered. */}
      {leafy.toSorted((a, b) => Number(isSame(a, fresh)) - Number(isSame(b, fresh)) || b.y - a.y).map((sprig) => (
        <use
          key={sprig.index}
          className={`sprig is-tone-${toneOf(sprig)}${isSame(sprig, fresh) ? ' is-fresh' : ''}`}
          href={shapes.hrefOf(sprig, pad.isBehind)}
          x={round(sprig.x)}
          y={round(sprig.y)}
          style={originOf(sprig)}
        />
      ))}
      {isWinter && <path className="snow" d={snowOn(pad, (sprig) => hasLeaves(sprig, season, fresh), isSmall)} />}
      {pad.sprigs.filter((sprig) => isSame(sprig, fresh)).map((sprig) => <path key={sprig.index} className="sprig-rays" d={raysAround(sprig)} />)}
    </g>
  )
}

/** The twigs that carry the sprigs. In winter a sprig is a fan of twigs with a bud on every tip. */
function twigsOf(pad: Pad, isWinter: boolean, isSmall: boolean): { twigs: string; buds: string } {
  let twigs = ''
  let buds = ''
  const open = isSmall ? openSprigs(pad) : pad.sprigs
  for (const sprig of pad.sprigs) {
    const { x, y, radius, stars, unit, index } = sprig
    twigs += `M${round(pad.stem.x)} ${round(pad.stem.y)}Q${round(mix(pad.stem.x, x, 0.5))} ${round(y + radius * 0.7)} ${round(x)} ${round(y)}`
    if (!isWinter || !open.includes(sprig)) continue
    const tips = isSmall ? 3 : 4 + stars
    for (let tip = 0; tip < tips; tip++) {
      const angle = -Math.PI / 2 + (tip / (tips - 1) - 0.5) * (isSmall ? 2.6 : 3.6) + (noise('twig', unit, index, tip) - 0.5) * 0.4
      const reach = radius * (0.9 + 0.35 * noise('reach', unit, index, tip))
      const [endX, endY] = [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach]
      twigs += `M${round(x)} ${round(y)}Q${round(mix(x, endX, 0.6))} ${round(mix(y, endY, 0.35))} ${round(endX)} ${round(endY)}`
      buds += disc(endX, endY, isSmall ? 2.8 : 2)
    }
  }
  return { twigs, buds }
}

/** Sprigs that have nothing above them. */
const openSprigs = (pad: Pad): Sprig[] =>
  pad.sprigs.filter((sprig) => !pad.sprigs.some((other) => other !== sprig && Math.abs(other.x - sprig.x) < sprig.radius * 0.9 && other.y < sprig.y - 3))

/** Snow lies on the open sprigs. On a small tree each branch has one cap. */
function snowOn(pad: Pad, hasLeavesOn: (sprig: Sprig) => boolean, isSmall: boolean): string {
  const cap = (x: number, y: number, half: number, height: number) =>
    `M${round(x - half)} ${round(y + 3)}q${round(half * 0.2)} ${round(-height)} ${round(half)} ${round(-height)}t${round(half)} ${round(height)}q${round(half * -0.3)} 4 ${round(half * -0.62)} .6t${round(half * -0.7)} .6t${round(half * -0.68)}-1.2Z`
  if (isSmall) {
    const highest = pad.sprigs.reduce((best, sprig) => (sprig.y < best.y ? sprig : best))
    return cap(highest.x, highest.y, highest.radius * 1.35, highest.radius * 0.85)
  }
  return openSprigs(pad)
    .map((sprig) => {
      const half = sprig.radius * 0.94
      return cap(sprig.x, sprig.y - sprig.radius * (hasLeavesOn(sprig) ? 0.5 : 0.12), half, half * 0.82)
    })
    .join('')
}

function raysAround({ x, y, radius }: Sprig): string {
  return Array.from({ length: 10 }, (_, index) => {
    const angle = (index / 10) * Math.PI * 2
    const at = (distance: number) => `${round(x + Math.cos(angle) * radius * distance)} ${round(y + Math.sin(angle) * radius * distance)}`
    return `M${at(1.7)}L${at(2.15)}`
  }).join('')
}

const LIMB_POINTS = [0, 0.2, 0.4, 0.6, 0.8, 1] as const

function LimbShape({ limb }: { limb: Limb }) {
  const points = LIMB_POINTS.map((share) => onCurve(limb.from, limb.bow, limb.to, share))
  const path = taper(points, LIMB_POINTS.map((share) => mix(limb.width, 2, share)))
  // Copper wire holds a branch until its unit is finished.
  const wire = limb.isDone ? '' : Array.from({ length: 10 }, (_, index) => {
    const share = (index + 0.5) / 10
    const { x, y } = onCurve(limb.from, limb.bow, limb.to, share)
    const half = mix(limb.width, 2, share) / 2 + 2
    return `M${round(x - 2.4)} ${round(y - half)}L${round(x + 2.4)} ${round(y + half)}`
  }).join('')
  return (
    <g className={`limb ${limb.isBehind ? 'is-behind' : ''}`}>
      <path className="limb-wood" d={path} />
      {wire && <><path className="wire-outline" d={wire} /><path className="wire" d={wire} /></>}
    </g>
  )
}

function Trunk({ tree: { trunk, age, total } }: { tree: Tree }) {
  const widths = trunk.map((point) => point.width)
  const foot = trunk[0]?.width ?? 0
  const tip = trunk[total > 0 ? Math.floor(trunk.length / 2) : trunk.length - 1]
  const grain = age <= 0.35 ? '' : trunk
    .filter((_, index) => index % 3 === 1 && index > 1 && index < 20)
    .map(({ x, y, width }, index) => `M${round(x - width * 0.26)} ${round(y)}q${round(width * 0.16)} ${round(-5 - 4 * noise('grain', index))} ${round(width * 0.05)} ${round(-12 - 6 * noise('grain-end', index))}`)
    .join('')
  return (
    <>
      {age > 0.3 && (
        <path
          className="trunk"
          d={`M${round(foot * -0.42)}-9C${round(foot * -0.7)}-5 ${round(foot * -0.85)}-2 ${round(foot * -1.05)} 1H${round(foot)}C${round(foot * 0.8)}-3 ${round(foot * 0.66)}-6 ${round(foot * 0.42)}-10Z`}
        />
      )}
      <path className="trunk" d={taper(trunk, widths, true)} />
      <path className="trunk-shade" d={taper(trunk.map(({ x, y, width }) => ({ x: x + width * 0.25, y })), widths.map((width) => width * 0.5), true)} />
      {grain && <path className="trunk-grain" d={grain} />}
      {/* The first two leaves of a seedling, from before the first lesson. */}
      {total < 3 && tip && <path className="seed-leaves" d={leaf(tip.x, tip.y + 3, -2.7, 17, 6) + leaf(tip.x, tip.y + 3, -0.45, 17, 6)} />}
    </>
  )
}
