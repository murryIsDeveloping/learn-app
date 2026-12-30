import { useContext, useEffect, useRef, useState } from 'react'
import type { PlayablePhrase, StepOf } from '../../content/index.ts'
import { Icon } from '../components/Icon.tsx'
import { RichText } from '../components/RichText.tsx'
import { cue, isSoundOn } from '../lib/feel.ts'
import { useScene } from '../lib/world.ts'
import { useConsent } from '../speech/consent.ts'
import { ConsentDialog } from '../speech/ConsentDialog.tsx'
import { PhraseContext } from '../speech/context.ts'
import { HeardVerdict } from '../speech/HeardVerdict.tsx'
import { PhrasePlayer } from '../speech/PhrasePlayer.tsx'
import { getQuiet, setQuiet, useQuiet } from '../speech/quiet.ts'
import { ReplyLine } from '../speech/ReplyLine.tsx'
import { noteService, useService } from '../speech/service.ts'
import { isSpeaking, useVoice, type Doing, type Voice } from '../speech/useVoice.ts'
import { VoiceProblemNote } from '../speech/VoiceProblemNote.tsx'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'

export const sayTitle = ({ mode, replyTo }: StepOf<'say'>): string =>
  mode === 'repeat' ? 'Listen, then say it' : replyTo === undefined ? 'How do you say this?' : 'What do you answer?'

const STATUS: Partial<Record<Doing, string>> = {
  asking: 'Your phone may ask for the microphone. Choose Allow.',
  recording: 'Recording. Say it now.',
  'compare-model': 'The model.',
  'compare-mine': 'You.',
  mine: 'You.',
  'check-starting': 'Wait a moment. Your phone may ask for the microphone.',
  checking: 'Say it now',
  'check-waiting': 'Checking',
}

/** The buttons take turns in one place. A second tap this soon was meant for the one before. */
const DOUBLE_TAP_MS = 300
/** After this many tries, going on is the main thing to do. */
const ENOUGH_MISSES = 2

/** Why the learner compares by ear instead of getting a verdict. */
type ByEar = 'chosen' | 'declined' | 'offline' | 'missing' | 'failing'
const BY_EAR: Record<ByEar, string> = {
  chosen: 'Record yourself and compare with the model. The app does not judge this.',
  declined: 'Record yourself and compare with the model. The app does not judge this.',
  offline: 'I can’t judge this right now, because you are offline. Record yourself and compare by ear.',
  missing: 'I can’t judge this, because this browser has no speech service. Record yourself and compare by ear.',
  failing: 'I can’t judge this right now, because the speech service keeps failing. Record yourself and compare by ear.',
}

/** Speaking can only add. Every way out of this step is free. */
export function SayStep({ step, onSpoken, onContinue }: StepProps<StepOf<'say'>>) {
  const findPhrase = useContext(PhraseContext)
  const phrase = findPhrase(step.phrase)
  if (phrase) return <Speak step={step} phrase={phrase} line={step.replyTo === undefined ? undefined : findPhrase(step.replyTo)} onSpoken={onSpoken} onContinue={onContinue} />
  // The validator prevents this. A learner must never be stuck, all the same.
  return <StepAction><button type="button" className="button is-primary" onClick={onContinue}>Continue</button></StepAction>
}

interface SpeakProps {
  step: StepOf<'say'>
  phrase: PlayablePhrase
  line: PlayablePhrase | undefined
  onSpoken: (() => void) | undefined
  onContinue: () => void
}

