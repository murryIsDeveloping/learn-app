import { catalog } from '../../content/index.ts'
import { Icon } from '../components/Icon.tsx'
import { toHash } from '../lib/router.ts'
import { useHere } from '../lib/world.ts'
import { ConsentSwitch } from './ConsentDialog.tsx'
import { TRIAL } from './trial/trial.ts'

/** Everyone whose voices are in the app, each named once. */
export const voiceCredits = (credits: readonly (string | undefined)[]): string =>
  [...new Set(credits.filter((credit) => credit !== undefined))].join(', ')

/** For the settings: the way to "Try speaking", and the credit that the voices need. */
export function SpeakingLink() {
  const here = useHere()
  return (
    <section className="speaking-link" aria-labelledby="speaking-title">
      <h2 id="speaking-title" className="section-title">Speaking</h2>
      <a className="row-link" href={toHash(here({ screen: 'speaking' }))}>
        <Icon name="mic" /><span><strong>Try speaking</strong><small>A mini lesson in Japanese, no XP</small></span><Icon name="forward" />
      </a>
      <ConsentSwitch />
      <p>Voices: {voiceCredits([TRIAL.audioCredit, ...catalog.modules.map((module) => module.audioCredit)])}</p>
    </section>
  )
}
