import { useState } from 'react'
import { Dialog } from '../components/Dialog.tsx'
import { setConsent, useConsent } from './consent.ts'
import { canRecognise } from './recognise.ts'
import { noteService } from './service.ts'

/** Says where the voice goes, before it goes anywhere. Closing it is not an answer. */
export function ConsentDialog({ onClose }: { onClose: () => void }) {
  const answer = (consent: 'yes' | 'no') => () => {
    setConsent(consent)
    // Failures from before a fresh yes do not count.
    if (consent === 'yes') noteService(true)
    onClose()
  }
  return (
    <Dialog title="Shall I check what you say?" onClose={onClose}>
      <p>When you tap <strong>Speak</strong>, your voice goes to your phone’s speech service, probably Google. It writes down the words it hears, and I compare them with the phrase.</p>
      <p>We don’t know how long your voice is kept there. Say only the phrase, nothing private.</p>
      <p>If you say no, you record yourself and compare by ear. That stays on this phone. You can change this in the settings.</p>
      <button type="button" className="button is-primary" onClick={answer('yes')}>Yes, check me</button>
      <button type="button" className="button is-quiet" onClick={answer('no')}>No, I’ll compare by ear</button>
    </Dialog>
  )
}

/** For the settings. */
export function ConsentSwitch() {
  const isOn = useConsent() === 'yes'
  const [isAsking, setIsAsking] = useState(false)
  if (!canRecognise()) return <p>This browser has no speech service, so the app can’t check what you say.</p>
  return (
    <>
      <label className="switch">
        <span>Check what I say <small>Sends your voice to a speech service</small></span>
        <input type="checkbox" role="switch" checked={isOn} onChange={(event) => (event.target.checked ? setIsAsking(true) : setConsent('no'))} />
        <span className="switch-track" aria-hidden="true" />
      </label>
      {isAsking && <ConsentDialog onClose={() => setIsAsking(false)} />}
    </>
  )
}
