import { catalog } from '../../content/index.ts'
import { isQuietLesson } from '../../content/tone.ts'
import {
  dueSteps,
  EMPTY_DAY,
  isGoalReached,
  isQuestDone,
  isSideQuest,
  lastFinishedAt,
  localDay,
  mainModules,
  pickQuickReview,
  questProgress,
  questsForDay,
  unlockedMissions,
  viewStreak,
} from '../../engine/index.ts'
import { Flame, Icon } from '../components/Icon.tsx'
import { Meter } from '../components/Meter.tsx'
import { PathList } from '../components/PathList.tsx'
import { UpLink } from '../components/UpLink.tsx'
import { useClock } from '../lib/clock.ts'
import { findUnfinished, findUpNext } from '../lib/continue.ts'
import { capital } from '../lib/count.ts'
import { useIsNew } from '../lib/known.ts'
import { usePrefs } from '../lib/prefs.ts'
import { navigate, toHash } from '../lib/router.ts'
import { readLessonRuns, readRun, reviewPlace } from '../lib/runs.ts'
import { shortTitle } from '../lib/titles.ts'
import { bossWords } from '../lib/tone.tsx'
import { hasChoice, useHere, useStage, useWorld, waitingIn } from '../lib/world.ts'
import { InstallHint } from './InstallHint.tsx'

