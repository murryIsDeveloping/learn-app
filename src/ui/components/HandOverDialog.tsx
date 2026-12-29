import { useRef, useState } from 'react'
import { formatRequest, type BookmarkEntry } from '../../engine/index.ts'
import { canShare, copyText, shareText } from '../lib/hand-over.ts'
import { announce } from './Announcer.tsx'
import { Dialog } from './Dialog.tsx'
import { Icon } from './Icon.tsx'

/** The text is always on screen, so it can be copied by hand when the browser refuses to help. */
export function HandOverDialog({ bookmarks, onClose }: { bookmarks: readonly BookmarkEntry[]; onClose: () => void }) {
  const [message, setMessage] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const text = formatRequest(bookmarks)
  const say = (news: string) => {
    setMessage(news)
    announce(news)
  }
  const failed = () => {
    box.current?.select()
    say('That did not work here. Copy the selected text yourself.')
  }
  const copy = async () => {
    if (await copyText(text)) say('Copied. Paste it to Claude.')
    else failed()
  }
  const share = async () => {
    const outcome = await shareText(text)
    if (outcome === 'failed') failed()
    else if (outcome === 'shared') say('Shared.')
  }
  return (
    <Dialog title="Hand it to Claude" onClose={onClose}>
      <p>Paste this to Claude in the folder of this app. What it builds shows up here after the next update.</p>
      <textarea ref={box} className="request" readOnly aria-label="Request" value={text} rows={Math.min(9, text.split('\n').length + 1)} />
      {message && <p className="request-news">{message}</p>}
      <button type="button" className="button is-primary" onClick={copy}><Icon name="copy" size={20} />Copy</button>
      {canShare(text) && <button type="button" className="button" onClick={share}><Icon name="share" size={20} />Share</button>}
      <button type="button" className="button is-quiet" onClick={onClose}>Close</button>
    </Dialog>
  )
}
