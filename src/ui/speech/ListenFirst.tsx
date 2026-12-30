import { useContext, useEffect } from 'react'
import type { PlayablePhrase } from '../../content/index.ts'
import { isSoundOn } from '../lib/feel.ts'
import { PhraseContext } from './context.ts'
import { PhrasePlayer } from './PhrasePlayer.tsx'
import { getQuiet, useQuiet } from './quiet.ts'
import { useVoice } from './useVoice.ts'

/** A phrase to hear before answering. Who cannot listen now reads it instead, for the same credit. */
export function ListenFirst({ phraseId, isDone }: { phraseId: string; isDone: boolean }) {
  const phrase = useContext(PhraseContext)(phraseId)
  return phrase ? <Listen phrase={phrase} isDone={isDone} /> : null
}

function Listen({ phrase, isDone }: { phrase: PlayablePhrase; isDone: boolean }) {
  const voice = useVoice(phrase)
  const { canListen } = useQuiet()
  useEffect(() => {
    if (!isDone && isSoundOn() && getQuiet().canListen) void voice.play('model', false)
  }, [])
  // A recording that does not play must not make the question impossible.
  const showWords = isDone || !canListen || voice.problem === 'no-sound'
  return <PhrasePlayer phrase={phrase} voice={voice} showWords={showWords} showMeaning={isDone} isDone={isDone} onShowWords={() => {}} />
}
