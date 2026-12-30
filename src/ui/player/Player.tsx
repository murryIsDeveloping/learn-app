import { useEffect, useRef, useState } from 'react'
import { catalog, isGraded } from '../../content/index.ts'
import { isQuietLesson } from '../../content/tone.ts'
import { isRetry, parseStepKey, sessionProgress, waitingBookmarks, type Session, type SessionKind } from '../../engine/index.ts'
import { announce } from '../components/Announcer.tsx'
import { BookmarkDialog } from '../components/BookmarkDialog.tsx'
import { Dialog } from '../components/Dialog.tsx'
import { Flame, Icon } from '../components/Icon.tsx'
import { setLeaveGuard } from '../lib/router.ts'
import { useProgress } from '../lib/store.ts'
import { bossWords, QuietContext, useQuietPage } from '../lib/tone.tsx'
import { useScene } from '../lib/world.ts'
import { AllPhrases, PhraseContext } from '../speech/context.ts'
import { StepView } from '../steps/index.tsx'
import { ActionBarContext } from '../steps/StepAction.tsx'
import { SaveWarning } from '../components/Notices.tsx'
import { BossBanner } from './BossBanner.tsx'
import { FeedbackSheet } from './FeedbackSheet.tsx'
import { revealAnswer } from './reveal.ts'
import { isLost, usePlay, type PlayItem, type RunStart } from './usePlay.ts'

/** For when the browser does not let us save. */
const QUIT_TEXT: Record<Exclude<SessionKind, 'boss'>, string> = {
  lesson: 'This lesson starts again next time. Everything you finished before is safe.',
  review: 'These questions stay due. Everything you finished before is safe.',
}

function isQuietStep(key: string): boolean {
  const place = parseStepKey(key)
  const module = place && catalog.getModule(place.moduleId)
  return module ? isQuietLesson(module, place.lessonId) : false
}

