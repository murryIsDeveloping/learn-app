import { totalXp, viewStreak } from '../../engine/index.ts'
import { catalog, type WorldContent } from '../../content/index.ts'
import { Flame, Icon } from '../components/Icon.tsx'
import { useClock } from '../lib/clock.ts'
import { useIsNew } from '../lib/known.ts'
import { setPrefs, usePrefs } from '../lib/prefs.ts'
import { toHash } from '../lib/router.ts'
import { useProgress } from '../lib/store.ts'
import { describeWorld, openWorlds, stageOf } from '../lib/world.ts'

/** Where the app starts when there is more than one world. */
export function ChooserScreen() {
  const progress = useProgress()
  const clock = useClock()
  const { hasChosenWorld } = usePrefs()
  const streak = viewStreak(progress.streak, clock)
  const isMovedIn = !hasChosenWorld && totalXp(progress) > 0
  return (
    <main className="page chooser">
      <header className="home-top">
        <h1 className="wordmark">Sidequest</h1>
        <span className="chip" role="img" aria-label={`${streak.current} day streak${streak.activeToday ? '' : ', not lit yet today'}`}>
          <Flame lit={streak.activeToday} size={22} />{streak.current}
        </span>
      </header>
      <p className="chooser-ask">Where to today?</p>
      {isMovedIn && <p className="chooser-note">There is more than one place now. What you did so far is safe in {catalog.worldOf('').world.title}.</p>}
      <ul className="worlds">
        {openWorlds().map((content) => <li key={content.world.id}><WorldCard content={content} /></li>)}
      </ul>
    </main>
  )
}

function WorldCard({ content }: { content: WorldContent }) {
  const progress = useProgress()
  const clock = useClock()
  const isNew = useIsNew()
  const world = describeWorld(content, progress)
  const { scene: { CardPicture, className, words }, level } = world
  const data = stageOf(world, clock)
  const isStarted = Object.keys(world.progress.days).length > 0
  return (
    <a className={`world-card ${className}`} href={toHash({ screen: 'home', worldId: content.world.id })} onClick={() => setPrefs({ hasChosenWorld: true })}>
      <div className="world-view" aria-hidden="true"><CardPicture data={data} /></div>
      <div className="world-label">
        <div>
          <h2>{content.world.title}</h2>
          <p>{isStarted ? `Level ${level.level}, ${words.progress(data)}` : 'Not started yet'}</p>
        </div>
        <span className="world-go" aria-hidden="true"><Icon name="forward" size={26} /></span>
      </div>
      {data.due > 0 ? <span className="world-tag">{words.dueTag(data.due)}</span> : content.modules.every(isNew) && <span className="world-tag">New</span>}
    </a>
  )
}
