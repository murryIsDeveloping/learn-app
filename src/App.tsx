import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { dueSteps, localDay, pickQuickReview, totalXp } from './engine/index.ts'
import { Announcer } from './ui/components/Announcer.tsx'
import { Notices } from './ui/components/Notices.tsx'
import { TabBar } from './ui/components/TabBar.tsx'
import { useClock } from './ui/lib/clock.ts'
import { configureFeel } from './ui/lib/feel.ts'
import { usePrefs } from './ui/lib/prefs.ts'
import { parseRoute, toHash, useHash, type Route } from './ui/lib/router.ts'
import { useProgress } from './ui/lib/store.ts'
import { applyTheme } from './ui/lib/theme.ts'
import { catalog } from './content/index.ts'
import { hasStepIn, isChooser, WorldContext, worldOfRoute } from './ui/lib/world.ts'
import { isSafeToReload, useUpdates } from './ui/lib/updates.ts'
import { NEUTRAL, sceneOf } from './ui/scenes/index.ts'
import { ChooserScreen } from './ui/screens/ChooserScreen.tsx'
import { GlossaryScreen } from './ui/screens/GlossaryScreen.tsx'
import { HomeScreen } from './ui/screens/HomeScreen.tsx'
import { LessonScreen } from './ui/screens/LessonScreen.tsx'
import { MissionsScreen } from './ui/screens/MissionsScreen.tsx'
import { ModuleScreen } from './ui/screens/ModuleScreen.tsx'
import { ProfileScreen } from './ui/screens/ProfileScreen.tsx'
import { ReviewScreen } from './ui/screens/ReviewScreen.tsx'
import { ShowcaseScreen } from './ui/screens/ShowcaseScreen.tsx'
import { SideQuestsScreen } from './ui/screens/SideQuestsScreen.tsx'
import { NotFound } from './ui/screens/Status.tsx'
import { SettingsScreen } from './ui/screens/SettingsScreen.tsx'
import { SpeakingScreen } from './ui/screens/SpeakingScreen.tsx'
import { WelcomeScreen } from './ui/screens/WelcomeScreen.tsx'

export function App() {
  const route = parseRoute(useHash())
  const { theme, welcomed } = usePrefs()
  const progress = useProgress()
  const today = localDay(useClock())
  const [isReviewing, setIsReviewing] = useState(false)
  const isFullScreen = route.screen === 'lesson' || (route.screen === 'review' && isReviewing) || route.screen === 'speaking'

  useEffect(() => configureFeel(progress.settings), [progress.settings])
  const found = worldOfRoute(route)
  const world = found ?? catalog.worldOf('')
  // The chooser belongs to no world, so it has the same colours whichever worlds there are.
  const scene = isChooser(route) ? NEUTRAL : sceneOf(world.world)
  // Before anything shows, or a world would flash in the colours of the one before.
  useLayoutEffect(() => applyTheme(theme, scene), [theme, scene])

  // A new screen starts at its heading for keyboards and screen readers. Lessons do this themselves.
  const isFirstScreen = useRef(true)
  const hash = toHash(route)
  useEffect(() => {
    if (isFirstScreen.current) {
      isFirstScreen.current = false
      return
    }
    const heading = document.querySelector<HTMLElement>('main h1')
    // Unless the screen already went back to where the learner was.
    if (!heading || document.activeElement?.closest('main')) return
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }, [hash])

  // After an update in another tab. A lesson is left alone until the learner moves on.
  const { needsReload } = useUpdates()
  const hashAtUpdate = useRef<string | null>(null)
  useEffect(() => {
    if (!needsReload) return
    hashAtUpdate.current ??= hash
    if (isSafeToReload({ isPlaying: isFullScreen, hasMoved: hash !== hashAtUpdate.current })) location.reload()
  }, [needsReload, isFullScreen, hash])

  const isNew = !welcomed && totalXp(progress) === 0
  if (isNew) return <><WelcomeScreen /><Announcer /></>
  const due = pickQuickReview(dueSteps(progress.review, today, hasStepIn(world))).length
  if (isChooser(route)) return <><Notices /><ChooserScreen /><Announcer /></>
  return (
    <WorldContext value={world}>
      {!isFullScreen && <Notices />}
      {/* The key keeps what one world left on a screen out of the next. */}
      {!found ? <NotFound /> : <Screen key={world.world.id} route={route} onImmersive={setIsReviewing} />}
      {!isFullScreen && <TabBar screen={route.screen} due={due} />}
      <Announcer />
    </WorldContext>
  )
}

function Screen({ route, onImmersive }: { route: Route; onImmersive: (isImmersive: boolean) => void }) {
  switch (route.screen) {
    case 'home':
      return <HomeScreen />
    case 'module':
      return <ModuleScreen moduleId={route.moduleId} />
    case 'lesson':
      return <LessonScreen moduleId={route.moduleId} lessonId={route.lessonId} resume={route.resume === true} />
    case 'review':
      return <ReviewScreen resume={route.resume === true} onImmersive={onImmersive} />
    case 'showcase':
      return <ShowcaseScreen />
    case 'missions':
      return <MissionsScreen />
    case 'side-quests':
      return <SideQuestsScreen />
    case 'profile':
      return <ProfileScreen />
    case 'glossary':
      return <GlossaryScreen />
    case 'settings':
      return <SettingsScreen />
    case 'speaking':
      return <SpeakingScreen />
  }
}
