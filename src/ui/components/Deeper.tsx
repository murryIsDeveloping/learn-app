import { useState } from 'react'
import { catalog } from '../../content/index.ts'
import { sideQuestsFrom, waitingBookmarks } from '../../engine/index.ts'
import { toHash } from '../lib/router.ts'
import { useProgress } from '../lib/store.ts'
import { BookmarkDialog } from './BookmarkDialog.tsx'
import { Icon } from './Icon.tsx'

/** The side quests of a lesson, and the way to ask for another. */
export function Deeper({ moduleId, lessonId }: { moduleId: string; lessonId: string }) {
  const progress = useProgress()
  const [isAsking, setIsAsking] = useState(false)
  const saved = waitingBookmarks(progress, catalog.modules)
    .filter((bookmark) => bookmark.module === moduleId && bookmark.lesson === lessonId).length
  return (
    <div className="deeper">
      {sideQuestsFrom(catalog.modules, moduleId, lessonId).map((module) => (
        <a key={module.id} className={`row-link mod-${module.color}`} href={toHash({ screen: 'module', moduleId: module.id })}>
          <span className="deeper-icon" aria-hidden="true">{module.icon}</span>
          <span><small>Side quest</small><strong>{module.title}</strong></span>
          <Icon name="forward" />
        </a>
      ))}
      <button type="button" className="row-link" onClick={() => setIsAsking(true)}>
        <Icon name="bookmark" />
        <span>
          <strong>Go deeper here</strong>
          <small>{saved === 0 ? 'Save a question for a side quest' : saved === 1 ? '1 question waiting to be built' : `${saved} questions waiting to be built`}</small>
        </span>
      </button>
      {isAsking && <BookmarkDialog spot={{ module: moduleId, lesson: lessonId, step: null }} onClose={() => setIsAsking(false)} />}
    </div>
  )
}
