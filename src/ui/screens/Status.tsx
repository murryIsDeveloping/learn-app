import { Component, type ReactNode } from 'react'
import { Mascot } from '../components/Mascot.tsx'
import { navigate } from '../lib/router.ts'

export function Loading() {
  return (
    <main className="page status-page" aria-busy="true">
      <Mascot size={120} />
      <p>Finding the matches</p>
    </main>
  )
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="page status-page">
      <Mascot mood="oops" size={140} />
      <h1>That did not load</h1>
      <p>Check your connection and try again. Your progress is safe.</p>
      <button type="button" className="button is-primary" onClick={onRetry}>Try again</button>
      <button type="button" className="button is-quiet" onClick={() => navigate({ screen: 'home' })}>Home</button>
    </main>
  )
}

export function NotFound() {
  return (
    <main className="page status-page">
      <Mascot mood="think" size={140} />
      <h1>Nothing here</h1>
      <p>This page does not exist, or not any more.</p>
      <button type="button" className="button is-primary" onClick={() => navigate({ screen: 'home' })}>Home</button>
    </main>
  )
}

/** Keeps one broken screen from taking the app down. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { hasFailed: boolean }> {
  override state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  override render() {
    if (!this.state.hasFailed) return this.props.children
    return (
      <main className="page status-page">
        <Mascot mood="oops" size={140} />
        <h1>Something fell over</h1>
        <p>Your saved progress is safe. Restarting usually fixes this.</p>
        <button
          type="button"
          className="button is-primary"
          onClick={() => {
            history.replaceState(null, '', '#/')
            location.reload()
          }}
        >
          Restart
        </button>
      </main>
    )
  }
}
