import { useContext, useEffect } from 'react'
import type { PlayablePhrase } from '../../content/index.ts'
import { isSoundOn } from '../lib/feel.ts'
import { PhraseContext } from './context.ts'
import { PhrasePlayer } from './PhrasePlayer.tsx'
import { getQuiet } from './quiet.ts'
import { useVoice } from './useVoice.ts'

/** Lets the sound for a right or wrong answer go first. */
const WAIT_MS = 700

/** The phrase a question was about, to hear once it is answered. */
export function PhraseAfter({ phraseId }: { phraseId: string }) {
  const phrase = useContext(PhraseContext)(phraseId)
  return phrase ? <Player phrase={phrase} /> : null
}

function Player({ phrase }: { phrase: PlayablePhrase }) {
  const voice = useVoice(phrase)
  useEffect(() => {
    if (!isSoundOn() || !getQuiet().canListen) return
    const timer = setTimeout(() => void voice.play('model', false), WAIT_MS)
    return () => clearTimeout(timer)
  }, [])
  return <PhrasePlayer phrase={phrase} voice={voice} showWords showMeaning isDone onShowWords={() => {}} />
}
