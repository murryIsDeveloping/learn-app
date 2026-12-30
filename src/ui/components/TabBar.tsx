import type { Route, WorldRoute } from '../lib/router.ts'
import { toHash } from '../lib/router.ts'
import { useHere } from '../lib/world.ts'
import { Icon, type IconName } from './Icon.tsx'

const TABS: { route: WorldRoute; label: string; icon: IconName; covers: Route['screen'][] }[] = [
  { route: { screen: 'home' }, label: 'Home', icon: 'home', covers: ['home', 'showcase', 'module', 'missions', 'side-quests'] },
  { route: { screen: 'review' }, label: 'Review', icon: 'review', covers: ['review'] },
  { route: { screen: 'profile' }, label: 'You', icon: 'person', covers: ['profile', 'settings', 'glossary'] },
]

export function TabBar({ screen, due }: { screen: Route['screen']; due: number }) {
  const here = useHere()
  return (
    <nav className="tabs" aria-label="Main">
      {TABS.map(({ route, label, icon, covers }) => {
        const isCurrent = covers.includes(screen)
        return (
          <a key={label} href={toHash(here(route))} aria-current={isCurrent ? 'page' : undefined}>
            <Icon name={icon} />
            {label}
            {route.screen === 'review' && due > 0 && <span className="tab-dot">{due}<span className="sr-only"> due</span></span>}
          </a>
        )
      })}
    </nav>
  )
}
