import { useSyncExternalStore } from 'react'
import { Icon } from '../components/Icon.tsx'
import { setPrefs, usePrefs } from '../lib/prefs.ts'
import { useUpdates, type UpdateState } from '../lib/updates.ts'

/** Chrome's event for its own install dialog. Not in TypeScript's DOM types. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>
}

let promptEvent: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const setPrompt = (event: InstallPromptEvent | null) => {
  promptEvent = event
  listeners.forEach((listener) => listener())
}

/** Call once at startup: the browser sends the event early. */
export function listenForInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    setPrompt(event as InstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => setPrompt(null))
}

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in navigator && navigator.standalone === true)
const isAppleTouch = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)

const INSTALL_TEXT: Record<UpdateState['offlineCopy'], string> = {
  ready: 'Install it and it works with no signal.',
  saving: 'Your phone is still saving the lessons. Once that is done, it works with no signal.',
  none: 'Install it and start with one tap.',
}
/** An iPhone gives the installed app its own storage, so everything is fetched again there. */
const APPLE_TEXT = 'Tap Share, then Add to Home Screen. Open it there with signal first, and it saves the lessons for when you have none.'

export function InstallHint({ hasFinishedLesson }: { hasFinishedLesson: boolean }) {
  const { installHintDismissed } = usePrefs()
  const { offlineCopy } = useUpdates()
  const event = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => promptEvent,
  )
  if (!hasFinishedLesson || installHintDismissed || isInstalled() || (!event && !isAppleTouch())) return null
  return (
    <aside className="install" aria-label="Install the app">
      <div>
        <strong>Keep it in your pocket</strong>
        <p>{event ? INSTALL_TEXT[offlineCopy] : APPLE_TEXT}</p>
        {event && (
          <button
            type="button"
            className="button is-small"
            onClick={() => {
              void event.prompt()
              setPrompt(null)
            }}
          >
            Install
          </button>
        )}
      </div>
      <button type="button" className="icon-button" aria-label="Dismiss install hint" onClick={() => setPrefs({ installHintDismissed: true })}>
        <Icon name="close" size={20} />
      </button>
    </aside>
  )
}
