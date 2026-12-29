import { DAILY_GOALS, updateSettings } from '../../engine/index.ts'
import { Lamp, Mascot } from '../components/Mascot.tsx'
import { setPrefs } from '../lib/prefs.ts'
import { useProgress, useStore } from '../lib/store.ts'
import { GOAL_WORDS } from './goal-words.ts'

export function WelcomeScreen() {
  const store = useStore()
  const { settings } = useProgress()
  return (
    <main className="welcome">
      <div className="welcome-scene" aria-hidden="true">
        <span className="welcome-lamp"><Lamp lit size={110} /></span>
        <span className="welcome-bobbin"><Mascot mood="happy" size={190} /></span>
      </div>
      <h1>I'm Bobbin. I like small bright things.</h1>
      <p>Each lesson is a lamp. Light one in a few minutes, then come back for another.</p>
      <fieldset className="goal-picker">
        <legend>How bright should a day be?</legend>
        {DAILY_GOALS.map((goal) => (
          <label key={goal} className={settings.dailyGoal === goal ? 'is-picked' : ''}>
            <input
              type="radio"
              name="goal"
              checked={settings.dailyGoal === goal}
              onChange={() => store.update((before) => ({ progress: updateSettings(before, { dailyGoal: goal }) }))}
            />
            <strong>{GOAL_WORDS[goal]}</strong>
            <small>{goal} XP</small>
          </label>
        ))}
      </fieldset>
      <button type="button" className="button is-primary" onClick={() => setPrefs({ welcomed: true })}>Let's go</button>
    </main>
  )
}
