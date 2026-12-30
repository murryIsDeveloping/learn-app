import { useState } from 'react'
import { catalog } from '../../content/index.ts'
import { isMissionDone, unlockedMissions, type UnlockedMission } from '../../engine/index.ts'
import { Icon } from '../components/Icon.tsx'
import { MissionCard } from '../components/MissionCard.tsx'
import { toHash } from '../lib/router.ts'
import { useHere, useWorld } from '../lib/world.ts'

export function MissionsScreen() {
  const { modules, progress, scene: { Guide } } = useWorld()
  const here = useHere()
  // Sorted on arrival. A mission that is ticked off stays where it is, so that it can be unticked.
  const [arrived] = useState(progress)
  const missions = unlockedMissions(modules, (...ids) => catalog.getSummary(...ids)?.mission, progress)
  const wasDone = ({ key }: UnlockedMission) => isMissionDone(arrived, key)
  return (
    <main className="page missions-page">
      <a className="back-link" href={toHash(here({ screen: 'home' }))}><Icon name="back" size={20} />Home</a>
      <h1 className="page-title">Missions</h1>
      {missions.length === 0 ? (
        <div className="empty">
          <Guide mood="think" size={130} />
          <p>Nothing here yet. Some lessons unlock a mission: something small to do away from this screen.</p>
        </div>
      ) : (
        <p className="missions-intro">Try it for real. Take as long as you like, they never expire.</p>
      )}
      <MissionList title="To do" missions={missions.filter((mission) => !wasDone(mission))} />
      <MissionList title="Done" missions={missions.filter(wasDone)} />
    </main>
  )
}

function MissionList({ title, missions }: { title: string; missions: UnlockedMission[] }) {
  if (missions.length === 0) return null
  return (
    <section aria-label={title}>
      <h2 className="section-title">{title}</h2>
      <ul className="missions">
        {missions.map(({ key, module, mission }) => (
          <li key={key} className={`mod-${module.color}`}><MissionCard missionKey={key} mission={mission} label={module.title} /></li>
        ))}
      </ul>
    </section>
  )
}
