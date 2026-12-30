import { useEffect, useState } from 'react'
import type { LoadStatus } from '../../storage/index.ts'
import { localDay, type Gains } from '../../engine/index.ts'
import { downloadText } from '../lib/download.ts'
import { useClock } from '../lib/clock.ts'
import { setPrefs, usePrefs } from '../lib/prefs.ts'
import { useStore, useStoreState, type StoreState } from '../lib/store.ts'
import { installUpdate, putOffUpdate, useUpdates } from '../lib/updates.ts'

const STATUS_TEXT: Partial<Record<LoadStatus, string>> = {
  recovered: 'Some saved progress was damaged. Everything readable was kept.',
  lost: 'Your saved progress could not be read, so this is a fresh start.',
  newer: 'Your progress was saved by a newer version. Update the app before playing, or new progress will not be kept.',
  unavailable: 'This browser is blocking storage. You can play, but nothing will be remembered.',
}

/** What an older copy filled in can be long out of date, so its day is named. */
function describeStatus(status: LoadStatus, oldCopy: StoreState['oldCopy']): string | undefined {
  if (status !== 'recovered' || !oldCopy) return STATUS_TEXT[status]
  const day = oldCopy.savedAt === null ? '' : ` of ${new Date(oldCopy.savedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`
  return `Some saved progress was damaged. What could not be read comes from an older copy${day}, so some of it may be missing.`
}

export function describeGains(gains: Gains | null): string {
  const count = (n: number, name: string) => (n > 0 ? [`${n} new ${name}${n === 1 ? '' : 's'}`] : [])
  const parts = gains ? [...count(gains.paths, 'path'), ...count(gains.sideQuests, 'side quest'), ...count(gains.lessons, 'lesson')] : []
  if (parts.length === 0) return 'A new version is ready.'
  const last = parts.pop()
  return `The next version brings ${parts.length > 0 ? `${parts.join(', ')} and ` : ''}${last}.`
}

/** Messages about saving and updates. During a lesson only SaveWarning shows. */
export function Notices() {
  const store = useStore()
  const { status, corruptKey, oldCopy } = useStoreState()
  const { hasUpdate, gains, putOffOn } = useUpdates()
  const today = localDay(useClock())
  const text = describeStatus(status, oldCopy)
  const damaged = corruptKey ? store.repository.readCorrupt(corruptKey) : null
  return (
    <div className="notices">
      <SaveWarning />
      {text && (
        <div className="notice is-warning" role="alert">
          <p>{text}</p>
          <div>
            {damaged !== null && (
              <button type="button" className="button is-small" onClick={() => downloadText('sidequest-damaged.json', damaged)}>Download the damaged data</button>
            )}
            {status !== 'newer' && <button type="button" className="button is-small" onClick={store.dismissStatus}>OK</button>}
          </div>
        </div>
      )}
      {hasUpdate && putOffOn !== today && (
        <div className="notice" role="status">
          <p><strong>{describeGains(gains)}</strong> Your progress stays.</p>
          <div>
            <button type="button" className="button is-small" onClick={installUpdate}>Update now</button>
            {/* Nothing is saved until the update in that case, so it cannot wait. */}
            {status !== 'newer' && <button type="button" className="button is-small is-quiet" onClick={() => putOffUpdate(today)}>Later</button>}
          </div>
        </div>
      )}
      <OfflineNotice />
    </div>
  )
}

/** Shown wherever closing the app would lose something. */
export function SaveWarning() {
  const store = useStore()
  const { saveFailed } = useStoreState()
  if (!saveFailed) return null
  return (
    <div className="notice is-warning" role="alert">
      <p><strong>Not saved.</strong> Your phone may be out of space. Free some up and try again before you close the app, or your latest XP is lost.</p>
      <div><button type="button" className="button is-small" onClick={() => store.update((progress) => ({ progress }))}>Try again</button></div>
    </div>
  )
}

/** Once ever, when the app can first be used without a connection. */
function OfflineNotice() {
  const { isOfflineReady } = useUpdates()
  const { offlineNoticeSeen } = usePrefs()
  const [isOpen, setIsOpen] = useState(!offlineNoticeSeen)
  const isShown = isOfflineReady && isOpen
  useEffect(() => {
    if (isShown) setPrefs({ offlineNoticeSeen: true })
  }, [isShown])
  if (!isShown) return null
  return (
    <div className="notice is-slim" role="status">
      <p>Ready to play with no signal.</p>
      <button type="button" className="button is-small" onClick={() => setIsOpen(false)}>OK</button>
    </div>
  )
}