function Speak({ step, phrase, line, onSpoken, onContinue }: SpeakProps) {
  const voice = useVoice(phrase)
  const { canSpeak, canListen } = useQuiet()
  const consent = useConsent()
  const service = useService()
  const [isAskedFor, setIsAskedFor] = useState(false)
  const [isEarChosen, setIsEarChosen] = useState(false)
  const [isAsking, setIsAsking] = useState(false)
  const { doing, recording, verdict, problem } = voice
  const isRecall = step.mode === 'recall'
  const showWords = voice.hasHeard || recording !== null || isAskedFor || (!isRecall && !canListen)
  const isModelSpeaking = doing === 'model' || doing === 'slow' || doing === 'compare-model'
  const byEar: ByEar | null =
    service === 'missing' || service === 'offline' ? service : consent === 'no' ? 'declined' : service === 'failing' ? 'failing' : isEarChosen ? 'chosen' : null
  const { Guide } = useScene()

  useEffect(() => {
    if (!line && !isRecall && isSoundOn() && getQuiet().canListen) void voice.play('model', false)
  }, [])

  const skip = () => {
    setQuiet({ canSpeak: false })
    onContinue()
  }
  const speak = async () => {
    if (consent === null) return setIsAsking(true)
    const result = await voice.check()
    if (result?.kind !== 'understood') return
    cue('correct')
    onSpoken?.()
  }
  const compareByEar = () => {
    voice.stop()
    setIsEarChosen(true)
  }
  /** Back to being judged. */
  const checkAgain = () => {
    voice.stop()
    if (consent !== 'yes') return setIsAsking(true)
    if (service === 'failing') noteService(true)
    setIsEarChosen(false)
  }

  return (
    <div className="say">
      {step.situation && <p className="say-situation"><RichText text={step.situation} /></p>}
      {line && <ReplyLine phrase={line} isBlocked={isSpeaking(doing)} />}
      <div className="say-guide"><Guide mood={isModelSpeaking ? 'speak' : 'idle'} size={84} /></div>
      <PhrasePlayer phrase={phrase} voice={voice} showWords={showWords} showMeaning placeholder={isRecall ? 'Say it, then check' : 'Listen first'} onShowWords={() => setIsAskedFor(true)} />
      {step.listenFor && showWords && !verdict && (
        <p className="say-tip"><Icon name="hint" size={20} /><span><RichText text={step.listenFor} /></span></p>
      )}
      {!canSpeak ? (
        <>
          <div className="say-paused">
            <p>Speaking is paused. Say it in your head.</p>
            <button type="button" className="button is-small" onClick={() => setQuiet({ canSpeak: true })}>I can speak again</button>
          </div>
          <StepAction><button type="button" className="button is-primary" onClick={onContinue}>Continue</button></StepAction>
        </>
      ) : (
        <>
          {doing === 'checking' && <div className="say-meter is-listening" aria-hidden="true"><i /><i /><i /><i /><i /></div>}
          {doing === 'recording' && <div className="say-meter" ref={voice.meter} aria-hidden="true"><i /><i /><i /><i /><i /></div>}
          <p className="say-status" role="status">{STATUS[doing]}</p>
          {problem !== null && problem !== 'no-sound' && <VoiceProblemNote problem={problem} />}
          {byEar ? (
            <ByEarActions voice={voice} reason={byEar} onCheckAgain={checkAgain} onSkip={skip} onContinue={onContinue} />
          ) : (
            <>
              {verdict && <HeardVerdict verdict={verdict} voice={voice} />}
              {verdict && <button type="button" className="button is-small is-quiet say-switch" onClick={compareByEar}>Record and hear myself</button>}
              <SpeakActions voice={voice} onSpeak={() => void speak()} onCompare={compareByEar} onSkip={skip} onContinue={onContinue} />
            </>
          )}
        </>
      )}
      {isAsking && <ConsentDialog onClose={() => setIsAsking(false)} />}
    </div>
  )
}

/** Runs an action, unless the button just took the place of another one. */
function useOnce(phase: string) {
  const changedAt = useRef(0)
  useEffect(() => {
    changedAt.current = performance.now()
  }, [phase])
  return (action: () => void) => () => {
    if (performance.now() - changedAt.current >= DOUBLE_TAP_MS) action()
  }
}

interface ActionProps {
  voice: Voice
  onSkip: () => void
  onContinue: () => void
}

