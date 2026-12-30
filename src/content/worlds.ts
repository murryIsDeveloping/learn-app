/** Which world everything belongs to. A world is one area of life, see content/worlds. */
import type { Module, World } from './schema.ts'

/** Everything the screens of one world may show. */
export interface WorldContent {
  world: World
  modules: readonly Module[]
}

/** The world of modules that name none. Validation makes sure that there is exactly one. */
export const findDefaultWorld = (worlds: readonly World[]): World | undefined => worlds.find((world) => world.default)

/** In the order of the worlds, each with its modules in the order given. Also worlds without modules. */
export function groupByWorld(worlds: readonly World[], modules: readonly Module[]): WorldContent[] {
  const fallback = findDefaultWorld(worlds)?.id
  return worlds
    .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id))
    .map((world) => ({ world, modules: modules.filter((module) => (module.world ?? fallback) === world.id) }))
}
