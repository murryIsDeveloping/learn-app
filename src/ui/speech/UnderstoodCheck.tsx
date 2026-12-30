import { useState } from 'react'
import { Dialog } from '../components/Dialog.tsx'
import { Icon } from '../components/Icon.tsx'
import { canRecognise } from './recognise.ts'
import { setUnderstood, useUnderstood } from './understood.ts'
import type { Voice } from './useVoice.ts'
import { VoiceProblemNote } from './VoiceProblemNote.tsx'

/** The optional check in a say step. Nothing depends on it. Only there once it was switched on. */
export function UnderstoodCheck({ voice }: { voice: Voice }) {
  const isOn = useUnderstood()
  if (!isOn || !canRecognise()) return null
  const { doing, heard, problem } = voice
  const isChecking = doing === 'checking' || doing === 'check-starting'
  const missed = heard?.filter((part) => !part.isHeard).length ?? 0
  return (
    <div className="understood">
      <button type="button" className={`button ${isChecking ? 'is-on' : ''}`} onClick={() => (isChecking ? voice.stop() : void voice.check())}>
        {isChecking ? <Icon name="stop" size={18} /> : null}
        {doing === 'checking' ? 'Listening. Say it now' : isChecking ? 'Starting' : 'Was I understood?'}
      </button>
      {!heard && !isChecking && <small>You say it once more, for the phone’s speech service.</small>}
      {heard && (
        <div role="status">
          <p>{missed === 0 ? 'It understood you.' : missed === heard.length ? 'It understood something else.' : 'It understood part of it.'}</p>
          <ul className="understood-parts">
            {heard.map((part, index) => (
              <li key={index} className={part.isHeard ? 'is-heard' : ''}>
                <Icon name={part.isHeard ? 'check' : 'cross'} size={16} />
                <span><span className="sr-only">{part.isHeard ? 'Heard: ' : 'Not heard: '}</span>{part.say}</span>
              </li>
            ))}
          </ul>
          <small>Being understood is not the same as sounding right. Your ear decides.</small>
        </div>
      )}
      {problem?.startsWith('check-') && <VoiceProblemNote problem={problem} />}
    </div>
  )
}

/** Turns the check on or off. On only after reading where the voice goes. */
export function UnderstoodSwitch() {
  const isOn = useUnderstood()
  const [isAsking, setIsAsking] = useState(false)
  if (!canRecognise()) return <p>This browser cannot check whether you are understood.</p>
  return (
    <>
      <label className="switch">
        <span>Was I understood? <small>Optional. Sends your voice to a speech service</small></span>
        <input type="checkbox" role="switch" checked={isOn} onChange={(event) => (event.target.checked ? setIsAsking(true) : setUnderstood(false))} />
        <span className="switch-track" aria-hidden="true" />
      </label>
      {isAsking && (
        <Dialog title="Your voice leaves the phone" onClose={() => setIsAsking(false)}>
          <p>When you tap <strong>Was I understood?</strong>, this browser hands what you say to the phone’s speech service. That is probably Google’s, on Google’s computers.</p>
          <p>We do not know how long it is kept. Say only the phrase, nothing private.</p>
          <p>It happens only when you tap that button. Recording and playing yourself stays on this phone. The answer never changes your XP or stars.</p>
          <button
            type="button"
            className="button is-primary"
            onClick={() => {
              setUnderstood(true)
              setIsAsking(false)
            }}
          >
            Turn it on
          </button>
          <button type="button" className="button is-quiet" onClick={() => setIsAsking(false)}>Keep it off</button>
        </Dialog>
      )}
    </>
  )
}
