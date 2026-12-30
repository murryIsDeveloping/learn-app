import type { ComponentType } from 'react'
import type { Visual, VisualKind, VisualOf } from '../../content/index.ts'
import { DrawingVisual } from './DrawingVisual.tsx'
import { FlowVisual } from './FlowVisual.tsx'
import {
  BarsVisual,
  CodeVisual,
  CompareVisual,
  LayersVisual,
  TerminalVisual,
  TimelineVisual,
} from './simple.tsx'

/** One renderer per kind. The compiler complains when a kind is missing. */
const RENDERERS: { [K in VisualKind]: ComponentType<{ visual: VisualOf<K> }> } = {
  drawing: DrawingVisual,
  flow: FlowVisual,
  layers: LayersVisual,
  compare: CompareVisual,
  code: CodeVisual,
  terminal: TerminalVisual,
  bars: BarsVisual,
  timeline: TimelineVisual,
}

export function VisualView({ visual }: { visual: Visual }) {
  // The registry guarantees the match, which TypeScript cannot follow through a union.
  const Renderer = RENDERERS[visual.kind] as ComponentType<{ visual: Visual }>
  return (
    <div className={`visual visual-${visual.kind}`}>
      <Renderer visual={visual} />
    </div>
  )
}
