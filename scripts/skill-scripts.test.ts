import { describe, expect, it } from 'vitest'
import { runScript, SPAWN_TIMEOUT_MS } from '../tests/helpers/run-script.ts'

const OUTLINE = '.claude/skills/side-quest/scripts/outline.ts'
const FIXTURES = { LEARN_CONTENT_DIR: 'tests/fixtures/content' }

describe('outline.ts, used by the side-quest skill', { timeout: SPAWN_TIMEOUT_MS }, () => {
  it('lists side quests apart from modules, with their bookmarks', async () => {
    const { status, output } = await runScript(OUTLINE, [], FIXTURES)
    const [modules, sideQuests] = output.split('Side quests')
    expect(status).toBe(0)
    expect(modules).toContain('  coffee: ')
    expect(modules).not.toContain('espresso')
    expect(sideQuests).toMatch(/^ {2}espresso, from coffee\/\S+ \[(?:bookmarks \S+|no bookmark)/m)
  })

  it('numbers lessons in path order and leaves bosses out of the count', async () => {
    const { output } = await runScript(OUTLINE, ['coffee'], FIXTURES)
    const numbers = [...output.matchAll(/^ {2}(\d+)\. /gm)].map((match) => Number(match[1]))
    expect(numbers).toEqual([1, 2, 3])
    expect(output).toContain('  boss. basics-boss: ')
  })

  it('prints lessons with their answers', async () => {
    const { status, output } = await runScript(OUTLINE, ['coffee', 'tools', 'basics-boss'], FIXTURES)
    expect(status).toBe(0)
    expect(output).toContain('=== tools (lesson): Tools of the trade')
    expect(output).toContain('Espresso = Pressure')
    expect(output).toContain('why: Because hot water extracts flavour')
    expect(output).toContain('=== basics-boss (boss): ')
  })

  it('says when a module or lesson does not exist', async () => {
    const [module, lesson] = await Promise.all([
      runScript(OUTLINE, ['nope'], FIXTURES),
      runScript(OUTLINE, ['coffee', 'nope'], FIXTURES),
    ])
    expect(module).toMatchObject({ status: 1, output: expect.stringContaining('no readable module "nope"') })
    expect(lesson).toMatchObject({ status: 1, output: expect.stringContaining('"coffee/nope" does not exist') })
  })
})

it('limits.ts lists the hard limits and the comfortable lengths', { timeout: SPAWN_TIMEOUT_MS }, async () => {
  const { status, output } = await runScript('.claude/skills/add-module/scripts/limits.ts')
  expect(status).toBe(0)
  expect(output).toContain('explanation: string up to 320')
  const comfortable = output.slice(output.indexOf('comfortable on a phone'))
  for (const field of ['prompt', 'options[].text', 'cards[].text', 'pairs[].left', 'items[].text', 'answers[]', 'hotspots[].detail', 'visual.nodes[].label']) {
    expect(comfortable).toMatch(new RegExp(`${field.replace(/[[\].]/g, '\\$&')} \\d+`))
  }
})
