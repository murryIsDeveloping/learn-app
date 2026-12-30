import { useEffect, useRef, useState, type MouseEvent, type RefObject } from 'react'
import { catalog, type Module, type Unit } from '../../content/index.ts'
import { buildPath, moduleProgress, nextNode, sideQuestsFrom, type PathNode, type PathUnit } from '../../engine/index.ts'
import { Deeper } from '../components/Deeper.tsx'
import { Dialog } from '../components/Dialog.tsx'
import { Icon, Stars } from '../components/Icon.tsx'
import { Lamp, Mascot, Snuffer } from '../components/Mascot.tsx'
import { RichText } from '../components/RichText.tsx'
import { markOpened } from '../lib/known.ts'
import { navigate, toHash } from '../lib/router.ts'
import { BOBBIN_SIZE, placeBobbin, TRAIL_WIDTH as WIDTH } from '../lib/trail.ts'
import { useTextScale } from '../lib/text-scale.ts'
import { shortTitle, sourceOf } from '../lib/titles.ts'
import { useProgress } from '../lib/store.ts'
import { NotFound } from './Status.tsx'

const STEP = 118
const TOP = 56
/** Extra room below a lesson for each side quest that grows from it. */
const BRANCH = 60
const FIRST_BRANCH = 78
/** A boss has its title below it. */
const BOSS_BRANCH = 158
/** How far each node leans from the middle. The boss is always in the middle. */
const LEANS = [-62, 44, 84, 6, -72, -28, 60]

/** Back to the same place in the list, where the learner may want to open the next path. */
function goUp(event: MouseEvent) {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return
  event.preventDefault()
  navigate({ screen: 'home' }, { replace: true })
}

export function ModuleScreen({ moduleId }: { moduleId: string }) {
  const module = catalog.getModule(moduleId)
  return module ? <ModulePath key={moduleId} module={module} /> : <NotFound />
}

function ModulePath({ module }: { module: Module }) {
  const progress = useProgress()
  const path = buildPath(module, progress.lessons)
  const totals = moduleProgress(path)
  const origin = module.sideQuest
  const next = nextNode(path)
  const [openId, setOpenId] = useState<string | null>(null)
  const current = useRef<HTMLLIElement>(null)
  const openNode = path.flatMap((unit) => unit.nodes).find((node) => node.lessonId === openId)
  const missing = module.prerequisites.flatMap((id) => {
    const needed = catalog.getModule(id)
    if (!needed) return []
    const done = moduleProgress(buildPath(needed, progress.lessons))
    return done.completed < done.total ? [needed] : []
  })

  useEffect(() => markOpened(module.id), [module.id])

  // Returning learners land on the lamp they are up to.
  useEffect(() => {
    if (totals.completed > 0) current.current?.scrollIntoView({ block: 'center' })
    // Only on arrival, not when a sheet opens or progress changes.
  }, [])

  return (
    <main className={`page module-page mod-${module.color}`}>
      {!origin ? (
        <a className="back-link" href={toHash({ screen: 'home' })} onClick={goUp}><Icon name="back" size={20} />All paths</a>
      ) : catalog.getModule(origin.from.module) ? (
        <a className="back-link" href={toHash({ screen: 'module', moduleId: origin.from.module })}><Icon name="back" size={20} />{catalog.getModule(origin.from.module)?.title}</a>
      ) : (
        <a className="back-link" href={toHash({ screen: 'side-quests' })}><Icon name="back" size={20} />Side quests</a>
      )}
      <header className="module-head bitten">
        <span className="module-head-icon" aria-hidden="true">{module.icon}</span>
        {origin && <p className="kicker">Side quest</p>}
        <h1>{module.title}</h1>
        <p><RichText text={module.description} /></p>
        {origin && <p className="module-origin"><strong>{origin.question}</strong><small>{sourceOf(origin.from)}</small></p>}
        <p className="module-head-count">
          <span>{totals.completed} of {totals.total} lit</span>
          <span>{totals.stars} of {totals.maxStars} stars</span>
        </p>
      </header>
      {missing.length > 0 && totals.completed === 0 && (
        <p className="module-tip">
          Easier after {missing.map((needed) => needed.title).join(' and ')}, but nothing stops you.
        </p>
      )}

      {module.units.map((unit, index) => {
        const state = path[index]
        return (
          state && (
            <UnitPath
              key={unit.id}
              module={module}
              unit={unit}
              number={index + 1}
              state={state}
              currentId={next?.lessonId ?? null}
              currentRef={current}
              onOpen={setOpenId}
            />
          )
        )
      })}

      {module.sources.length > 0 && (
        <details className="sources">
          <summary>Where this comes from ({module.sources.length})</summary>
          <ul>
            {module.sources.map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noreferrer">{source.title}<Icon name="link" size={16} /><span className="sr-only"> (opens in a new tab)</span></a>
              </li>
            ))}
          </ul>
        </details>
      )}
      {openNode && <NodeSheet module={module} node={openNode} onClose={() => setOpenId(null)} />}
    </main>
  )
}

