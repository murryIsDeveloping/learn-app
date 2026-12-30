import { Icon } from '../components/Icon.tsx'
import type { PlayablePhrase } from '../../content/index.ts'
import { setQuiet, useQuiet } from './quiet.ts'
import { isSpeaking, type Voice } from './useVoice.ts'
import { UseTag } from './UseTag.tsx'
import { VoiceProblemNote } from './VoiceProblemNote.tsx'

/** Hear a phrase, normal or slow. The words are for `showWords`, or for who cannot listen now. */
export function PhrasePlayer({
  phrase,
  voice,
  showWords,
  showMeaning,
  onShowWords,
  placeholder = 'Listen first',
  isDone = false,
}: {
  phrase: PlayablePhrase
  voice: Voice
  showWords: boolean
  showMeaning: boolean
  /** Asked for the words instead of the sound. */
  onShowWords: () => void
  /** Where the words will be. */
  placeholder?: string
  /** After an answer nobody needs a way around listening any more. */
  isDone?: boolean
}) {
  const { canListen } = useQuiet()
  const isPlaying = voice.doing === 'model' || voice.doing === 'compare-model'
  const isSlow = voice.doing === 'slow'
  const isBusy = isSpeaking(voice.doing)
  return (
    <div className="phrase">
      <div className="phrase-main">
        <button
          type="button"
          className={`phrase-play ${isPlaying ? 'is-on' : ''}`}
          aria-label={isPlaying ? 'Stop' : 'Play'}
          disabled={isBusy}
          onClick={() => (isPlaying ? voice.stop() : void voice.play('model'))}
        >
          <Icon name={isPlaying ? 'stop' : 'sound'} size={34} />
        </button>
        <div className="phrase-words">
          {showWords ? <strong className="phrase-say">{phrase.say}</strong> : <span className="phrase-hidden">{placeholder}</span>}
          {showMeaning && <span className="phrase-meaning">{phrase.meaning}</span>}
          {showWords && <UseTag use={phrase.use} />}
        </div>
      </div>
      <div className="phrase-row">
        <button type="button" className="button is-small" disabled={isBusy} onClick={() => (isSlow ? voice.stop() : void voice.play('slow'))}>
          {isSlow && <Icon name="stop" size={18} />}{isSlow ? 'Stop' : 'Slower'}
        </button>
        {!showWords && (
          <button
            type="button"
            className="button is-small is-quiet"
            onClick={() => {
              setQuiet({ canListen: false })
              voice.stop()
              onShowWords()
            }}
          >
            {canListen ? 'Can’t listen now' : 'Show the words'}
          </button>
        )}
        {!isDone && showWords && !canListen && (
          <button type="button" className="button is-small is-quiet" onClick={() => setQuiet({ canListen: true })}>I can listen again</button>
        )}
      </div>
      {voice.problem === 'no-sound' && <VoiceProblemNote problem="no-sound" />}
    </div>
  )
}
