/**
 * Rules about a single step that shape alone cannot express.
 *
 * Each check is a pure function returning the problems it found. `schema.ts` runs them as part of
 * parsing, so a parsed lesson is guaranteed to satisfy them.
 */

export interface Problem {
  /** Path inside the checked object, e.g. ["options", 1, "text"]. */
  path: (string | number)[]
  problem: string
  fix: string
}

const quoted = (value: string) => JSON.stringify(value)

/** Returns every value that repeats an earlier one, with its position. */
export function findDuplicates(values: readonly string[]): { value: string; index: number }[] {
  const seen = new Set<string>()
  const duplicates: { value: string; index: number }[] = []
  values.forEach((value, index) => {
    if (seen.has(value)) duplicates.push({ value, index })
    seen.add(value)
  })
  return duplicates
}

export function checkUniqueIds(items: readonly { id: string }[], field: string): Problem[] {
  return findDuplicates(items.map((item) => item.id)).map(({ value, index }) => ({
    path: [field, index, 'id'],
    problem: `the id ${quoted(value)} is used more than once in ${field}`,
    fix: 'give every entry its own id',
  }))
}

export function checkUniqueTexts(
  items: readonly { text: string }[],
  field: string,
): Problem[] {
  return findDuplicates(items.map((item) => normaliseText(item.text))).map(({ index }) => ({
    path: [field, index, 'text'],
    problem: `the text ${quoted(items[index]?.text ?? '')} appears more than once in ${field}`,
    fix: 'reword or remove the repeat, the learner cannot tell them apart',
  }))
}