function UnitPath({
  module,
  unit,
  number,
  state,
  currentId,
  currentRef,
  onOpen,
}: {
  module: Module
  unit: Unit
  number: number
  state: PathUnit
  currentId: string | null
  currentRef: RefObject<HTMLLIElement | null>
  onOpen: (lessonId: string) => void
}) {
  let y = TOP
  const points = state.nodes.map((node, index) => {
    const branches = sideQuestsFrom(catalog.modules, module.id, node.lessonId)
    const point = { x: WIDTH / 2 + (node.kind === 'boss' ? 0 : (LEANS[(index + number - 1) % LEANS.length] ?? 0)), y, branches }
    y += STEP + branches.length * BRANCH
    return point
  })
  // Large text needs more room than the winding path has.
  const isList = useTextScale() > 1.2
  const last = state.nodes.at(-1)
  const height = y - STEP + 92 + (last?.kind === 'boss' && (points.at(-1)?.branches.length ?? 0) > 0 ? 66 : 0)
  return (
    <section className={`unit ${state.isUnlocked ? '' : 'is-locked'} ${state.isBeaten ? 'is-beaten' : ''}`} aria-labelledby={`unit-${unit.id}`}>
      <div className="unit-sign">
        <span className="unit-icon" aria-hidden="true">{unit.icon}</span>
        <div>
          <h2 id={`unit-${unit.id}`}>{unit.title}</h2>
          <p><RichText text={unit.description} /></p>
          {!state.isUnlocked && <p className="unit-lock"><Icon name="lock" size={16} />Beat the boss above to open this</p>}
        </div>
      </div>
      <div className={`trail ${isList ? 'is-list' : ''}`} style={isList ? undefined : { height, width: WIDTH }}>
        <svg className="trail-line" viewBox={`0 0 ${WIDTH} ${height}`} width={WIDTH} height={height} aria-hidden="true">
          {points.slice(1).map((point, index) => {
            const from = points[index]
            const isWalked = state.nodes[index]?.status === 'completed'
            return (
              from && (
                <path
                  key={index}
                  className={isWalked ? 'is-walked' : ''}
                  d={`M${from.x} ${from.y}C${from.x} ${from.y + 66} ${point.x} ${point.y - 66} ${point.x} ${point.y}`}
                />
              )
            )
          })}
          {points.flatMap(({ x, y: nodeY, branches }, index) => {
            const side = x > WIDTH / 2 ? -1 : 1
            const start = nodeY + (state.nodes[index]?.kind === 'boss' ? 124 : 40)
            return branches.map((branch, row) => {
              const end = nodeY + (state.nodes[index]?.kind === 'boss' ? BOSS_BRANCH : FIRST_BRANCH) + row * BRANCH
              return <path key={branch.id} className={`is-branch mod-${branch.color}`} d={`M${x} ${start}V${end - 14}Q${x} ${end} ${x + side * 22} ${end}`} />
            })
          })}
        </svg>
        <ol>
          {state.nodes.map((node, index) => {
            const point = points[index]
            const summary = catalog.getSummary(module.id, node.lessonId)
            if (!point || !summary) return null
            const isCurrent = node.lessonId === currentId
            const isRight = point.x > WIDTH / 2
            const status = { locked: 'locked', available: 'ready to play', completed: `finished, ${node.stars} of 3 stars` }[node.status]
            return (
              <li
                key={node.lessonId}
                ref={isCurrent ? currentRef : null}
                className={`node is-${node.status} is-${node.kind} ${isCurrent ? 'is-current' : ''} ${isRight ? 'is-right' : ''}`}
                style={isList ? undefined : { left: point.x, top: point.y }}
              >
                <button
                  type="button"
                  aria-label={`${node.kind === 'boss' ? 'Boss: ' : ''}${shortTitle(summary.title)}, ${status}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => onOpen(node.lessonId)}
                >
                  {node.kind === 'boss' ? (
                    <Snuffer mood={node.status === 'completed' ? 'beaten' : 'smug'} size={104} />
                  ) : (
                    <Lamp lit={node.status === 'completed'} size={58} />
                  )}
                  {node.status === 'locked' && <span className="node-lock"><Icon name="lock" size={14} /></span>}
                </button>
                {node.status === 'completed' && <Stars count={node.stars} size={17} />}
                <span className="node-title" aria-hidden="true">{shortTitle(summary.title)}</span>
                {point.branches.length > 0 && (
                  <ul className="branches" aria-label="Side quests" style={isList ? undefined : { top: node.kind === 'boss' ? BOSS_BRANCH : FIRST_BRANCH, width: (isRight ? point.x : WIDTH - point.x) - 22 }}>
                    {point.branches.map((branch) => (
                      <li key={branch.id} style={isList ? undefined : { height: BRANCH }}>
                        <a className={`branch mod-${branch.color}`} href={toHash({ screen: 'module', moduleId: branch.id })}>
                          <span aria-hidden="true">{branch.icon}</span><strong>{branch.title}</strong>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                {isCurrent && <span className="node-bobbin" style={isList ? undefined : placeBobbin(point.x, node.kind === 'boss')}><Mascot size={BOBBIN_SIZE} mood={node.kind === 'boss' ? 'brave' : 'idle'} /></span>}
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

function NodeSheet({ module, node, onClose }: { module: Module; node: PathNode; onClose: () => void }) {
  const summary = catalog.getSummary(module.id, node.lessonId)
  if (!summary) return null
  const isLocked = node.status === 'locked'
  return (
    <Dialog title={shortTitle(summary.title)} onClose={onClose}>
      <p className="node-sheet-meta">
        {node.kind === 'boss' ? 'Boss' : 'Lesson'}, {summary.minutes} min
        {node.status === 'completed' && <Stars count={node.stars} size={20} />}
      </p>
      <p><RichText text={summary.goal} /></p>
      {isLocked && <p className="node-sheet-lock"><Icon name="lock" size={18} />Light the lamps before it to open this one.</p>}
      {node.status === 'completed' && <p className="node-sheet-note">Playing again gives half the XP. Your best stars stay.</p>}
      {!isLocked && (
        <button
          type="button"
          className="button is-primary"
          onClick={() => navigate({ screen: 'lesson', moduleId: module.id, lessonId: node.lessonId })}
        >
          <Icon name="play" size={20} />
          {node.kind === 'boss' ? 'Face the boss' : node.status === 'completed' ? 'Play again' : 'Play'}
        </button>
      )}
      <Deeper moduleId={module.id} lessonId={node.lessonId} />
      <button type="button" className="button is-quiet" onClick={onClose}>{isLocked ? 'OK' : 'Not now'}</button>
    </Dialog>
  )
}
