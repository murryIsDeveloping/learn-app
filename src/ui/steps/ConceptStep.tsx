import type { StepOf } from '../../content/index.ts'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'

export function ConceptStep({ onContinue }: StepProps<StepOf<'concept'>>) {
  return (
    <StepAction>
      <button type="button" className="button is-primary" onClick={onContinue}>Got it</button>
    </StepAction>
  )
}
