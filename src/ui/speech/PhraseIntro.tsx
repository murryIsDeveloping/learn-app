import { useContext, useEffect } from 'react'
import type { PlayablePhrase } from '../../content/index.ts'
import { isSoundOn } from '../lib/feel.ts'
import { PhraseContext } from './context.ts'
import { PhrasePlayer } from './PhrasePlayer.tsx'
import { getQuiet } from './quiet.ts'
import { useVoice } from './useVoice.ts'

/** Introduces a phrase: how it sounds, what it means and what it is made of. */
export function PhraseIntro({ phraseId }: { phraseId: string }) {
  const phrase = useContext(PhraseContext)(phraseId)
  return phrase ? <Intro phrase={phrase} /> : null
}

function Intro({ phrase }: { phrase: PlayablePhrase }) {
  const voice = useVoice(phrase)
  useEffect(() => {
    if (isSoundOn() && getQuiet().canListen) void voice.play('model', false)
  }, [])
  const parts = phrase.parts?.filter((part) => part.meaning !== undefined) ?? []
  return (
    <div className="intro">
      <PhrasePlayer phrase={phrase} voice={voice} showWords showMeaning isDone onShowWords={() => {}} />
      {parts.length > 0 && (
        <dl className="intro-parts" aria-label="Its parts">
          {parts.map((part, index) => <div key={index}><dt>{part.say}</dt><dd>{part.meaning}</dd></div>)}
        </dl>
      )}
    </div>
  )
}
