// @vitest-environment happy-dom
/** With the real content: a world file can be there before its first module. */
import { expect, it } from 'vitest'
import { catalog } from '../../content/index.ts'
import { openWorlds, worldOfRoute } from './world.ts'

it('offers exactly the worlds that have a module', () => {
  const offered = openWorlds().map(({ world }) => world.id)
  for (const { world, modules } of catalog.worlds) {
    expect(offered.includes(world.id), world.id).toBe(modules.length > 0)
    expect(worldOfRoute({ screen: 'home', worldId: world.id })?.world.id ?? null, world.id).toBe(modules.length > 0 ? world.id : null)
  }
})