export function Player({
  kind,
  title = '',
  items,
  start,
  note = '',
  onLoss = () => {},
  onEnd,
  onQuit,
}: {
  /** Names the boss. */
  title?: string
  kind: SessionKind
  items: readonly PlayItem[]
  start: RunStart
  /** Shown above the first step. */
  note?: string
  /** The boss was just lost. Count it now: the learner may close the app before the end. */
  onLoss?: (session: Session) => void
  /** False when this run was already counted, for example in another tab. */
  onEnd: (session: Session) => boolean
  onQuit: () => void
}) {
  const [bar, setBar] = useState<HTMLElement | null>(null)
  const [isQuitting, setIsQuitting] = useState(false)
  const [isAsking, setIsAsking] = useState(false)
  const bookmarks = waitingBookmarks(useProgress(), catalog.modules)
  const scroller = useRef<HTMLElement>(null)
  const { seed } = start
  const { session, turn, result, isSaved, item, answer, noteSpoken, advance } = usePlay({
    kind,
    items,
    start,
    onLoss,
    isQuiet: isQuietStep,
    onEnd: (ended) => {
      setLeaveGuard(null)
      if (onEnd(ended)) return
      announce('You already finished this in another tab.')
      quit()
    },
  })
  /** Leaving a lost boss changes nothing, so there is nothing to ask. */
  const asksToLeave = (turn > 0 || result !== null) && !isLost(session)

  useEffect(() => {
    if (!asksToLeave) return
    setLeaveGuard(() => {
      setIsQuitting(true)
      return true
    })
    return () => setLeaveGuard(null)
  }, [asksToLeave])

  useEffect(() => {
    scroller.current?.scrollTo(0, 0)
  }, [turn])

  useEffect(() => {
    if (result && scroller.current) revealAnswer(scroller.current)
  }, [result])

  const quit = () => {
    setLeaveGuard(null)
    onQuit()
  }

  // From the step, because a review has questions from many lessons.
  const place = item && parseStepKey(item.key)
  const isQuiet = item !== null && isQuietStep(item.key)
  useQuietPage(isQuiet)

  if (!item) return null
  const { step } = item
  const findPhrase = (phraseId: string) => (place ? catalog.getPhrase(place.moduleId, phraseId) : undefined)
  const allPhrases = () => (place ? catalog.getPhrases(place.moduleId) : [])
  const isMarked = bookmarks.some((bookmark) => bookmark.module === place?.moduleId && bookmark.lesson === place.lessonId)
  return (
    <QuietContext value={isQuiet}>
    <div className={`player is-${kind} ${session.shields !== null && session.shields <= 1 ? 'is-last-shield' : ''}`}>
      <header>
        <div className="player-top">
        <button
          type="button"
          className="icon-button"
          aria-label="Quit"
          onClick={() => (asksToLeave ? setIsQuitting(true) : quit())}
        >
          <Icon name="close" />
        </button>
        <Bulbs session={session} />
        {!isQuiet && <Combo combo={session.combo} />}
        {place && (
          <button type="button" className={`icon-button player-mark ${isMarked ? 'is-on' : ''}`} aria-label={isMarked ? 'Go deeper, already bookmarked' : 'Go deeper'} onClick={() => setIsAsking(true)}>
            <Icon name={isMarked ? 'bookmarked' : 'bookmark'} />
          </button>
        )}
        </div>
        {kind === 'boss' && <BossBanner name={title} session={session} correct={result?.grade.correct ?? null} seed={turn} />}
      </header>

      <main className="player-main" ref={scroller}>
        <SaveWarning />
        {note && turn === 0 && <p className="player-tag" role="status">{note}</p>}
        {isRetry(session) && <p className="player-tag is-retry">One more go at this one</p>}
        {item.source && !isRetry(session) && <p className="player-tag">{item.source}</p>}
        <ActionBarContext value={bar}>
          <PhraseContext value={findPhrase}>
            <AllPhrases value={allPhrases}>
              <StepView key={turn} step={step} seed={seed + turn * 7919} result={result} onAnswer={answer} onSpoken={noteSpoken} onContinue={advance} />
            </AllPhrases>
          </PhraseContext>
        </ActionBarContext>
      </main>

      <footer className="player-bottom">
        <div className="action-bar" ref={setBar} hidden={result !== null} />
        {result && isGraded(step) && (
          <FeedbackSheet
            step={step}
            result={result}
            session={session}
            isRetry={result.isRetry}
            seed={seed + turn}
            onContinue={advance}
          />
        )}
      </footer>

      {isAsking && place && (
        <BookmarkDialog spot={{ module: place.moduleId, lesson: place.lessonId, step: place.stepId }} onClose={() => setIsAsking(false)} />
      )}
      {isQuitting && (
        <Dialog title="Leave now?" onClose={() => setIsQuitting(false)}>
          <div className="quit">
            <SadGuide />
            <p>{isSaved ? 'Your place is kept for a day, so you can carry on later.' : kind === 'boss' ? bossWords(isQuiet).quit : QUIT_TEXT[kind]}</p>
          </div>
          <button type="button" className="button is-primary" onClick={() => setIsQuitting(false)}>Keep playing</button>
          <button type="button" className="button is-quiet" onClick={quit}>Leave</button>
        </Dialog>
      )}
    </div>
    </QuietContext>
  )
}

function SadGuide() {
  const { Guide } = useScene()
  return <Guide mood="sad" size={104} />
}

/** A string of bulbs, one for each step. They light up as steps are done. */
function Bulbs({ session }: { session: Session }) {
  const lit = Math.round(sessionProgress(session) * session.total)
  return (
    <div
      className="bulbs"
      role="progressbar"
      aria-label="Progress"
      aria-valuemin={0}
      aria-valuemax={session.total}
      aria-valuenow={lit}
      aria-valuetext={`${lit} of ${session.total} done`}
    >
      {Array.from({ length: session.total }, (_, index) => (
        <i key={index} className={index < lit ? 'is-lit' : ''} />
      ))}
    </div>
  )
}

function Combo({ combo }: { combo: number }) {
  return (
    <div className={`combo ${combo >= 2 ? 'is-on' : ''} ${combo >= 5 ? 'is-hot' : ''}`}>
      {combo >= 2 && (
        <span key={combo} className="combo-pop">
          <Flame lit size={20} />
          <span aria-hidden="true">{combo}</span>
          <span className="sr-only">{combo} in a row</span>
        </span>
      )}
    </div>
  )
}

