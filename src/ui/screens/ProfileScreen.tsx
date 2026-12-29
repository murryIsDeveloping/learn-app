import { catalog } from '../../content/index.ts'
import { allBadges, countCompleted, levelInfo, viewStreak } from '../../engine/index.ts'
import { Icon } from '../components/Icon.tsx'
import { Mascot } from '../components/Mascot.tsx'
import { Meter } from '../components/Meter.tsx'
import { useClock } from '../lib/clock.ts'
import { toHash } from '../lib/router.ts'
import { useProgress } from '../lib/store.ts'

export function ProfileScreen() {
  const progress = useProgress()
  const streak = viewStreak(progress.streak, useClock())
  const level = levelInfo(progress.xp)
  const badges = allBadges(catalog.modules)
    .map((badge) => ({
      ...badge,
      isEarned: Object.hasOwn(progress.badges, badge.id),
      have: Math.min(badge.measure(progress, catalog.modules), badge.target),
    }))
    // Earned first, then the closest ones.
    .toSorted((a, b) => Number(b.isEarned) - Number(a.isEarned) || b.have / b.target - a.have / a.target)
  const stats: [string, number][] = [
    ['Lamps lit', countCompleted(progress, catalog.modules, 'any')],
    ['Bosses beaten', countCompleted(progress, catalog.modules, 'boss')],
    ['Day streak', streak.current],
    ['Best streak', streak.best],
    ['Best combo', progress.totals.bestCombo],
    ['Streak freezes', streak.freezes],
  ]
  return (
    <main className="page profile">
      <header className="page-head">
        <h1 className="page-title">You</h1>
        <a className="icon-button" href={toHash({ screen: 'settings' })} aria-label="Settings"><Icon name="gear" /></a>
      </header>
      <section className="rank" aria-label="Level">
        <Mascot mood="happy" size={118} />
        <div>
          <p className="kicker">Level {level.level}</p>
          <h2>{level.rank}</h2>
          <Meter value={level.xpIntoLevel} max={level.xpNeeded} label="XP in this level" />
          <p className="rank-xp">{level.xpNeeded - level.xpIntoLevel} XP to level {level.level + 1}</p>
        </div>
      </section>
      <dl className="stats">
        {stats.map(([name, value]) => (
          <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <a className="row-link" href={toHash({ screen: 'glossary' })}>
        <Icon name="book" /><span><strong>Glossary</strong><small>Every term, in plain words</small></span><Icon name="forward" />
      </a>
      <section aria-labelledby="badges-title">
        <h2 id="badges-title" className="section-title">Badges <small>{badges.filter((badge) => badge.isEarned).length} of {badges.length}</small></h2>
        <ul className="badges">
          {badges.map((badge) => (
            <li key={badge.id} className={badge.isEarned ? 'is-earned' : ''}>
              <span className="badge-icon" aria-hidden="true">{badge.icon}</span>
              <strong>{badge.title}</strong>
              <small>{badge.description}</small>
              {badge.isEarned ? (
                <span className="badge-done"><Icon name="check" size={14} />Earned</span>
              ) : (
                badge.target > 1 && <span className="badge-count">{badge.have} of {badge.target}</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
