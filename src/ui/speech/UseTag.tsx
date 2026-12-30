import type { Phrase } from '../../content/index.ts'
import { Icon } from '../components/Icon.tsx'

const USES = {
  say: { icon: 'mic', text: 'You can say this' },
  'say-friends': { icon: 'mic', text: 'You can say this to friends' },
  hear: { icon: 'sound', text: 'You will hear this' },
  'hear-rude': { icon: 'cross', text: 'You may hear this. It is rude, so never say it' },
} as const satisfies Record<Phrase['use'], object>

/** What the learner does with a phrase. The same everywhere. */
export function UseTag({ use }: { use: Phrase['use'] }) {
  return <span className={`use-tag is-${use}`}><Icon name={USES[use].icon} size={16} />{USES[use].text}</span>
}
