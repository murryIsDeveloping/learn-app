import { useEffect, useState } from 'react'
import type { LoadStatus } from '../../storage/index.ts'
import { downloadText } from '../lib/download.ts'
import { setPrefs, usePrefs } from '../lib/prefs.ts'
import { useStore, useStoreState } from '../lib/store.ts'
import { installUpdate, useUpdates } from '../lib/updates.ts'

const STATUS_TEXT: Partial<Record<LoadStatus, string>> = {
  recovered: 'Some saved progress was damaged. Everything readable was kept.',
  lost: 'Your saved progress could not be read, so this is a fresh start.',
  newer: 'Your progress was saved by a newer version. Update the app before playing, or new progress will not be kept.',
  unavailable: 'This browser is blocking storage. You can play, but nothing will be remembered.',
}

/** Messages about saving and updates. During a lesson only SaveWarning shows. */
export function Notices() {
  const store = useStore()
  const { status, corruptKey } = useStoreState()
  const { hasUpdate } = useUpdates()
  const text = STATUS_TEXT[status]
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
      {hasUpdate && (
        <div className="notice" role="status">
          <p>A new version is ready.</p>
          <div><button type="button" className="button is-small" onClick={installUpdate}>Update now</button></div>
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
