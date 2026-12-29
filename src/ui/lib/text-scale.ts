import { useSyncExternalStore } from 'react'

const read = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1

function subscribe(listener: () => void): () => void {
  window.addEventListener('resize', listener)
  // Larger text makes the page taller, which is the only sign that the browser gives.
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(listener)
  observer?.observe(document.body)
  return () => {
    window.removeEventListener('resize', listener)
    observer?.disconnect()
  }
}

/** 2 when the learner has set text to 200%. */
export const useTextScale = (): number => useSyncExternalStore(subscribe, read)
