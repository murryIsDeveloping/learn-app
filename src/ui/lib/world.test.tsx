// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest'
import { SEASONED, WORLD } from '../../../tests/helpers/progress.ts'
import type { Module, WorldContent } from '../../content/index.ts'
import { stepKey } from '../../engine/index.ts'
import type { ProgressRepository } from '../../storage/index.ts'
import { click, render } from '../test-tools.tsx'
import { createProgressStore, StoreContext } from './store.ts'
import { useChangeWorld, useWorld, WorldContext, worldOfRoute } from './world.ts'

const { main, garden } = vi.hoisted(() => {
  const content = (id: string, moduleId: string, ranks?: string[]) =>
    ({ world: { id, scene: 'lights', ranks }, modules: [{ id: moduleId } as Module] }) as unknown as WorldContent
  return { main: content('security', 'coffee'), garden: content('garden', 'moss', ['Seed']) }
})
vi.mock('../../content/index.ts', async (original) => ({
  ...(await original<object>()),
  catalog: { worldOf: (id: string) => (id === 'moss' ? garden : main), hasStep: (key: string) => !key.endsWith('gone') },
}))

function open(world: WorldContent | null) {
  const repository = { load: () => ({ progress: SEASONED, status: 'ok', corruptKey: null }), save: () => ({ ok: true }), subscribe: () => () => {} }
  const store = createProgressStore(repository as unknown as ProgressRepository)
  let seen!: ReturnType<typeof useWorld>
  const Probe = () => {
    seen = useWorld()
    const change = useChangeWorld()
    return <button onClick={() => change((view) => ({ progress: { ...view, xp: view.xp + 5 } }))}>+</button>
  }
  document.body.innerHTML = ''
  render(<StoreContext value={store}><WorldContext value={world}><Probe /></WorldContext></StoreContext>)
  return { seen: () => seen, store }
}

it('shows and changes one world only', () => {
  const { seen, store } = open(garden)
  const before = SEASONED.worlds['garden']!.xp
  expect(seen()).toMatchObject({ world: { id: 'garden' }, progress: { xp: before }, level: { rank: 'Seed' } })
  expect([stepKey('moss', 'a', 'b'), stepKey('moss', 'a', 'gone'), stepKey('coffee', 'a', 'b')].map(seen().hasStep)).toEqual([true, false, false])
  click(document.querySelector('button')!)
  expect(seen().progress.xp).toBe(before + 5)
  expect(store.getState().progress.worlds).toEqual({ ...SEASONED.worlds, garden: { ...SEASONED.worlds['garden'], xp: before + 5 } })
})

it('uses the default world where no other is given', () => {
  expect(open(null).seen()).toMatchObject({ world: { id: WORLD }, progress: { xp: SEASONED.worlds[WORLD]!.xp } })
  expect(open(null).seen().level.rank).not.toBe('Seed')
})

it('knows the world of a screen by its module', () => {
  expect(worldOfRoute({ screen: 'module', moduleId: 'moss' })).toBe(garden)
  expect(worldOfRoute({ screen: 'home' })).toBe(main)
})
