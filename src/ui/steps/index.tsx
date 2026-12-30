import { useEffect, useRef, useState, type ComponentType } from 'react'
import { isGraded, type Step, type StepOf, type StepType } from '../../content/index.ts'
import { Icon } from '../components/Icon.tsx'
import { RichText } from '../components/RichText.tsx'
import { pinnedDrawing } from '../visuals/DrawingVisual.tsx'
import { VisualView } from '../visuals/index.tsx'
import { ListenFirst } from '../speech/ListenFirst.tsx'
import { PhraseAfter } from '../speech/PhraseAfter.tsx'
import { PhraseIntro } from '../speech/PhraseIntro.tsx'
import { BlankStep } from './BlankStep.tsx'
import { BuildStep } from './BuildStep.tsx'
import { ChoiceStep, MultiStep } from './ChoiceStep.tsx'
import { ConceptStep } from './ConceptStep.tsx'
import { ExploreStep } from './ExploreStep.tsx'
import { MatchStep } from './MatchStep.tsx'
import { OrderStep } from './OrderStep.tsx'
import { sayTitle, SayStep } from './SayStep.tsx'
import { ScenarioStep } from './ScenarioStep.tsx'
import { SceneStep } from './SceneStep.tsx'
import { SimulateStep } from './SimulateStep.tsx'
import { SpotStep } from './SpotStep.tsx'
import { SwipeStep } from './SwipeStep.tsx'
import type { StepProps } from './types.ts'

/** One renderer per type. The compiler complains when a type is missing. */
const RENDERERS: { [T in StepType]: ComponentType<StepProps<StepOf<T>>> } = {
  concept: ConceptStep,
  explore: ExploreStep,
  choice: ChoiceStep,
  multi: MultiStep,
  swipe: SwipeStep,
  blank: BlankStep,
  match: MatchStep,
  order: OrderStep,
  spot: SpotStep,
  scenario: ScenarioStep,
  simulate: SimulateStep,
  say: SayStep,
  build: BuildStep,
  scene: SceneStep,
}

/** A step's text and visual, followed by its interaction. Give it a new `key` for every try. */
export function StepView({ autoFocus = true, ...props }: StepProps<Step> & { autoFocus?: boolean }) {
  const { step, result } = props
  const heading = useRef<HTMLHeadingElement>(null)
  const Renderer = RENDERERS[step.type] as ComponentType<StepProps<Step>>

  // Moves screen reader and keyboard users to the new step.
  useEffect(() => {
    if (autoFocus) heading.current?.focus({ preventScroll: true })
  }, [autoFocus])

  const title = step.type === 'say' ? sayTitle(step) : step.type === 'scene' ? step.setting : isGraded(step) ? step.prompt : step.title
  const body = step.type === 'simulate' ? step.intro : 'body' in step ? step.body : null
  return (
    <article className={`step step-${step.type}`}>
      <h1 ref={heading} tabIndex={-1} className={isGraded(step) ? 'step-prompt' : 'step-title'}>
        <RichText text={title} />
      </h1>
      {step.type === 'concept' && step.phrase && <PhraseIntro phraseId={step.phrase} />}
      {body && <p className="step-body"><RichText text={body} /></p>}
      {/* A drawing that can be tapped belongs to the interaction. */}
      {step.visual && !pinnedDrawing(step) && <VisualView visual={step.visual} />}
      <div className="step-answer">
        {step.type === 'choice' && step.phrase && <ListenFirst phraseId={step.phrase} isDone={result !== null} />}
        <Renderer {...props} />
        {step.type === 'blank' && step.phrase && result && <PhraseAfter phraseId={step.phrase} />}
        {'hint' in step && step.hint && !result && <Hint text={step.hint} />}
      </div>
    </article>
  )
}

function Hint({ text }: { text: string }) {
  const [isOpen, setIsOpen] = useState(false)
  if (isOpen) {
    return (
      <p className="hint" role="status">
        <Icon name="hint" size={20} />
        <span><RichText text={text} /></span>
      </p>
    )
  }
  return (
    <button type="button" className="button is-quiet hint-button" onClick={() => setIsOpen(true)}>
      <Icon name="hint" size={20} />
      Hint
    </button>
  )
}
