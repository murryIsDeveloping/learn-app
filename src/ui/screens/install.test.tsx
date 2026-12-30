// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { RegisterSWOptions } from 'vite-plugin-pwa/types'
import { render } from '../test-tools.tsx'

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

/** Starts the app's update code as at startup and shows the card. */
async function open(serviceWorker: object | null) {
  vi.resetModules()
  const { InstallHint, listenForInstall } = await import('./InstallHint.tsx')
  const { startUpdates } = await import('../lib/updates.ts')
  vi.stubGlobal('navigator', { userAgent: 'Android', maxTouchPoints: 5, ...(serviceWorker && { serviceWorker }) })
  let options: RegisterSWOptions = {}
  startUpdates((given) => {
    options = given
    return async () => {}
  })
  listenForInstall()
  window.dispatchEvent(new Event('beforeinstallprompt'))
  render(<InstallHint hasFinishedLesson />)
  return options
}
const text = () => document.querySelector('.install p')?.textContent

it('promises no signal only once everything is saved', async () => {
  let saved = () => {}
  await open({ ready: new Promise<void>((resolve) => (saved = resolve)) })
  expect(text()).toBe('Your phone is still saving the lessons. Once that is done, it works with no signal.')
  await act(async () => saved())
  expect(text()).toBe('Install it and it works with no signal.')
})

it('promises nothing when the browser cannot save the app', async () => {
  await open(null)
  expect(text()).toBe('Install it and start with one tap.')
})

it('promises nothing when saving went wrong', async () => {
  const options = await open({ ready: new Promise(() => {}) })
  act(() => options.onRegisterError?.(new Error('blocked')))
  expect(text()).toBe('Install it and start with one tap.')
})
