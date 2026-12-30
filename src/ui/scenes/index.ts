import type { SceneId } from '../../content/index.ts'
import { burrow } from './burrow/index.tsx'
import { journey } from './journey/index.tsx'
import { lights } from './lights.tsx'
import { tree } from './tree/index.tsx'
import type { Scene } from './types.ts'

/** One look per scene. The compiler complains when one is missing. */
const REGISTRY: Record<SceneId, Scene> = { lights, tree, journey, burrow }

/** For screens outside every world. These are the colours of :root. */
export const NEUTRAL: Pick<Scene, 'className' | 'bar'> = { className: '', bar: { light: '#e4e6f2', dark: '#14122b' } }

export const sceneOf = (world: { scene: SceneId }): Scene => REGISTRY[world.scene]
export { quietSceneOf } from './quiet.tsx'
export type { Lines, Scene, Words } from './types.ts'
