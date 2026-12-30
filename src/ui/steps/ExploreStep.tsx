import { useState, type CSSProperties } from 'react'
import type { StepOf } from '../../content/index.ts'
import { Icon } from '../components/Icon.tsx'
import { RichText } from '../components/RichText.tsx'
import { cue } from '../lib/feel.ts'
import { breakable, widestPart } from '../lib/words.tsx'
import { DrawingVisual, pinnedDrawing } from '../visuals/DrawingVisual.tsx'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'

export function ExploreStep({ step, onContinue }: StepProps<StepOf<'explore'>>) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [found, setFound] = useState<readonly string[]>([])
  const open = step.hotspots.find((hotspot) => hotspot.id === openId)
  // One long word makes every column wider, so that it stays in one piece.
  const cell = Math.max(94, ...step.hotspots.map((hotspot) => widestPart(hotspot.label, 15) + 10))
  const drawing = pinnedDrawing(step)
  const isDone = found.length === step.hotspots.length

  const look = (id: string) => {
    setOpenId(id)
    if (!found.includes(id)) {
      setFound([...found, id])
      cue('lamp', found.length * 2)
    }
  }
  return (
    <div className="explore">
      {drawing && (
        <DrawingVisual
          visual={drawing}
          pins={new Map(step.hotspots.map(({ id, icon }) => [id, { sign: icon, isIcon: true, state: openId === id ? 'picked' : found.includes(id) ? 'found' : undefined }]))}
          onTap={look}
        />
      )}
      <ul className="explore-scene" style={{ '--cell': `${cell}px` } as CSSProperties}>
        {step.hotspots.map((hotspot) => {
          const isFound = found.includes(hotspot.id)
          return (
            <li key={hotspot.id}>
              <button
                type="button"
                className={`hotspot ${isFound ? 'is-found' : ''}`}
                aria-pressed={openId === hotspot.id}
                onClick={() => look(hotspot.id)}
              >
                <span className="hotspot-icon" aria-hidden="true">{hotspot.icon}</span>
                <span>{breakable(hotspot.label)}</span>
                {isFound && <span className="hotspot-tick"><Icon name="check" size={14} /><span className="sr-only"> (seen)</span></span>}
              </button>
            </li>
          )
        })}
      </ul>
      <div className={`explore-detail ${open ? 'is-open' : ''}`} aria-live="polite">
        {open ? (
          <div key={open.id} className="explore-detail-text">
            <strong>{open.label}</strong>
            <p><RichText text={open.detail} /></p>
          </div>
        ) : (
          <p>Tap each one to shine a light on it.</p>
        )}
      </div>
      <StepAction>
        <button type="button" className="button is-primary" disabled={!isDone} onClick={onContinue}>
          {isDone ? 'Continue' : `${found.length} of ${step.hotspots.length} found`}
        </button>
      </StepAction>
    </div>
  )
}
