import { useRef, useState, type ChangeEvent } from 'react'
import { catalog } from '../../content/index.ts'
import { countCompleted, totalXp, countMissionsDone, DAILY_GOALS, EMPTY_PROGRESS, localDay, updateSettings, type Progress, type Settings } from '../../engine/index.ts'
import { announce } from '../components/Announcer.tsx'
import { Dialog } from '../components/Dialog.tsx'
import { Icon } from '../components/Icon.tsx'
import { readClock } from '../lib/clock.ts'
import { downloadText } from '../lib/download.ts'
import { setPrefs, usePrefs, type Theme } from '../lib/prefs.ts'
import { toHash } from '../lib/router.ts'
import { dropAllRuns } from '../lib/runs.ts'
import { SpeakingLink } from '../speech/SpeakingLink.tsx'
import { useProgress, useStore } from '../lib/store.ts'
import { useChangeLook, useHere, useStage, useScene } from '../lib/world.ts'
import { GOAL_WORDS } from './goal-words.ts'

const THEMES: [Theme, string][] = [['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]

export function SettingsScreen() {
  const store = useStore()
  const progress = useProgress()
  const here = useHere()
  const { theme } = usePrefs()
  const { SceneSettings } = useScene()
  const stage = useStage()
  const changeLook = useChangeLook()
  const [asking, setAsking] = useState<{ kind: 'reset' } | { kind: 'import'; progress: Progress } | null>(null)
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const { settings } = progress

  const change = (changes: Partial<Settings>) =>
    store.update((before) => ({ progress: updateSettings(before, changes) }))
  const say = (text: string, isError = false) => {
    setMessage({ text, isError })
    announce(text)
  }

  const exportFile = () => {
    downloadText(`sidequest-${localDay(readClock())}.json`, store.repository.exportText(progress))
    say('Saved a file with your progress.')
  }
  const readImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const chosen = input.files?.[0]
    if (!chosen) return
    try {
      const parsed = store.repository.parseImport(await chosen.text())
      if (parsed.ok) setAsking({ kind: 'import', progress: parsed.progress })
      else say(parsed.error, true)
    } catch {
      say('That file could not be read.', true)
    } finally {
      // So that choosing the same file again counts as a change.
      input.value = ''
    }
  }
  const replaceWith = (next: Progress, done: string) => {
    const result = store.replace(next)
    setAsking(null)
    if (result.ok) {
      dropAllRuns()
      say(done)
    }
    else say('That did not save. Your phone may be out of space. Nothing was changed.', true)
  }

  return (
    <main className="page settings">
      <a className="back-link" href={toHash(here({ screen: 'profile' }))}><Icon name="back" size={20} />You</a>
      <h1 className="page-title">Settings</h1>

      <fieldset className="goal-picker">
        <legend>Daily goal</legend>
        {DAILY_GOALS.map((goal) => (
          <label key={goal} className={settings.dailyGoal === goal ? 'is-picked' : ''}>
            <input type="radio" name="goal" checked={settings.dailyGoal === goal} onChange={() => change({ dailyGoal: goal })} />
            <strong>{GOAL_WORDS[goal]}</strong>
            <small>{goal} XP</small>
          </label>
        ))}
      </fieldset>
      <fieldset className="goal-picker">
        <legend>Theme</legend>
        {THEMES.map(([value, label]) => (
          <label key={value} className={theme === value ? 'is-picked' : ''}>
            <input type="radio" name="theme" checked={theme === value} onChange={() => setPrefs({ theme: value })} />
            <strong>{label}</strong>
          </label>
        ))}
      </fieldset>

      {SceneSettings && <SceneSettings data={stage} onLook={changeLook} />}

      <div className="switches">
        <Switch label="Sound" isOn={settings.sound} onChange={(sound) => change({ sound })} />
        <Switch label="Vibration" isOn={settings.haptics} onChange={(haptics) => change({ haptics })} />
      </div>

      <SpeakingLink />

      <section className="data" aria-labelledby="data-title">
        <h2 id="data-title" className="section-title">Your progress</h2>
        <p>It lives on this device only. Save a file to move it or keep it safe.</p>
        <button type="button" className="button" onClick={exportFile}>Save to a file</button>
        <button type="button" className="button" onClick={() => file.current?.click()}>Load from a file</button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Progress file" onChange={readImport} />
        <button type="button" className="button is-danger" onClick={() => setAsking({ kind: 'reset' })}>Start over</button>
        {message && <p className={`data-message ${message.isError ? 'is-error' : ''}`}>{message.text}</p>}
      </section>

      {asking?.kind === 'reset' && (
        <Dialog title="Start all over?" onClose={() => setAsking(null)}>
          <p>In the app you go back to zero: {countCompleted(progress, catalog.modules, 'any')} finished lessons, {totalXp(progress)} XP, your streak, badges and bookmarks are gone. A hidden safety copy stays on this device.</p>
          <button type="button" className="button is-danger" onClick={() => replaceWith(EMPTY_PROGRESS, 'Everything was reset.')}>Yes, start over</button>
          <button type="button" className="button is-quiet" onClick={() => setAsking(null)}>Keep my progress</button>
        </Dialog>
      )}
      {asking?.kind === 'import' && (
        <Dialog title="Use this file?" onClose={() => setAsking(null)}>
          <table className="import-table">
            <thead><tr><td /><th scope="col">Now</th><th scope="col">File</th></tr></thead>
            <tbody>
              <tr><th scope="row">Finished</th><td>{countCompleted(progress, catalog.modules, 'any')}</td><td>{countCompleted(asking.progress, catalog.modules, 'any')}</td></tr>
              <tr><th scope="row">XP</th><td>{totalXp(progress)}</td><td>{totalXp(asking.progress)}</td></tr>
              <tr><th scope="row">Missions done</th><td>{countMissionsDone(progress)}</td><td>{countMissionsDone(asking.progress)}</td></tr>
              <tr><th scope="row">Bookmarks</th><td>{Object.keys(progress.bookmarks).length}</td><td>{Object.keys(asking.progress.bookmarks).length}</td></tr>
              <tr><th scope="row">Best streak</th><td>{progress.streak.best}</td><td>{asking.progress.streak.best}</td></tr>
            </tbody>
          </table>
          <p>The file replaces what is on this device. They are not added together.</p>
          <button type="button" className="button is-primary" onClick={() => replaceWith(asking.progress, 'Progress loaded from the file.')}>Use the file</button>
          <button type="button" className="button is-quiet" onClick={() => setAsking(null)}>Keep what I have</button>
        </Dialog>
      )}
    </main>
  )
}

function Switch({ label, isOn, onChange }: { label: string; isOn: boolean; onChange: (isOn: boolean) => void }) {
  return (
    <label className="switch">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={isOn} onChange={(event) => onChange(event.target.checked)} />
      <span className="switch-track" aria-hidden="true" />
    </label>
  )
}
