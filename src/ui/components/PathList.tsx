import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Module } from '../../content/index.ts'
import { arrangeShelves, buildPath, moduleProgress } from '../../engine/index.ts'
import { useIsNew } from '../lib/known.ts'
import { keepWithEntry, readKept, toHash } from '../lib/router.ts'
import { useProgress } from '../lib/store.ts'
import { useScene, useWorld } from '../lib/world.ts'
import { Icon, Star } from './Icon.tsx'
import { ModuleCard } from './ModuleCard.tsx'

/** Longer lists start with this many rows and a button for the rest. */
const FIRST_ROWS = 5
const MAX_STARTED = 3

/** What the learner folded open or shut, until the app starts again. */
const remembered = new Map<string, boolean>()
function useRemembered(name: string, start: boolean) {
  const key = `${useWorld().world.id} ${name}`
  const [value, setValue] = useState(() => remembered.get(key) ?? start)
  return [value, (next: boolean) => {
    remembered.set(key, next)
    setValue(next)
  }] as const
}

const linkTo = (moduleId: string) => toHash({ screen: 'module', moduleId })

/** All paths: those in progress, then a shelf per category, then the finished ones. */
export function PathList({ modules }: { modules: readonly Module[] }) {
  const progress = useProgress()
  const isNew = useIsNew()
  const section = useRef<HTMLElement>(null)
  const { started, shelves, finished } = arrangeShelves(modules, progress.lessons, isNew)
  const newCount = shelves.flatMap((shelf) => shelf.modules).filter(isNew).length

  // Back from a path, the list is where it was left.
  useEffect(() => {
    const kept = readKept()
    if (typeof kept !== 'object' || kept === null || !('opened' in kept)) return
    const link = [...(section.current?.querySelectorAll('a') ?? [])].find((entry) => entry.hash === kept.opened)
    link?.scrollIntoView({ block: 'center' })
    link?.focus({ preventScroll: true })
  }, [])
  const keepPlace = (event: MouseEvent) => {
    const link = (event.target as Element).closest('a')
    if (link) keepWithEntry({ opened: link.hash })
  }

  return (
    <section ref={section} className="paths" aria-labelledby="modules-title" onClick={keepPlace}>
      <h2 id="modules-title" className="section-title">Pick a path{newCount > 0 && <span className="new-tag">{newCount} new</span>}</h2>
      {started.length > 0 && (
        <>
          <h3 className="shelf-title">On the go</h3>
          <Rows id="started" modules={started} max={MAX_STARTED} first={MAX_STARTED} row={(module) => <ModuleCard module={module} text={null} />} />
        </>
      )}
      {shelves.length === 1 ? (
        <>
          {started.length > 0 && <h3 className="shelf-title">Not started yet</h3>}
          <Rows id="shelf" modules={shelves[0]?.modules ?? []} />
        </>
      ) : (
        shelves.map((shelf) => (
          <Fold key={shelf.name} id={`shelf ${shelf.name}`} title={shelf.name} modules={shelf.modules} newCount={shelf.modules.filter(isNew).length} isOpenAtFirst={shelf === shelves[0]}>
            <Rows id={`shelf ${shelf.name}`} modules={shelf.modules} />
          </Fold>
        ))
      )}
      {finished.length > 0 && (
        <Fold id="finished" title="Finished" modules={finished} newCount={0} isOpenAtFirst={false}>
          <Rows id="finished" modules={finished} />
        </Fold>
      )}
    </section>
  )
}

function Fold({ id, title, modules, newCount, isOpenAtFirst, children }: {
  id: string
  title: string
  modules: readonly Module[]
  newCount: number
  isOpenAtFirst: boolean
  children: ReactNode
}) {
  const [isOpen, setIsOpen] = useRemembered(`open ${id}`, isOpenAtFirst)
  return (
    <details className="shelf" open={isOpen} onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary>
        <span className="shelf-head">
          <h3>{title}</h3>
          <small>{modules.length === 1 ? '1 path' : `${modules.length} paths`}{newCount > 0 && <> <span className="new-tag">{newCount} new</span></>}</small>
        </span>
        <span className="shelf-icons" aria-hidden="true">
          {modules.slice(0, 3).map((module) => <span key={module.id} className={`mod-${module.color}`}>{module.icon}</span>)}
        </span>
        <Icon name="down" />
      </summary>
      {children}
    </details>
  )
}

function Rows({ id, modules, max = FIRST_ROWS + 1, first = FIRST_ROWS, row = (module) => <PathRow module={module} /> }: {
  id: string
  modules: readonly Module[]
  max?: number
  first?: number
  row?: (module: Module) => ReactNode
}) {
  const [isAll, setIsAll] = useRemembered(`all ${id}`, false)
  const list = useRef<HTMLUListElement>(null)
  const shown = isAll || modules.length <= max ? modules : modules.slice(0, first)
  const showAll = () => {
    flushSync(() => setIsAll(true))
    // The button is gone, so the keyboard continues at the first row that it showed.
    list.current?.children[first]?.querySelector('a')?.focus({ preventScroll: true })
  }
  return (
    <>
      <ul ref={list} className="modules">
        {shown.map((module) => <li key={module.id}>{row(module)}</li>)}
      </ul>
      {shown.length < modules.length && (
        <button type="button" className="button is-quiet show-more" onClick={showAll}>
          Show {modules.length - shown.length} more<Icon name="down" size={18} />
        </button>
      )}
    </>
  )
}

function PathRow({ module }: { module: Module }) {
  const progress = useProgress()
  const { words } = useScene()
  const isNew = useIsNew()
  const { completed, total, stars, maxStars } = moduleProgress(buildPath(module, progress.lessons))
  return (
    <a className={`path-row mod-${module.color}`} href={linkTo(module.id)}>
      <span className="module-icon" aria-hidden="true">{module.icon}</span>
      <span className="module-text">
        <strong>{module.title}</strong>
        <small>{module.tagline}</small>
      </span>
      {completed === total ? (
        <span className="path-count"><span><Star lit size={18} /><span aria-hidden="true">{stars}/{maxStars}</span><span className="sr-only">{stars} of {maxStars} stars</span></span></span>
      ) : (
        <span className="path-count">
          {isNew(module) && <span className="new-tag">New</span>}
          <span><i aria-hidden="true" />{total}<span className="sr-only"> {words.toDo}</span></span>
        </span>
      )}
    </a>
  )
}
