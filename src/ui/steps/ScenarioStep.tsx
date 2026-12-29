import { useEffect, useRef, useState } from 'react'
import type { StepOf } from '../../content/index.ts'
import { createRng, scenarioAt, shuffle } from '../../engine/index.ts'
import { Icon } from '../components/Icon.tsx'
import { RichText } from '../components/RichText.tsx'
import { cue } from '../lib/feel.ts'
import { prefersReducedMotion } from '../lib/motion.ts'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'

type Choice = StepOf<'scenario'>['nodes'][number]['choices'][number]

const QUALITY = {
  good: { word: 'Good call', sign: '✓' },
  ok: { word: 'It will do', sign: '~' },
  bad: { word: 'Ouch', sign: '✕' },
} as const

/** A story told as a running log: scene, what you did, what came of it, next scene. */
export function ScenarioStep({ step, seed, result, onAnswer }: StepProps<StepOf<'scenario'>>) {
  const [scenes] = useState(() => {
    const rng = createRng(seed)
    return new Map(step.nodes.map((node) => [node.id, shuffle(node.choices, rng)]))
  })
  const [taken, setTaken] = useState<readonly { nodeId: string; choice: Choice }[]>([])
  const latest = useRef<HTMLDivElement>(null)
  // A story picked up after its answer only knows how it ended.
  const answered = result?.answer.type === 'scenario' ? result.answer.endingId : null
  const position = scenarioAt(step, answered ?? taken.at(-1)?.choice.next ?? step.start)

  // Each new scene comes into view and gets focus, so nobody has to look for it.
  useEffect(() => {
    if (taken.length === 0 || !latest.current) return
    latest.current.focus({ preventScroll: true })
    latest.current.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }, [taken.length])

  const choose = (nodeId: string, choice: Choice) => {
    cue(choice.quality === 'bad' ? 'wrong' : 'tap')
    setTaken([...taken, { nodeId, choice }])
  }

  return (
    <div className="story">
      {taken.map(({ nodeId, choice }, index) => {
        const scene = scenarioAt(step, nodeId)
        return (
          <div key={nodeId} className="story-past">
            {scene.kind === 'node' && <Scene number={index + 1} text={scene.node.text} />}
            <p className="story-you"><span className="sr-only">You chose: </span><RichText text={choice.text} /></p>
            <div ref={index === taken.length - 1 ? latest : null} tabIndex={-1} className={`story-result is-${choice.quality}`}>
              <span className="story-sign" aria-hidden="true">{QUALITY[choice.quality].sign}</span>
              <p><strong>{QUALITY[choice.quality].word}.</strong> <RichText text={choice.feedback} /></p>
            </div>
          </div>
        )
      })}
      {position.kind === 'node' ? (
        <div className="story-now" key={position.node.id}>
          <Scene number={taken.length + 1} text={position.node.text} />
          <div className="story-choices" role="group" aria-label="What do you do?">
            {(scenes.get(position.node.id) ?? []).map((choice, index) => (
              <button key={index} type="button" className="story-choice" onClick={() => choose(position.node.id, choice)}>
                <span><RichText text={choice.text} /></span>
                <Icon name="forward" size={18} />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className={`story-ending ${position.ending.success ? 'is-good' : 'is-bad'}`}>
          <span className="story-ending-kicker">{position.ending.success ? 'A good ending' : 'Not the ending you wanted'}</span>
          <h2>{position.ending.title}</h2>
          <p><RichText text={position.ending.text} /></p>
        </div>
      )}
      {!result && (
        <StepAction>
          {position.kind === 'ending' ? (
            <button type="button" className="button is-primary" onClick={() => onAnswer({ type: 'scenario', endingId: position.ending.id })}>
              Finish the story
            </button>
          ) : (
            <p className="action-note">What do you do?</p>
          )}
        </StepAction>
      )}
    </div>
  )
}

function Scene({ number, text }: { number: number; text: string }) {
  return (
    <div className="story-scene">
      <span className="story-number">Scene {number}</span>
      <p><RichText text={text} /></p>
    </div>
  )
}