/** Speak and get a verdict. */
function SpeakActions({ voice, onSpeak, onCompare, onSkip, onContinue }: ActionProps & { onSpeak: () => void; onCompare: () => void }) {
  const { doing, verdict, problem, misses } = voice
  const hasFailed = problem !== null && problem.startsWith('check-') && problem !== 'check-nothing'
  const isMissed = problem === 'check-nothing' || (verdict !== null && verdict.kind !== 'understood')
  const isChecking = doing.startsWith('check')
  const phase = isChecking ? doing : hasFailed ? 'failed' : verdict?.kind === 'understood' ? 'understood' : isMissed ? 'missed' : 'ready'
  const once = useOnce(phase)
  const again = (label: string, isMain: boolean) => (
    <button type="button" className={`button ${isMain ? 'is-primary' : 'is-quiet'}`} onClick={once(onSpeak)}>{isMain && <Icon name="mic" size={22} />}{label}</button>
  )
  const next = (isMain: boolean) => <button type="button" className={`button ${isMain ? 'is-primary' : 'is-quiet'}`} onClick={once(onContinue)}>Continue</button>
  return (
    <StepAction>
      <div className="say-actions">
        {isChecking ? (
          <>
            {doing === 'checking' ? (
              <button type="button" className="button is-recording" onClick={once(voice.finishRecording)}><Icon name="stop" size={22} />Done</button>
            ) : (
              <button type="button" className="button is-primary" disabled>{doing === 'check-starting' ? 'Starting' : 'Checking'}</button>
            )}
            <button type="button" className="button is-quiet" onClick={voice.stop}>Cancel</button>
          </>
        ) : phase === 'failed' ? (
          <>
            <button type="button" className="button is-primary" onClick={once(onCompare)}>Compare by ear</button>
            {again('Try the check again', false)}
            {next(false)}
          </>
        ) : phase === 'understood' ? (
          <>{next(true)}{again('Say it again', false)}</>
        ) : phase === 'missed' ? (
          misses < ENOUGH_MISSES ? <>{again('Try again', true)}{next(false)}</> : <>{next(true)}{again('Try again', false)}</>
        ) : (
          <>
            {again('Speak', true)}
            <button type="button" className="button is-quiet" onClick={onSkip}>I can’t speak now</button>
          </>
        )}
      </div>
    </StepAction>
  )
}

/** Record, listen and compare. Nothing leaves the phone. */
function ByEarActions({ voice, reason, onCheckAgain, onSkip, onContinue }: ActionProps & { reason: ByEar; onCheckAgain: () => void }) {
  const { doing, recording, problem } = voice
  const isRecording = doing === 'recording'
  const once = useOnce(isRecording ? 'recording' : recording ? 'recorded' : 'ready')
  const isMicProblem = problem !== null && problem !== 'no-sound' && !problem.startsWith('check-')
  const canCompare = recording !== null && !isSpeaking(doing)
  const isComparing = doing.startsWith('compare')
  return (
    <>
      {canCompare ? (
        <div className="say-compare" role="group" aria-label="Your recording">
          <button type="button" className={`button ${doing === 'mine' ? 'is-on' : ''}`} onClick={() => (doing === 'mine' ? voice.stop() : void voice.playMine(false))}>
            <Icon name={doing === 'mine' ? 'stop' : 'play'} size={18} />Play me
          </button>
          <button type="button" className={`button ${isComparing ? 'is-on' : ''}`} onClick={() => (isComparing ? voice.stop() : void voice.playMine(true))}>
            <Icon name={isComparing ? 'stop' : 'play'} size={18} />Model, then me
          </button>
        </div>
      ) : (
        !isSpeaking(doing) && <p className="say-by-ear">{BY_EAR[reason]}</p>
      )}
      {!isSpeaking(doing) && reason !== 'offline' && reason !== 'missing' && (
        <button type="button" className="button is-small is-quiet say-switch" onClick={onCheckAgain}>{reason === 'failing' ? 'Try the check again' : 'Let the app check me'}</button>
      )}
      <StepAction>
        <div className="say-actions">
          {isRecording ? (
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
              <button type="button" className="button is-quiet" onClick={onSkip}>{isMicProblem ? 'Go on without speaking' : 'I can’t speak now'}</button>
            </>
          )}
        </div>
      </StepAction>
    </>
  )
}
