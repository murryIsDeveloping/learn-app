import { useContext, useEffect, useState } from 'react'
import type { PlayablePhrase, StepOf } from '../../content/index.ts'
import { buildTiles, closestAnswer, createRng, shuffle } from '../../engine/index.ts'
import { Icon } from '../components/Icon.tsx'
import { cue, isSoundOn } from '../lib/feel.ts'
import { PhraseContext } from '../speech/context.ts'
import { PhrasePlayer } from '../speech/PhrasePlayer.tsx'
import { getQuiet, useQuiet } from '../speech/quiet.ts'
import { useVoice } from '../speech/useVoice.ts'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'

/** Hear a phrase and build what it means. Who cannot listen now reads it instead, for the same credit. */
export function BuildStep(props: StepProps<StepOf<'build'>>) {
  const { step, seed, result, onAnswer } = props
  const phrase = useContext(PhraseContext)(step.phrase)
  const [bank] = useState(() => shuffle(buildTiles(step), createRng(seed)))
  /** Positions in the bank, because two tiles can say the same. */
  const [placed, setPlaced] = useState<readonly number[]>([])

  const move = (next: readonly number[]) => {
    cue('tap')
    setPlaced(next)
  }

  return (
    <div className="build">
      {phrase && <Listen phrase={phrase} isDone={result !== null} />}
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

function Listen({ phrase, isDone }: { phrase: PlayablePhrase; isDone: boolean }) {
  const voice = useVoice(phrase)
  const { canListen } = useQuiet()
  useEffect(() => {
    if (!isDone && isSoundOn() && getQuiet().canListen) void voice.play('model', false)
  }, [])
  // A recording that does not play must not make the question impossible.
  const showWords = isDone || !canListen || voice.problem === 'no-sound'
  return <PhrasePlayer phrase={phrase} voice={voice} showWords={showWords} showMeaning={isDone} isDone={isDone} onShowWords={() => {}} />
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
