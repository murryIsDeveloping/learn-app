import { useContext, useEffect, useRef, useState } from 'react'
import type { PlayablePhrase, StepOf } from '../../content/index.ts'
import { Icon } from '../components/Icon.tsx'
import { RichText } from '../components/RichText.tsx'
import { isSoundOn } from '../lib/feel.ts'
import { useScene } from '../lib/world.ts'
import { PhraseContext } from '../speech/context.ts'
import { PhrasePlayer } from '../speech/PhrasePlayer.tsx'
import { getQuiet, setQuiet, useQuiet } from '../speech/quiet.ts'
import { UnderstoodCheck } from '../speech/UnderstoodCheck.tsx'
import { useVoice, type Doing } from '../speech/useVoice.ts'
import { VoiceProblemNote } from '../speech/VoiceProblemNote.tsx'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'

export const SAY_TITLE = { repeat: 'Listen, then say it', recall: 'How do you say this?' } as const

const STATUS: Partial<Record<Doing, string>> = {
  asking: 'Your phone may ask for the microphone. Choose Allow.',
  recording: 'Recording. Say it now.',
  'compare-model': 'The model.',
  'compare-mine': 'You.',
  mine: 'You.',
}

/** Record, Stop and Continue take turns in one place. A second tap this soon was meant for the one before. */
const DOUBLE_TAP_MS = 300

/** Nothing here is right or wrong, so every way out of it is free. */
export function SayStep({ step, onContinue }: StepProps<StepOf<'say'>>) {
  const phrase = useContext(PhraseContext)(step.phrase)
  if (phrase) return <Speak step={step} phrase={phrase} onContinue={onContinue} />
  // The validator prevents this. A learner must never be stuck, all the same.
  return <StepAction><button type="button" className="button is-primary" onClick={onContinue}>Continue</button></StepAction>
}

function Speak({ step, phrase, onContinue }: { step: StepOf<'say'>; phrase: PlayablePhrase; onContinue: () => void }) {
  const voice = useVoice(phrase)
  const { canSpeak, canListen } = useQuiet()
  const [isAskedFor, setIsAskedFor] = useState(false)
  const { doing, recording, problem } = voice
  const isRecall = step.mode === 'recall'
  const showWords = voice.hasHeard || recording !== null || isAskedFor || (!isRecall && !canListen)
  const isRecording = doing === 'recording'
  const isModelSpeaking = doing === 'model' || doing === 'slow' || doing === 'compare-model'
  const { Guide } = useScene()

  useEffect(() => {
    if (!isRecall && isSoundOn() && getQuiet().canListen) void voice.play('model', false)
  }, [])

  const changedAt = useRef(0)
  useEffect(() => {
    changedAt.current = performance.now()
  }, [isRecording])
  const once = (action: () => void) => () => {
    if (performance.now() - changedAt.current >= DOUBLE_TAP_MS) action()
  }

  const skip = () => {
    setQuiet({ canSpeak: false })
    onContinue()
  }
  const isMicProblem = problem !== null && problem !== 'no-sound' && !problem.startsWith('check-')

  return (
    <div className="say">
      <div className="say-guide"><Guide mood={isModelSpeaking ? 'speak' : 'idle'} size={84} /></div>
      <PhrasePlayer phrase={phrase} voice={voice} showWords={showWords} showMeaning placeholder={isRecall ? 'Say it, then check' : 'Listen first'} onShowWords={() => setIsAskedFor(true)} />
      {step.listenFor && showWords && (
        <p className="say-tip"><Icon name="hint" size={20} /><span><RichText text={step.listenFor} /></span></p>
      )}
      {canSpeak ? (
        <>
          {recording && !isRecording && doing !== 'asking' && (
            <div className="say-compare" role="group" aria-label="Your recording">
              <button type="button" className={`button ${doing === 'mine' ? 'is-on' : ''}`} onClick={() => (doing === 'mine' ? voice.stop() : void voice.playMine(false))}>
                <Icon name={doing === 'mine' ? 'stop' : 'play'} size={18} />Play me
              </button>
              <button type="button" className={`button ${doing.startsWith('compare') ? 'is-on' : ''}`} onClick={() => (doing.startsWith('compare') ? voice.stop() : void voice.playMine(true))}>
                <Icon name={doing.startsWith('compare') ? 'stop' : 'play'} size={18} />Model, then me
              </button>
            </div>
          )}
          {isRecording && <div className="say-meter" ref={voice.meter} aria-hidden="true"><i /><i /><i /><i /><i /></div>}
          <p className="say-status" role="status">{STATUS[doing]}</p>
          {isMicProblem && <VoiceProblemNote problem={problem} />}
          {recording && !isRecording && doing !== 'asking' && <UnderstoodCheck voice={voice} />}
        </>
      ) : (
        <div className="say-paused">
          <p>Speaking is paused. Say it in your head.</p>
          <button type="button" className="button is-small" onClick={() => setQuiet({ canSpeak: true })}>I can speak again</button>
        </div>
      )}
      <StepAction>
        <div className="say-actions">
          {!canSpeak ? (
            <button type="button" className="button is-primary" onClick={onContinue}>Continue</button>
          ) : isRecording ? (
            <>
              <button type="button" className="button is-recording" onClick={once(voice.finishRecording)}><Icon name="stop" size={22} />Stop</button>
              <button type="button" className="button is-quiet" onClick={voice.stop}>Cancel</button>
            </>
          ) : recording && doing !== 'asking' ? (
            <>
              <button type="button" className="button is-primary" onClick={once(onContinue)}>Continue</button>
              <button type="button" className="button is-quiet" onClick={() => void voice.record()}>Record again</button>
            </>
          ) : (
            <>
              <button type="button" className="button is-primary" disabled={doing === 'asking'} onClick={() => void voice.record()}>
                <Icon name="mic" size={22} />{doing === 'asking' ? 'Waiting for the microphone' : isMicProblem ? 'Try again' : 'Record me'}
              </button>
              <button type="button" className="button is-quiet" onClick={skip}>{isMicProblem ? 'Go on without speaking' : 'I can’t speak now'}</button>
            </>
          )}
        </div>
      </StepAction>
    </div>
  )
}
