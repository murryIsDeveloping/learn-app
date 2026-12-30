import { useCallback, useEffect, useRef, useState } from 'react'
import { isGraded } from '../../content/index.ts'
import { gradeStep, type Answer } from '../../engine/index.ts'
import { Icon } from '../components/Icon.tsx'
import { RichText } from '../components/RichText.tsx'
import { cue } from '../lib/feel.ts'
import { navigate } from '../lib/router.ts'
import { useHere } from '../lib/world.ts'
import { useConsent } from '../speech/consent.ts'
import { AllPhrases, PhraseContext, SpeechLog, type SpeechEvent } from '../speech/context.ts'
import { describeDevice, summariseTrial } from '../speech/trial/results.ts'
import { TRIAL } from '../speech/trial/trial.ts'
import { explanationOf } from '../steps/explanation.ts'
import { StepView } from '../steps/index.tsx'
import { ActionBarContext } from '../steps/StepAction.tsx'
import type { StepResult } from '../steps/types.ts'

const { steps, phrases, audioCredit } = TRIAL
const findPhrase = (phraseId: string) => phrases.get(phraseId)
const allPhrases = () => [...phrases.values()]

const MODEL_SOUNDS = ['Clear', 'Robotic', 'Too quiet']

/** A mini lesson that also tests speech on this phone. It earns nothing, and saves only the answer about the check. */
export function SpeakingScreen() {
  /** -1 before the first exercise, and as many as there are after the last. */
  const [place, setPlace] = useState(-1)
  const [round, setRound] = useState(0)
  const [events, setEvents] = useState<readonly SpeechEvent[]>([])
  const [graded, setGraded] = useState<Readonly<Record<string, boolean>>>({})
  const log = useCallback((event: SpeechEvent) => setEvents((before) => [...before, event]), [])
  const here = useHere()
  const close = () => navigate(here({ screen: 'settings' }), { replace: true })

  if (place < 0) return <Start onStart={() => setPlace(0)} onClose={close} />
  const step = steps[place]
  if (!step) {
    return (
      <Results
        events={events}
        graded={graded}
        onAgain={() => {
          setRound(round + 1)
          setPlace(0)
        }}
        onClose={close}
      />
    )
  }
  return (
    <SpeechLog value={log}>
      <PhraseContext value={findPhrase}>
        <AllPhrases value={allPhrases}>
        <Exercise
          key={`${round}-${step.id}`}
          step={step}
          number={place + 1}
          onGraded={(isRight) => setGraded((before) => ({ ...before, [step.type]: isRight }))}
          onNext={() => setPlace(place + 1)}
          onClose={close}
        />
        </AllPhrases>
      </PhraseContext>
    </SpeechLog>
  )
}

function Close({ onClose }: { onClose: () => void }) {
  return <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
}

function Start({ onStart, onClose }: { onStart: () => void; onClose: () => void }) {
  return (
    <div className="player">
      <header className="player-top"><Close onClose={onClose} /></header>
      <main className="player-main speaking">
        <h1 className="page-title">Try speaking</h1>
        <p>Learn three phrases for a café in Japan: hear them, understand them, say them and use them. {steps.length} steps, about 4 minutes, no XP.</p>
        <ul className="speaking-notes">
          <li><Icon name="sound" size={20} /><span>Turn the media volume up.</span></li>
          <li><Icon name="mic" size={20} /><span>I can check what you say. I ask you first, because your voice then leaves the phone.</span></li>
          <li><Icon name="copy" size={20} /><span>At the end is a box to take a screenshot of. It shows how well the check works on this phone.</span></li>
        </ul>
        <p className="speaking-credit">Voices: {audioCredit}. Made by a computer, not yet checked by a native speaker.</p>
      </main>
      <footer className="player-bottom"><div className="action-bar"><button type="button" className="button is-primary" onClick={onStart}>Start</button></div></footer>
    </div>
  )
}

function Exercise({ step, number, onGraded, onNext, onClose }: {
  step: (typeof steps)[number]
  number: number
  onGraded: (isRight: boolean) => void
  onNext: () => void
  onClose: () => void
}) {
  const [bar, setBar] = useState<HTMLElement | null>(null)
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31))
  const [result, setResult] = useState<StepResult | null>(null)
  const next = useRef<HTMLButtonElement>(null)
  useEffect(() => next.current?.focus({ preventScroll: true }), [result])

  const answer = (given: Answer) => {
    if (result || !isGraded(step)) return
    const grade = gradeStep(step, given)
    setResult({ answer: given, grade })
    onGraded(grade.correct)
    cue(grade.correct ? 'correct' : 'wrong')
  }
  return (
    <div className="player">
      <header className="player-top"><Close onClose={onClose} /><p className="speaking-count">Step {number} of {steps.length}</p></header>
      <main className="player-main">
        <ActionBarContext value={bar}>
          <StepView step={step} seed={seed} result={result} onAnswer={answer} onContinue={onNext} />
        </ActionBarContext>
      </main>
      <footer className="player-bottom">
        <div className="action-bar" ref={setBar} hidden={result !== null} />
        {result && isGraded(step) && (
          <section className={`feedback speaking-feedback ${result.grade.correct ? 'is-right' : 'is-wrong'}`} aria-label={result.grade.correct ? 'Correct' : 'Not right'}>
            <h2>{result.grade.correct ? 'Correct' : 'Not right'}</h2>
            <p><RichText text={explanationOf(step, result.grade)} /></p>
            <button ref={next} type="button" className="button is-primary" onClick={onNext}>Continue</button>
          </section>
        )}
      </footer>
    </div>
  )
}

function Results({ events, graded, onAgain, onClose }: {
  events: readonly SpeechEvent[]
  graded: Readonly<Record<string, boolean>>
  onAgain: () => void
  onClose: () => void
}) {
  const [model, setModel] = useState<string | null>(null)
  const consent = useConsent()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  const device = describeDevice({
    userAgent: navigator.userAgent,
    isInstalled: matchMedia('(display-mode: standalone)').matches,
    isOnline: navigator.onLine,
  })
  const rows = [...summariseTrial(events, { graded, model, consent }), ['Phone', device] as const]
  return (
    <div className="player">
      <header className="player-top"><Close onClose={onClose} /></header>
      <main className="player-main speaking">
        <h1 ref={heading} tabIndex={-1} className="page-title">How did it go?</h1>
        <Rating legend="The app’s voice was" name="model" options={MODEL_SOUNDS} value={model} onChange={setModel} />
        <section className="speaking-box" aria-labelledby="box-title">
          <h2 id="box-title">Take a screenshot of this</h2>
          <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </section>
      </main>
      <footer className="player-bottom">
        <div className="action-bar say-actions">
          <button type="button" className="button is-primary" onClick={onAgain}>Try again</button>
          <button type="button" className="button is-quiet" onClick={onClose}>Done</button>
        </div>
      </footer>
    </div>
  )
}

function Rating({ legend, name, options, value, onChange }: { legend: string; name: string; options: readonly string[]; value: string | null; onChange: (value: string) => void }) {
  return (
    <fieldset className="goal-picker">
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option} className={value === option ? 'is-picked' : ''}>
          <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} />
          <strong>{option}</strong>
        </label>
      ))}
    </fieldset>
  )
}
