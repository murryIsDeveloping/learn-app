import type { CSSProperties } from 'react'
import type { Module } from '../../content/index.ts'
import { buildPath, moduleProgress } from '../../engine/index.ts'
import { useIsNew } from '../lib/known.ts'
import { toHash } from '../lib/router.ts'
import { useProgress } from '../lib/store.ts'
import { useScene } from '../lib/world.ts'
import { Icon } from './Icon.tsx'

export function ModuleCard({ module, text = module.tagline, from }: { module: Module; text?: string | null; from?: string }) {
  const progress = useProgress()
  const { words } = useScene()
  const isNew = useIsNew()
  const { completed, total, stars, maxStars } = moduleProgress(buildPath(module, progress.lessons))
  return (
    <a className={`module-card mod-${module.color}`} href={toHash({ screen: 'module', moduleId: module.id })}>
      <span className="module-icon" aria-hidden="true">{module.icon}</span>
      <span className="module-text">
        <strong>{module.title}{completed === 0 && isNew(module) && <> <span className="new-tag">New</span></>}</strong>
        {text && <small>{text}</small>}
        {from && <small className="module-from">{from}</small>}
        <span className="module-string" aria-hidden="true">
          {Array.from({ length: total }, (_, index) => (
            <i key={index} className={index < completed ? 'is-lit' : ''} style={{ '--i': index } as CSSProperties} />
          ))}
        </span>
        <span className="module-count">
          {completed === 0 ? `${total} ${words.toDo}` : completed === total ? `${words.allFinished}, ${stars} of ${maxStars} stars` : `${completed} of ${total} ${words.finished}`}
        </span>
      </span>
      <Icon name="forward" />
    </a>
  )
}