export function HomeScreen() {
  const { world, modules, progress, level, hasStep, scene } = useWorld()
  const here = useHere()
  const stage = useStage()
  const { DayMeter, HomePicture, words } = scene
  const { lastModules, lastModuleId } = usePrefs()
  const isNew = useIsNew()
  const clock = useClock()
  const today = localDay(clock)
  const day = progress.days[today] ?? EMPTY_DAY
  const streak = viewStreak(progress.streak, clock)
  const unfinished = findUnfinished(modules, progress, readLessonRuns(Date.now(), progress.countedRuns).map((run) => run.place))
  const next = unfinished ?? findUpNext(modules, progress, lastModules[world.id] ?? lastModuleId)
  const hasOpenReview = readRun(reviewPlace(world), Date.now(), progress.countedRuns) !== null
  const summary = next && catalog.getSummary(next.module.id, next.node.lessonId)
  const isQuiet = next ? isQuietLesson(next.module, next.node.lessonId) : false
  const goal = progress.settings.dailyGoal
  const goalDone = isGoalReached(day, goal)
  const due = pickQuickReview(dueSteps(progress.review, today, hasStep)).length

  const missions = unlockedMissions(modules, (...ids) => catalog.getSummary(...ids)?.mission, progress)
  const sideQuests = modules.filter(isSideQuest)
  const newSideQuests = sideQuests.filter((module) => isNew(module) && lastFinishedAt(module, progress.lessons) === 0).length
  const waiting = waitingIn({ world, modules }, progress).length
  const openMissions = missions.filter((mission) => !mission.isDone).length

  const note = words.homeNote?.(stage)
  const picture = (kind: 'lesson' | 'boss' | 'nothing') => {
    const drawing = <div aria-hidden="true"><HomePicture next={kind} data={stage} /></div>
    return scene.showcase ? (
      <a className="hero-view" href={toHash(here({ screen: 'showcase' }))} aria-label={`${scene.showcase.title}: ${words.progress(stage)}`}>
        {drawing}
        <span className="hero-tag">{capital(words.progress(stage))}</span>
      </a>
    ) : drawing
  }

  return (
    <main className="page home">
      <header className="home-top">
        {hasChoice() ? (
          <h1 className="wordmark is-world">
            <UpLink to={{ screen: 'home' }} className="world-switch" label={`${world.title}. All worlds`}>
              <i aria-hidden="true"><b /><b /><b /><b /></i>{world.title}
            </UpLink>
          </h1>
        ) : (
          <h1 className="wordmark">Sidequest</h1>
        )}
        <a className="chip" href={toHash(here({ screen: 'profile' }))} aria-label={`${streak.current} day streak${streak.activeToday ? '' : ', not lit yet today'}`}>
          <Flame lit={streak.activeToday} size={22} />{streak.current}
        </a>
        <a className="chip" href={toHash(here({ screen: 'profile' }))} aria-label={`Lv ${level.level}, ${level.rank}`}>
          Lv {level.level}
        </a>
      </header>

      {next && summary ? (
        <section className={`hero mod-${next.module.color}`} aria-label={unfinished ? 'Unfinished' : 'Up next'}>
          {picture(isQuiet ? 'lesson' : next.node.kind)}
          <div className="hero-text">
          <p className="kicker">{next.module.title}{next.node.kind === 'boss' && `, ${bossWords(isQuiet).inText}`}{unfinished && ', half done'}</p>
          <h2>{shortTitle(summary.title)}</h2>
          {note && <p className="hero-note">{note}</p>}
          <button
            type="button"
            className="button is-primary"
            onClick={() => navigate({ screen: 'lesson', moduleId: next.module.id, lessonId: next.node.lessonId, resume: unfinished !== null })}
          >
            <Icon name="play" size={20} />
            {unfinished ? 'Carry on' : next.node.kind === 'boss' ? bossWords(isQuiet).open : `Play, ${summary.minutes} min`}
          </button>
          </div>
        </section>
      ) : (
        <section className="hero" aria-label="Up next">
          {picture('nothing')}
          <div className="hero-text">
          <h2>{words.allDone.title}</h2>
          <p>{words.allDone.text}</p>
          {note && <p className="hero-note">{note}</p>}
          <button type="button" className="button is-primary" onClick={() => navigate(here({ screen: 'review' }))}>Quick review</button>
          </div>
        </section>
      )}

      {hasOpenReview ? (
        <a className="due" href={toHash(here({ screen: 'review', resume: true }))}>
          <span className="due-count"><Icon name="play" size={20} /></span>
          <span><strong>Carry on your review</strong><small>You left it partway through</small></span>
          <Icon name="forward" />
        </a>
      ) : due > 0 && (
        <a className="due" href={toHash(here({ screen: 'review' }))}>
          <span className="due-count">{due}</span>
          <span><strong>Quick review</strong><small>{words.due(due)}</small></span>
          <Icon name="forward" />
        </a>
      )}

      <section className="today" aria-labelledby="today-title">
        <div className="today-moon">
          <DayMeter share={day.xp / goal} />
          <div>
            <h2 id="today-title">{goalDone ? words.goalReached : 'Today'}</h2>
            <p>{goalDone ? `${day.xp} XP today, goal reached` : `${day.xp} of ${goal} XP`}</p>
          </div>
        </div>
        <ul className="quests" aria-label="Quests">
          {questsForDay(today).map((quest) => {
            const isDone = isQuestDone(quest, day)
            return (
              <li key={quest.id} className={isDone ? 'is-done' : ''}>
                <span className="quest-icon" aria-hidden="true">{isDone ? <Icon name="check" size={20} /> : quest.icon}</span>
                <div>
                  <span>{quest.title}{isDone && <span className="sr-only"> (done)</span>}</span>
                  <Meter value={questProgress(quest, day)} max={quest.target} label={quest.title} />
                </div>
                <span className="quest-count" aria-hidden="true">{questProgress(quest, day)}/{quest.target}</span>
              </li>
            )
          })}
        </ul>
        <div className="home-links">
          {missions.length > 0 && (
            <a className="row-link" href={toHash(here({ screen: 'missions' }))}>
              <Icon name="flag" /><span><strong>Missions</strong><small>{openMissions > 0 ? `${openMissions} to do` : 'All done'}</small></span>
            </a>
          )}
          {sideQuests.length + waiting > 0 && (
            <a className="row-link" href={toHash(here({ screen: 'side-quests' }))}>
              <Icon name="branch" /><span><strong>Side quests</strong><small>{[newSideQuests > 0 && `${newSideQuests} new`, sideQuests.length > newSideQuests && `${sideQuests.length - newSideQuests} ready`, waiting > 0 && `${waiting} waiting`].filter(Boolean).join(', ')}</small></span>
            </a>
          )}
        </div>
      </section>

      <InstallHint hasFinishedLesson={Object.keys(progress.lessons).length > 0} />

      <PathList modules={mainModules(modules)} />
    </main>
  )
}
