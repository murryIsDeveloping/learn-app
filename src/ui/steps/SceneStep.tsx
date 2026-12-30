import { useContext, useEffect, useRef, useState } from 'react'
import type { PlayablePhrase, StepOf } from '../../content/index.ts'
import { LINE_PAUSE_MS } from '../../content/speech-checks.ts'
import { createRng, gradeChoice, shuffle } from '../../engine/index.ts'
import { Icon } from '../components/Icon.tsx'
import { RichText } from '../components/RichText.tsx'
import { cue, isSoundOn } from '../lib/feel.ts'
import { PhraseContext } from '../speech/context.ts'
import { setQuiet, useQuiet } from '../speech/quiet.ts'
import { UseTag } from '../speech/UseTag.tsx'
import { useLines, type Lines } from '../speech/useLines.ts'
import { OptionList } from './ChoiceStep.tsx'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'

type Scene = StepOf<'scene'>
type Question = Scene['questions'][number]

/** Time to read the verdict before the line with the answer plays. */
const EVIDENCE_MS = 700

/** Listen to people without seeing the words, answer questions, then read what they said. */
export function SceneStep({ step, seed, result, onAnswer }: StepProps<Scene>) {
  const find = useContext(PhraseContext)
  const { canListen } = useQuiet()
  const [isReading, setIsReading] = useState(false)
  const lines = step.lines.map((line) => {
    const phrase = find(line.phrase)
    const voice = phrase && [phrase, ...phrase.otherVoices].find(({ voice }) => voice === line.voice)
    return { ...line, phrase, person: step.people.find(({ id }) => id === line.who), voice: voice ?? null, pauseMs: line.pauseMs ?? LINE_PAUSE_MS }
  })
  const sound = useLines(lines)
  const isSilent = isReading || !canListen
  const speaker = sound.doing === 'playing' ? step.lines[sound.at]?.who : undefined

  if (result) {
    return (
      <div className="scene">
        <h2>What they said</h2>
        <SoundNote sound={sound} />
        <ol className="scene-lines">
          {lines.map((line, index) => (
            <li key={index} className={sound.doing === 'playing' && sound.at === index ? 'is-now' : ''}>
              <button type="button" onClick={() => sound.playLine(index)}>
                <Face person={line.person} />
                <span className="scene-words">
                  <strong lang={line.phrase?.lang}>{line.phrase?.say ?? line.person?.name}</strong>
                  <span>{line.phrase?.meaning}</span>
                </span>
                <Icon name="sound" size={20} />
              </button>
              {line.phrase && <LineNotes phrase={line.phrase} partner={line.phrase.sayInstead === undefined ? undefined : find(line.phrase.sayInstead)} />}
            </li>
          ))}
        </ol>
      </div>
    )
  }

  const goSilent = () => {
    sound.stop()
    setIsReading(true)
    // A file that cannot play says nothing about where the learner is.
    if (sound.doing !== 'failed') setQuiet({ canListen: false })
  }
  const isFirst = !isSilent && !sound.hasHeardAll
  return (
    <div className="scene">
      <ul className="scene-people">
        {step.people.map((person) => (
          <li key={person.id} className={speaker === person.id ? 'is-now' : ''}>
            <Face person={person} />
            {person.name}
          </li>
        ))}
      </ul>
      {isSilent ? (
        <>
          <ol className="scene-lines">
            {lines.map((line, index) => (
              <li key={index}>
                <div>
                  <Face person={line.person} />
                  <span className="scene-words"><strong lang={line.phrase?.lang}>{line.phrase?.say ?? '...'}</strong></span>
                </div>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="button is-small is-quiet"
            onClick={() => {
              sound.stop()
              setIsReading(false)
              setQuiet({ canListen: true })
            }}
          >
            I can listen again
          </button>
        </>
      ) : (
        <>
          <SoundNote sound={sound} />
          {!isFirst && (
            <div className="phrase-row">
              <PlayAgain sound={sound} />
              {step.allowSlow && sound.doing !== 'playing' && <button type="button" className="button is-small" onClick={() => sound.playAll(true)}>Slower</button>}
            </div>
          )}
          <button type="button" className="button is-small is-quiet" onClick={goSilent}>
            {sound.doing === 'failed' ? 'Read it instead' : 'Can’t listen now'}
          </button>
        </>
      )}
      {isFirst ? (
        <StepAction>
          <FirstListen sound={sound} />
        </StepAction>
      ) : (
        <Questions step={step} seed={seed} sound={sound} isSilent={isSilent} onDone={(picks) => onAnswer({ type: 'scene', picks })} />
      )}
    </div>
  )
}

function Face({ person }: { person: Scene['people'][number] | undefined }) {
  return <span className="scene-face" role="img" aria-label={person?.name}>{person?.icon}</span>
}

/** Why it is quiet, when the learner did not stop it. */
function SoundNote({ sound }: { sound: Lines }) {
  return (
    <p className="scene-note" role="status">
      {sound.doing === 'interrupted' && 'The sound was interrupted.'}
      {sound.doing === 'failed' && 'This sound does not play. Try again, or read it instead.'}
    </p>
  )
}

function FirstListen({ sound }: { sound: Lines }) {
  switch (sound.doing) {
    case 'playing':
      return <button type="button" className="button is-primary" onClick={sound.pause}><Icon name="stop" size={20} />Pause</button>
    case 'paused':
      return (
        <>
          <button type="button" className="button is-primary" onClick={sound.goOn}><Icon name="play" size={20} />Go on</button>
          <button type="button" className="button is-quiet" onClick={() => sound.playAll()}>From the start</button>
        </>
      )
    default:
      return (
        <button type="button" className="button is-primary" onClick={() => sound.playAll()}>
          <Icon name="sound" size={20} />
          {sound.doing === 'interrupted' ? 'From the start' : sound.doing === 'failed' ? 'Try again' : 'Listen'}
        </button>
      )
  }
}

function PlayAgain({ sound }: { sound: Lines }) {
  if (sound.doing === 'playing') return <button type="button" className="button is-small" onClick={sound.pause}><Icon name="stop" size={18} />Pause</button>
  return (
    <>
      {sound.doing === 'paused' && <button type="button" className="button is-small" onClick={sound.goOn}><Icon name="play" size={18} />Go on</button>}
      <button type="button" className="button is-small" onClick={() => sound.playAll()}>
        <Icon name="sound" size={18} />
        {sound.doing === 'nothing' ? 'Listen again' : 'From the start'}
      </button>
    </>
  )
}

function Questions({ step, seed, sound, isSilent, onDone }: {
  step: Scene
  seed: number
  sound: Lines
  isSilent: boolean
  onDone: (picks: Record<string, string>) => void
}) {
  const [picks, setPicks] = useState<Record<string, string>>({})
  const [index, setIndex] = useState(0)
  const question = step.questions[index]
  if (!question) return null
  const isLast = index === step.questions.length - 1
  return (
    <QuestionView
      key={question.id}
      question={question}
      count={step.questions.length > 1 ? `Question ${index + 1} of ${step.questions.length}` : null}
      seed={seed + index}
      sound={sound}
      isSilent={isSilent}
      nextLabel={isLast ? 'See what they said' : 'Next question'}
      onPicked={(optionId) => setPicks({ ...picks, [question.id]: optionId })}
      onNext={() => {
        sound.stop()
        if (isLast) onDone(picks)
        else setIndex(index + 1)
      }}
    />
  )
}

function QuestionView({ question, count, seed, sound, isSilent, nextLabel, onPicked, onNext }: {
  question: Question
  count: string | null
  seed: number
  sound: Lines
  isSilent: boolean
  nextLabel: string
  onPicked: (optionId: string) => void
  onNext: () => void
}) {
  const [options] = useState(() => shuffle(question.options, createRng(seed)))
  const [picked, setPicked] = useState<string | null>(null)
  const [isChecked, setIsChecked] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const verdict = useRef<HTMLElement>(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  // The bar at the bottom may cover it.
  useEffect(() => {
    if (isChecked) verdict.current?.scrollIntoView?.({ block: 'nearest' })
  }, [isChecked])

  const grade = isChecked ? gradeChoice(question, picked ?? '') : null
  const feedback = grade && !grade.correct ? question.options.find(({ id }) => id === picked)?.feedback : undefined
  const playEvidence = () => {
    clearTimeout(timer.current)
    sound.playLine(question.evidence - 1)
  }
  const check = () => {
    if (picked === null || isChecked) return
    const { correct } = gradeChoice(question, picked)
    sound.stop()
    setIsChecked(true)
    onPicked(picked)
    cue(correct ? 'correct' : 'wrong')
    if (!correct && !isSilent && isSoundOn()) timer.current = setTimeout(playEvidence, EVIDENCE_MS)
  }
  return (
    <section className="scene-question">
      {count && <p className="scene-count">{count}</p>}
      <h2><RichText text={question.prompt} /></h2>
      <OptionList options={options} type="radio" picked={picked ? [picked] : []} result={grade && { grade }} onPick={setPicked} />
      {grade && (
        <section ref={verdict} className={`scene-verdict ${grade.correct ? 'is-right' : 'is-wrong'}`} role="status">
          <h3><Icon name={grade.correct ? 'check' : 'cross'} size={18} />{grade.correct ? 'Right' : 'Not right'}</h3>
          {feedback && <p><RichText text={feedback} /></p>}
          <p><RichText text={question.explanation} /></p>
          {!isSilent && <button type="button" className="button is-small" onClick={playEvidence}><Icon name="sound" size={18} />Hear that line</button>}
        </section>
      )}
      <StepAction>
        {grade ? (
          <button key="next" type="button" className="button is-primary" onClick={onNext}>{nextLabel}</button>
        ) : (
          <button key="check" type="button" className="button is-primary" disabled={picked === null} onClick={check}>Check</button>
        )}
      </StepAction>
    </section>
  )
}

function LineNotes({ phrase, partner }: { phrase: PlayablePhrase; partner: PlayablePhrase | undefined }) {
  if (phrase.use === 'say') return null
  return (
    <div className="scene-notes">
      <UseTag use={phrase.use} />
      {partner && <p>You would say: <strong lang={partner.lang}>{partner.say}</strong></p>}
    </div>
  )
}
