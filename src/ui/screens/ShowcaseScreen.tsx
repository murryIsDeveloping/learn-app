import { Icon } from '../components/Icon.tsx'
import { UpLink } from '../components/UpLink.tsx'
import { useChangeLook, useHere, useStage, useWorld } from '../lib/world.ts'
import { NotFound } from './Status.tsx'

/** What the learner built up in a world, as its scene shows it. */
export function ShowcaseScreen() {
  const { world, scene: { showcase } } = useWorld()
  const here = useHere()
  const data = useStage()
  const onLook = useChangeLook()
  if (!showcase) return <NotFound />
  const { Screen, title } = showcase
  return (
    <main className="page showcase">
      <UpLink to={here({ screen: 'home' })}><Icon name="back" size={20} />{world.title}</UpLink>
      <h1 className="page-title">{title}</h1>
      <Screen data={data} onLook={onLook} />
    </main>
  )
}
