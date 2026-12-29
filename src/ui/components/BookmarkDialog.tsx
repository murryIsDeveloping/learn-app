import { useState } from 'react'
import { catalog } from '../../content/index.ts'
import { MAX_QUESTION, newBookmarkCode, saveBookmark, type BookmarkEntry } from '../../engine/index.ts'
import { useStore } from '../lib/store.ts'
import { announce } from './Announcer.tsx'
import { Dialog } from './Dialog.tsx'
import { Icon } from './Icon.tsx'

/** Where a new bookmark belongs. */
export interface Spot {
  module: string
  lesson: string
  step: string | null
}

/** Asks what to go deeper on. For a new bookmark, or an existing one to edit. */
export function BookmarkDialog({ spot, bookmark, onClose }: { spot: Spot; bookmark?: BookmarkEntry; onClose: () => void }) {
  const store = useStore()
  const [question, setQuestion] = useState(bookmark?.question ?? '')
  // Chosen once, so that two quick taps on Save cannot make two bookmarks.
  const [entry] = useState(() => ({
    ...(bookmark ?? {
      ...spot,
      code: newBookmarkCode(Math.random, store.getState().progress.bookmarks, catalog.modules),
      createdAt: Date.now(),
    }),
  }))
  const save = () => {
    store.update((progress) => ({ progress: saveBookmark(progress, { ...entry, question }) }))
    announce('Saved for a side quest.')
    onClose()
  }
  const isChanged = question !== (bookmark?.question ?? '')
  return (
    <Dialog title={bookmark ? 'Your question' : 'Go deeper here?'} onClose={onClose} keepOpen={isChanged}>
      {!bookmark && <p>Save a question, and Claude can build a side quest from it.</p>}
      <label className="question">
        <span>What do you want to know? <small>Optional</small></span>
        <textarea value={question} maxLength={MAX_QUESTION} rows={4} placeholder="What if …?" onChange={(event) => setQuestion(event.target.value)} />
        <small className="question-count" aria-hidden="true">{question.length} of {MAX_QUESTION}</small>
      </label>
      <p className="question-care">
        <Icon name="lock" size={18} />
        <span>Keep it general. No company names, passwords, customer data or details of a problem that is still live. What gets built may be public.</span>
      </p>
      <button type="button" className="button is-primary" onClick={save}><Icon name="bookmark" size={20} />Save</button>
      <button type="button" className="button is-quiet" onClick={onClose}>Cancel</button>
    </Dialog>
  )
}
