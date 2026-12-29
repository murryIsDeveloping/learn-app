import { useLayoutEffect, useRef, useState } from 'react'
import type { VisualOf } from '../../content/index.ts'
import { useReducedMotion } from '../lib/motion.ts'
import { breakable } from '../lib/words.tsx'
import { FLOW_WIDTH, labelSize, layoutFlow, NODE_RADIUS } from './flow-layout.ts'
import { TONE_SIGN, TONE_WORD } from './tone.tsx'

const TRIP_SECONDS = 1.1
const PAUSE_SECONDS = 0.9

/** The same story in words, for screen readers. */
export function describeFlow(flow: VisualOf<'flow'>): string {
  const labelOf = (id: string) => flow.nodes.find((node) => node.id === id)?.label ?? id
  return flow.edges
    .map((edge) => {
      const tone = TONE_WORD[edge.tone ?? 'neutral']
      return `${labelOf(edge.from)} to ${labelOf(edge.to)}${edge.label ? `: ${edge.label}` : ''}${tone ? ` (${tone})` : ''}`
    })
    .join('. ')
}

export function FlowVisual({ visual }: { visual: VisualOf<'flow'> }) {
  const reducedMotion = useReducedMotion()
  const canvas = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(FLOW_WIDTH)
  // Text and icons do not shrink, so the drawing is laid out for the width there really is.
  useLayoutEffect(() => {
    const element = canvas.current
    if (!element) return
    const measure = () => {
      if (element.clientWidth > 0) setWidth(element.clientWidth)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const layout = layoutFlow(visual, width)
  const top = (y: number) => `${(y / layout.height) * 100}%`
  const left = (x: number) => `${(x / width) * 100}%`

  // Packets take turns, so the eye follows one trip at a time in the order it was written.
  const moving = visual.edges.flatMap((edge, index) => (edge.animated && !reducedMotion ? [index] : []))
  const loop = moving.length * TRIP_SECONDS + PAUSE_SECONDS
  const share = (seconds: number) => (seconds / loop).toFixed(4)

  return (
    <div
      ref={canvas}
      className="flow"
      role="img"
      aria-label={`Diagram. ${describeFlow(visual)}`}
      style={{ height: layout.height }}
    >
      <svg viewBox={`0 0 ${width} ${layout.height}`} aria-hidden="true">
        {visual.edges.map((edge, index) => {
          const path = layout.edges[index]?.path ?? ''
          const tone = edge.tone ?? 'neutral'
          const trip = moving.indexOf(index)
          const start = trip * TRIP_SECONDS
          const target = visual.nodes.findIndex((node) => node.id === edge.to)
          const place = layout.nodes[target]
          return (
            <g key={index} className={`flow-edge tone-${tone}`}>
              <path className="flow-line" d={path} />
              <path className="flow-head" d="M-7-5.5 2 0-7 5.5Z" transform={arrowAt(path)} />
              {trip >= 0 && place && (
                <>
                  <circle className="flow-ping" cx={place.x} cy={place.y} r={NODE_RADIUS} opacity="0">
                    <animate
                      attributeName="r"
                      dur={`${loop}s`}
                      repeatCount="indefinite"
                      keyTimes={`0;${share(start + TRIP_SECONDS * 0.92)};${share(start + TRIP_SECONDS + 0.5)};1`}
                      values={`${NODE_RADIUS};${NODE_RADIUS};${NODE_RADIUS + 12};${NODE_RADIUS + 12}`}
                    />
                    <animate
                      attributeName="opacity"
                      dur={`${loop}s`}
                      repeatCount="indefinite"
                      keyTimes={`0;${share(start + TRIP_SECONDS * 0.9)};${share(start + TRIP_SECONDS * 0.93)};${share(start + TRIP_SECONDS + 0.5)};1`}
                      values="0;0;.8;0;0"
                    />
                  </circle>
                  <g className="flow-packet" opacity="0">
                    <rect x="-11" y="-9" width="22" height="18" rx="6" />
                    <text textAnchor="middle" y="5">{TONE_SIGN[tone] || '•'}</text>
                    <animateMotion
                      path={path}
                      dur={`${loop}s`}
                      repeatCount="indefinite"
                      calcMode="linear"
                      keyPoints="0;0;1;1"
                      keyTimes={`0;${share(start)};${share(start + TRIP_SECONDS * 0.9)};1`}
                    />
                    <animate
                      attributeName="opacity"
                      dur={`${loop}s`}
                      repeatCount="indefinite"
                      calcMode="discrete"
                      keyTimes={`0;${share(start + 0.01)};${share(start + TRIP_SECONDS * 0.94)}`}
                      values="0;1;0"
                    />
                  </g>
                </>
              )}
            </g>
          )
        })}
      </svg>
      {visual.nodes.map((node, index) => {
        const place = layout.nodes[index]
        const tone = node.tone ?? 'neutral'
        return (
          place && (
            <div key={node.id} className={`flow-node tone-${tone}`} style={{ left: left(place.x), top: top(place.y) }}>
              <span className="flow-icon">
                {node.icon}
                {TONE_SIGN[tone] && <span className="flow-sign">{TONE_SIGN[tone]}</span>}
              </span>
              <span
                className="flow-label"
                style={{
                  width: place.labelWidth,
                  fontSize: labelSize(node.label, place.labelWidth),
                  marginLeft: place.labelShift,
                  marginTop: place.labelDrop,
                }}
              >{breakable(node.label)}</span>
            </div>
          )
        )
      })}
      {visual.edges.map((edge, index) => {
        const label = layout.edges[index]?.label
        return (
          label && (
            <span
              key={index}
              className={`flow-edge-label tone-${edge.tone ?? 'neutral'}`}
              style={{ left: left(label.x), top: top(label.y), maxWidth: label.width, fontSize: Math.min(13, labelSize(edge.label ?? '', label.width - 4)) }}
            >
              {layout.edges[index]?.arrow} {edge.label}
            </span>
          )
        )
      })}
    </div>
  )
}

/** Puts the arrow head at the end of a path made by layoutFlow, pointing along its last piece. */
export function arrowAt(path: string): string {
  const points = [...path.matchAll(/([MLHVQ])([^MLHVQ]*)/g)].reduce<[number, number][]>(
    (all, [, command, text = '']) => {
      const numbers = text.trim().split(/[\s,]+/).map(Number)
      const [x, y] = all.at(-1) ?? [0, 0]
      if (command === 'H') return [...all, [numbers[0] ?? x, y]]
      if (command === 'V') return [...all, [x, numbers[0] ?? y]]
      return [...all, [numbers.at(-2) ?? x, numbers.at(-1) ?? y]]
    },
    [],
  )
  const [end, before] = [points.at(-1), points.at(-2)]
  if (!end || !before) return ''
  const angle = (Math.atan2(end[1] - before[1], end[0] - before[0]) * 180) / Math.PI
  return `translate(${end[0]} ${end[1]}) rotate(${angle.toFixed(1)})`
}
