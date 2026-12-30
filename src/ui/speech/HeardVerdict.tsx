import type { Verdict } from '../../engine/index.ts'
import { Icon } from '../components/Icon.tsx'
import type { Voice } from './useVoice.ts'

const TITLE = { understood: 'Understood', partly: 'Partly understood', other: 'It heard something else', unclear: 'I didn’t catch that' } as const

/** What the speech service understood, part by part, and never more than that. */
export function HeardVerdict({ verdict, voice }: { verdict: Verdict; voice: Voice }) {
  const { kind, parts, also } = verdict
  const isSlow = voice.doing === 'slow'
  const hasMissed = parts.some((part) => !part.isHeard)
  return (
    <section className={`heard is-${kind}`}>
      <div role="status">
        <h2><Icon name={kind === 'understood' ? 'check' : kind === 'partly' ? 'hint' : 'cross'} size={22} />{TITLE[kind]}</h2>
        {kind === 'unclear' ? <p>The answer came back in another language, so it says nothing about how you spoke. Try once more.</p> : <ul className="heard-parts">
          {parts.map((part, index) => (
            <li key={index} className={`${part.isHeard ? 'is-heard' : ''} ${isSlow && !part.isHeard ? 'is-now' : ''}`}>
              <Icon name={part.isHeard ? 'check' : 'cross'} size={16} />
              <span><span className="sr-only">{part.isHeard ? 'Heard: ' : 'Not heard: '}</span>{part.say}</span>
            </li>
          ))}
        </ul>}
        {also.length > 0 && <p>It {kind === 'other' ? '' : 'also '}heard: <strong>{also.join(', ')}</strong></p>}
        {kind === 'partly' && !hasMissed && also.length === 0 && <p>Every part was there, but it heard more than the phrase.</p>}
      </div>
      {kind !== 'understood' && (
        <button type="button" className="button is-small" onClick={() => (isSlow ? voice.stop() : void voice.play('slow'))}>
          <Icon name={isSlow ? 'stop' : 'sound'} size={18} />{isSlow ? 'Stop' : 'Hear it slowly'}
        </button>
      )}
      <small>This shows whether a machine understood the words. It does not judge accent or pitch.</small>
    </section>
  )
}