export function normaliseText(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function checkChoice(step: { options: readonly { correct: boolean }[] }): Problem[] {
  const correct = step.options.filter((option) => option.correct).length
  if (correct === 1) return []
  return [
    {
      path: ['options'],
      problem: `a choice step needs exactly one correct option, found ${correct}`,
      fix: 'set "correct": true on one option only, or use a multi step',
    },
  ]
}

export function checkMulti(step: { options: readonly { correct: boolean }[] }): Problem[] {
  const correct = step.options.filter((option) => option.correct).length
  const wrong = step.options.length - correct
  if (correct >= 2 && wrong >= 1) return []
  return [
    {
      path: ['options'],
      problem: `a multi step needs at least 2 correct and 1 wrong option, found ${correct} correct and ${wrong} wrong`,
      fix: 'change the options, or use a choice step if only one is correct',
    },
  ]
}

export function checkSwipe(step: { cards: readonly { side: 'left' | 'right' }[] }): Problem[] {
  const sides = new Set(step.cards.map((card) => card.side))
  if (sides.size === 2) return []
  return [
    {
      path: ['cards'],
      problem: 'every card belongs to the same side',
      fix: 'add cards so that both "left" and "right" are used',
    },
  ]
}

/** Marker numbers in the order they appear in the template. */
export function templateMarkers(template: string): number[] {
  return [...template.matchAll(/\{\{(\d+)\}\}/g)].map((match) => Number(match[1]))
}

export function checkBlank(step: {
  template: string
  answers: readonly string[]
  distractors: readonly string[]
}): Problem[] {
  const problems: Problem[] = []
  const markers = templateMarkers(step.template)
  const expected = step.answers.map((_, index) => index + 1)
  const found = markers.toSorted((a, b) => a - b)
  if (found.join() !== expected.join()) {
    problems.push({
      path: ['template'],
      problem: `the template has markers [${markers.join(', ')}] but ${step.answers.length} answer(s) need [${expected.join(', ')}]`,
      fix: 'use {{1}}, {{2}}, ... once each, one marker per answer',
    })
  }
  const answers = new Set(step.answers.map(normaliseText))
  step.distractors.forEach((distractor, index) => {
    if (answers.has(normaliseText(distractor))) {
      problems.push({
        path: ['distractors', index],
        problem: `the distractor ${quoted(distractor)} is also an answer`,
        fix: 'replace it with a word that is wrong in every gap',
      })
    }
  })
  for (const { value, index } of findDuplicates(step.distractors.map(normaliseText))) {
    problems.push({
      path: ['distractors', index],
      problem: `the distractor ${quoted(value)} is repeated`,
      fix: 'replace it with a different word',
    })
  }
  return problems
}

export function checkMatch(step: {
  pairs: readonly { left: string; right: string }[]
}): Problem[] {
  const values = step.pairs.flatMap((pair) => [pair.left, pair.right])
  return findDuplicates(values.map(normaliseText)).map(({ index }) => ({
    path: ['pairs', Math.floor(index / 2), index % 2 === 0 ? 'left' : 'right'],
    problem: `the value ${quoted(values[index] ?? '')} appears more than once in pairs`,
    fix: 'make every left and right value different, so each has one possible partner',
  }))
}

export function checkSpot(step: {
  code: readonly string[]
  targets: readonly number[]
}): Problem[] {
  return checkLineNumbers(step.targets, step.code, 'targets')
}

/** Checks 1-based line numbers against the lines they point to. */
export function checkLineNumbers(
  numbers: readonly number[],
  lines: readonly string[],
  field: string,
): Problem[] {
  const problems: Problem[] = []
  numbers.forEach((line, index) => {
    const text = lines[line - 1]
    if (text === undefined) {
      problems.push({
        path: [field, index],
        problem: `line ${line} does not exist, the code has ${lines.length} line(s)`,
        fix: `use a line number from 1 to ${lines.length} (counting starts at 1)`,
      })
    } else if (text.trim() === '') {
      problems.push({
        path: [field, index],
        problem: `line ${line} is blank`,
        fix: 'point at the line with the relevant code (counting starts at 1)',
      })
    }
    if (numbers.indexOf(line) !== index) {
      problems.push({
        path: [field, index],
        problem: `line ${line} is listed twice`,
        fix: 'list each line once',
      })
    }
  })
  return problems
}

export interface ScenarioShape {
  start: string
  nodes: readonly { id: string; choices: readonly { next: string }[] }[]
  endings: readonly { id: string; success: boolean }[]
}

/** Every node and ending id that can be reached from the start. */
export function reachableIds(scenario: ScenarioShape): Set<string> {
  const nodes = new Map(scenario.nodes.map((node) => [node.id, node]))
  const reached = new Set<string>()
  const queue = [scenario.start]
  while (queue.length > 0) {
    const id = queue.pop() as string
    if (reached.has(id)) continue
    reached.add(id)
    for (const choice of nodes.get(id)?.choices ?? []) queue.push(choice.next)
  }
  return reached
}

/** Returns one loop as a list of node ids (first and last equal), or null when there is none. */
export function findCycle(edges: ReadonlyMap<string, readonly string[]>): string[] | null {
  const finished = new Set<string>()
  const trail: string[] = []

  const visit = (id: string): string[] | null => {
    if (trail.includes(id)) return [...trail.slice(trail.indexOf(id)), id]
    if (finished.has(id)) return null
    trail.push(id)
    for (const next of edges.get(id) ?? []) {
      const cycle = visit(next)
      if (cycle) return cycle
    }
    trail.pop()
    finished.add(id)
    return null
  }

  for (const id of edges.keys()) {
    const cycle = visit(id)
    if (cycle) return cycle
  }
  return null
}

export function checkScenario(scenario: ScenarioShape): Problem[] {
  const problems: Problem[] = []
  const nodeIds = new Set(scenario.nodes.map((node) => node.id))
  const endingIds = new Set(scenario.endings.map((ending) => ending.id))

  scenario.endings.forEach((ending, index) => {
    if (nodeIds.has(ending.id)) {
      problems.push({
        path: ['endings', index, 'id'],
        problem: `${quoted(ending.id)} is both a node and an ending`,
        fix: 'rename one of them, "next" could not tell them apart',
      })
    }
  })
  if (!nodeIds.has(scenario.start)) {
    problems.push({
      path: ['start'],
      problem: `start points to ${quoted(scenario.start)}, which is not a node`,
      fix: `use one of the node ids: ${[...nodeIds].join(', ')}`,
    })
  }
  scenario.nodes.forEach((node, nodeIndex) => {
    node.choices.forEach((choice, choiceIndex) => {
      if (nodeIds.has(choice.next) || endingIds.has(choice.next)) return
      problems.push({
        path: ['nodes', nodeIndex, 'choices', choiceIndex, 'next'],
        problem: `node ${quoted(node.id)} leads to ${quoted(choice.next)}, which does not exist`,
        fix: `use a node id (${[...nodeIds].join(', ')}) or an ending id (${[...endingIds].join(', ')})`,
      })
    })
  })
  // The graph is only worth walking once every link in it resolves.
  if (problems.length > 0) return problems

  const cycle = findCycle(
    new Map(scenario.nodes.map((node) => [node.id, node.choices.map((choice) => choice.next)])),
  )
  if (cycle) {
    problems.push({
      path: ['nodes'],
      problem: `the story loops: ${cycle.join(' -> ')}`,
      fix: 'point one of these choices at a later node or an ending instead',
    })
  }
  const reached = reachableIds(scenario)
  scenario.nodes.forEach((node, index) => {
    if (reached.has(node.id)) return
    problems.push({
      path: ['nodes', index],
      problem: `node ${quoted(node.id)} can never be reached`,
      fix: 'point a choice at it, or delete it',
    })
  })
  scenario.endings.forEach((ending, index) => {
    if (reached.has(ending.id)) return
    problems.push({
      path: ['endings', index],
      problem: `ending ${quoted(ending.id)} can never be reached`,
      fix: 'point a choice at it, or delete it',
    })
  })
  if (!scenario.endings.some((ending) => ending.success)) {
    problems.push({
      path: ['endings'],
      problem: 'no ending has "success": true, so the step can never be answered correctly',
      fix: 'mark the good ending as a success',
    })
  }
  return problems
}

export interface SimulateShape {
  controls: readonly { id: string; options: readonly { id: string }[] }[]
  outcomes: readonly { when: Readonly<Record<string, string>>; success: boolean }[]
  defaultOutput?: string | undefined
}

/** Every combination of control settings. */
export function settingCombinations(
  controls: SimulateShape['controls'],
): Record<string, string>[] {
  return controls.reduce<Record<string, string>[]>(
    (combinations, control) =>
      combinations.flatMap((settings) =>
        control.options.map((option) => ({ ...settings, [control.id]: option.id })),
      ),
    [{}],
  )
}

/** Index of the first outcome whose conditions all hold, or -1 when none does. */
export function matchOutcome(
  outcomes: readonly { when: Readonly<Record<string, string>> }[],
  settings: Readonly<Record<string, string>>,
): number {
  return outcomes.findIndex((outcome) =>
    Object.entries(outcome.when).every(([control, option]) => settings[control] === option),
  )
}

/** The outcomes that at least one combination of settings leads to. -1 means the default output. */
export function reachableOutcomes(step: SimulateShape): Set<number> {
  return new Set(
    settingCombinations(step.controls).map((settings) => matchOutcome(step.outcomes, settings)),
  )
}

/** What someone gets who does not read: the first, or the last, written option of every control. */
export function positionWins(step: SimulateShape): { first: boolean; last: boolean; chance: number } {
  const wins = (settings: Record<string, string>) => step.outcomes[matchOutcome(step.outcomes, settings)]?.success === true
  const pick = (index: number) =>
    Object.fromEntries(step.controls.map((control) => [control.id, control.options.at(index)?.id ?? '']))
  const all = settingCombinations(step.controls)
  return { first: wins(pick(0)), last: wins(pick(-1)), chance: all.filter(wins).length / all.length }
}

export function checkSimulate(step: SimulateShape): Problem[] {
  const problems: Problem[] = []
  const controls = new Map(step.controls.map((control) => [control.id, control]))
  step.outcomes.forEach((outcome, index) => {
    for (const [controlId, optionId] of Object.entries(outcome.when)) {
      const control = controls.get(controlId)
      if (!control) {
        problems.push({
          path: ['outcomes', index, 'when', controlId],
          problem: `${quoted(controlId)} is not a control`,
          fix: `use one of the control ids: ${[...controls.keys()].join(', ')}`,
        })
      } else if (!control.options.some((option) => option.id === optionId)) {
        problems.push({
          path: ['outcomes', index, 'when', controlId],
          problem: `${quoted(optionId)} is not an option of control ${quoted(controlId)}`,
          fix: `use one of its option ids: ${control.options.map((option) => option.id).join(', ')}`,
        })
      }
    }
  })
  if (problems.length > 0) return problems

  const reached = reachableOutcomes(step)
  step.outcomes.forEach((_, index) => {
    if (reached.has(index)) return
    problems.push({
      path: ['outcomes', index],
      problem: 'this outcome never happens, because an earlier outcome always matches first',
      fix: 'move the more specific outcome above the more general one, or delete it',
    })
  })
  if (reached.has(-1) && step.defaultOutput === undefined) {
    problems.push({
      path: ['defaultOutput'],
      problem: 'is missing, but some combinations of controls match no outcome',
      fix: 'add "defaultOutput" with what those combinations show, or add outcomes for all of them',
    })
  }
  if (!step.outcomes.some((outcome, index) => outcome.success && reached.has(index))) {
    problems.push({
      path: ['outcomes'],
      problem: 'no combination of controls reaches a success outcome, so the step cannot be finished',
      fix: 'add an outcome with "success": true that some combination reaches first',
    })
  }
  return problems
}

export function checkFlow(visual: {
  nodes: readonly { id: string }[]
  edges: readonly { from: string; to: string }[]
}): Problem[] {
  const ids = visual.nodes.map((node) => node.id)
  const problems = checkUniqueIds(visual.nodes, 'nodes')
  visual.edges.forEach((edge, index) => {
    for (const end of ['from', 'to'] as const) {
      if (ids.includes(edge[end])) continue
      problems.push({
        path: ['edges', index, end],
        problem: `${quoted(edge[end])} is not a node in this flow`,
        fix: `use one of the node ids: ${ids.join(', ')}`,
      })
    }
    if (edge.from === edge.to) {
      problems.push({
        path: ['edges', index],
        problem: `the edge goes from ${quoted(edge.from)} to itself`,
        fix: 'connect two different nodes',
      })
    }
  })
  return problems
}
