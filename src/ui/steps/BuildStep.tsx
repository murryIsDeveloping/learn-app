import { useState } from 'react'
import type { StepOf } from '../../content/index.ts'
import { buildTiles, closestAnswer, createRng, shuffle } from '../../engine/index.ts'
import { Icon } from '../components/Icon.tsx'
import { cue } from '../lib/feel.ts'
import { ListenFirst } from '../speech/ListenFirst.tsx'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'

/** Hear a phrase and build what it means. Who cannot listen now reads it instead, for the same credit. */
export function BuildStep(props: StepProps<StepOf<'build'>>) {
  const { step, seed, result, onAnswer } = props
  const [bank] = useState(() => shuffle(buildTiles(step), createRng(seed)))
  /** Positions in the bank, because two tiles can say the same. */
  const [placed, setPlaced] = useState<readonly number[]>([])

  const move = (next: readonly number[]) => {
    cue('tap')
    setPlaced(next)
  }

  return (
    <div className="build">
      <ListenFirst phraseId={step.phrase} isDone={result !== null} />
      {result?.answer.type === 'build' ? (
        <Built tiles={result.answer.tiles} isRight={result.grade.correct} right={closestAnswer(step.answers, result.answer.tiles)} />
      ) : (
        <>
          <div className="build-line" role="group" aria-label="Your sentence">
            {placed.length === 0 && <span>Tap the words in order</span>}
            {placed.map((index) => (
              <button key={index} type="button" className="word" aria-label={`${bank[index]}. Take out`} onClick={() => move(placed.filter((other) => other !== index))}>{bank[index]}</button>
            ))}
          </div>
          <div className="word-bank" role="group" aria-label="Words">
            {bank.map((text, index) => (
              <button key={index} type="button" className="word" disabled={placed.includes(index)} data-used={placed.includes(index) || undefined} onClick={() => move([...placed, index])}>{text}</button>
            ))}
          </div>
          <StepAction>
            <button type="button" className="button is-primary" disabled={placed.length === 0} onClick={() => onAnswer({ type: 'build', tiles: placed.map((index) => bank[index] ?? '') })}>Check</button>
          </StepAction>
        </>
      )}
    </div>
  )
}

function Built({ tiles, isRight, right }: { tiles: readonly string[]; isRight: boolean; right: readonly string[] }) {
  return (
    <div className="build-result">
      <p className={isRight ? 'is-right' : 'is-wrong'}>
        <Icon name={isRight ? 'check' : 'cross'} size={18} />
        <span><span className="sr-only">You built: </span>{tiles.join(' ')}</span>
      </p>
      {!isRight && (
        <p className="is-missed">
          <Icon name="check" size={18} />
          <span><span className="sr-only">The answer is: </span>{right.join(' ')}</span>
        </p>
      )}
    </div>
  )
}
