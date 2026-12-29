import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App.tsx'
import { openProgressRepository } from './storage/index.ts'
import { createProgressStore, StoreContext } from './ui/lib/store.ts'
import { startUpdates } from './ui/lib/updates.ts'
import { listenForInstall } from './ui/screens/InstallHint.tsx'
import { ErrorBoundary } from './ui/screens/Status.tsx'
import './ui/styles/index.css'

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root element')

const store = createProgressStore(openProgressRepository())
listenForInstall()
startUpdates(registerSW)

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <StoreContext value={store}>
        <App />
      </StoreContext>
    </ErrorBoundary>
  </StrictMode>,
)
