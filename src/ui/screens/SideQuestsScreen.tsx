import { useState } from 'react'
import type { Module } from '../../content/index.ts'
import {
  buildPath,
  deleteBookmark,
  isSideQuest,
  moduleProgress,
  type BookmarkEntry,
} from '../../engine/index.ts'
import { BookmarkDialog } from '../components/BookmarkDialog.tsx'
import { Dialog } from '../components/Dialog.tsx'
import { HandOverDialog } from '../components/HandOverDialog.tsx'
import { Icon } from '../components/Icon.tsx'
import { ModuleCard } from '../components/ModuleCard.tsx'
import { toHash } from '../lib/router.ts'
import { useStore } from '../lib/store.ts'
import { sourceOf } from '../lib/titles.ts'
import { useHere, useWorld, waitingIn } from '../lib/world.ts'

type Open =
  | { name: 'edit' | 'delete'; bookmark: BookmarkEntry }
  | { name: 'request'; bookmarks: readonly BookmarkEntry[] }

export function SideQuestsScreen() {
  const store = useStore()
  const { world, modules, progress, scene: { Guide } } = useWorld()
  const here = useHere()
  const [open, setOpen] = useState<Open | null>(null)
  const waiting = waitingIn({ world, modules }, progress)
  const isFinished = (module: Module) => {
    const { completed, total } = moduleProgress(buildPath(module, progress.lessons))
    return completed === total
  }
  // Those with something left to play come first.
  const built = modules.filter(isSideQuest).toSorted((a, b) => Number(isFinished(a)) - Number(isFinished(b)))
  const close = () => setOpen(null)
  return (
    <main className="page side-quests-page">
      <a className="back-link" href={toHash(here({ screen: 'home' }))}><Icon name="back" size={20} />Home</a>
      <h1 className="page-title">Side quests</h1>
      {built.length === 0 && waiting.length === 0 && (
        <div className="empty">
          <Guide mood="think" size={130} />
          <p>Did a lesson leave you with a question? Tap the bookmark there, and it waits here until it becomes a side quest.</p>
        </div>
      )}
      {built.length > 0 && (
        <section aria-labelledby="ready-title">
          <h2 id="ready-title" className="section-title">Ready to play</h2>
          <ul className="modules">
            {built.map((module) => (
              <li key={module.id}><ModuleCard module={module} text={module.sideQuest.question} from={sourceOf(module.sideQuest.from)} /></li>
            ))}
          </ul>
        </section>
      )}
      {waiting.length > 0 && (
        <section aria-labelledby="waiting-title">
          <h2 id="waiting-title" className="section-title">Waiting to be built</h2>
          {waiting.length > 1 && (
            <button type="button" className="button is-primary" onClick={() => setOpen({ name: 'request', bookmarks: waiting })}>
              <Icon name="share" size={20} />Hand all {waiting.length} to Claude
            </button>
          )}
          <ul className="bookmarks">
            {waiting.map((bookmark) => (
              <li key={bookmark.code}>
                <p className="bookmark-question">{bookmark.question || 'Go deeper here'}</p>
                <p className="bookmark-from">{sourceOf(bookmark)}</p>
                <div>
                  <button type="button" className="button is-small" onClick={() => setOpen({ name: 'request', bookmarks: [bookmark] })}>Hand to Claude</button>
                  <button type="button" className="button is-small is-quiet" onClick={() => setOpen({ name: 'edit', bookmark })}>Edit</button>
                  <button type="button" className="button is-small is-quiet" onClick={() => setOpen({ name: 'delete', bookmark })}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {open?.name === 'request' && <HandOverDialog bookmarks={open.bookmarks} onClose={close} />}
      {open?.name === 'edit' && <BookmarkDialog spot={open.bookmark} bookmark={open.bookmark} onClose={close} />}
      {open?.name === 'delete' && (
        <Dialog title="Delete this bookmark?" onClose={close}>
          <p>{open.bookmark.question || sourceOf(open.bookmark)}</p>
          <button
            type="button"
            className="button is-danger"
            onClick={() => {
              store.update((before) => ({ progress: deleteBookmark(before, open.bookmark.code) }))
              close()
            }}
          >
            Delete it
          </button>
          <button type="button" className="button is-quiet" onClick={close}>Keep it</button>
        </Dialog>
      )}
    </main>
  )
}
