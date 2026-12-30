import { useEffect } from 'react'
import type { PlayablePhrase } from '../../content/index.ts'
import { Icon } from '../components/Icon.tsx'
import { isSoundOn } from '../lib/feel.ts'
import { getQuiet, useQuiet } from './quiet.ts'
import { UseTag } from './UseTag.tsx'
import { useVoice } from './useVoice.ts'

/** What the other person says, for the learner to answer. Heard first, then also readable. */
export function ReplyLine({ phrase, isBlocked }: { phrase: PlayablePhrase; /** The microphone is on. */ isBlocked: boolean }) {
  const voice = useVoice(phrase)
  const { canListen } = useQuiet()
  useEffect(() => {
    if (isSoundOn() && getQuiet().canListen) void voice.play('model', false)
  }, [])
  const isPlaying = voice.doing === 'model'
  return (
    <div className="reply">
      <button type="button" className={`reply-play ${isPlaying ? 'is-on' : ''}`} aria-label={isPlaying ? 'Stop them' : 'Hear them'} disabled={isBlocked} onClick={() => (isPlaying ? voice.stop() : void voice.play('model'))}>
        <Icon name={isPlaying ? 'stop' : 'sound'} size={24} />
      </button>
      <p><small>They say</small>{voice.hasHeard || !canListen ? <><strong>{phrase.say}</strong>{phrase.use !== 'say' && <UseTag use={phrase.use} />}</> : <span>Tap to hear them</span>}</p>
    </div>
  )
}
